// Package handlers implements the HTTP endpoints of the weather serving API.
package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"math"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/uca-spider/weather-data-engineering/api/internal/cache"
	"github.com/uca-spider/weather-data-engineering/api/internal/models"
)

// Store is the read-only data access layer used by the handlers.
type Store interface {
	LatestCities(ctx context.Context) ([]models.CityObservation, error)
	DailyTrends(ctx context.Context, days int, cities []string) ([]models.DailyTrend, error)
	LatestQualityChecks(ctx context.Context) ([]models.QualityCheck, error)
	QualityHistory(ctx context.Context, limit int) ([]models.QualityRun, error)
	QualityLogs(ctx context.Context, limit int, status string) ([]models.QualityLog, error)
}

type Handler struct {
	store         Store
	cache         *cache.Cache
	logger        *slog.Logger
	allowedCities map[string]string
}

func New(store Store, c *cache.Cache, logger *slog.Logger, allowedCities []string) *Handler {
	if logger == nil {
		logger = slog.Default()
	}
	allowed := make(map[string]string, len(allowedCities))
	for _, name := range allowedCities {
		if name = strings.TrimSpace(name); name != "" {
			allowed[strings.ToLower(name)] = name
		}
	}
	return &Handler{store: store, cache: c, logger: logger, allowedCities: allowed}
}

// Routes registers all API routes on a new ServeMux.
func (h *Handler) Routes() *http.ServeMux {
	mux := http.NewServeMux()
	// Note: Cloud Run intercepts /healthz at the frontend, so the health route
	// intentionally lives at /health.
	mux.HandleFunc("GET /health", h.Health)
	mux.HandleFunc("GET /api/v1/overview", h.Overview)
	mux.HandleFunc("GET /api/v1/cities/current", h.CurrentCities)
	mux.HandleFunc("GET /api/v1/trends", h.Trends)
	mux.HandleFunc("GET /api/v1/quality/latest", h.QualityLatest)
	mux.HandleFunc("GET /api/v1/quality/history", h.QualityHistory)
	mux.HandleFunc("GET /api/v1/quality/logs", h.QualityLogs)
	return mux
}

func (h *Handler) Health(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) cachedCities(ctx context.Context) ([]models.CityObservation, error) {
	return cache.GetOrLoad(h.cache, "cities:current", func() ([]models.CityObservation, error) {
		return h.store.LatestCities(ctx)
	})
}

func (h *Handler) cachedChecks(ctx context.Context) ([]models.QualityCheck, error) {
	return cache.GetOrLoad(h.cache, "quality:latest", func() ([]models.QualityCheck, error) {
		return h.store.LatestQualityChecks(ctx)
	})
}

func (h *Handler) CurrentCities(w http.ResponseWriter, r *http.Request) {
	cities, err := h.cachedCities(r.Context())
	if err != nil {
		h.fail(w, "load current cities", err)
		return
	}
	setCacheHeaders(w)
	writeJSON(w, http.StatusOK, map[string]any{"cities": cities, "count": len(cities)})
}

func (h *Handler) Overview(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	cities, err := h.cachedCities(ctx)
	if err != nil {
		h.fail(w, "load overview cities", err)
		return
	}
	checks, err := h.cachedChecks(ctx)
	if err != nil {
		h.fail(w, "load overview quality", err)
		return
	}

	overview := BuildOverview(cities, checks)
	setCacheHeaders(w)
	writeJSON(w, http.StatusOK, overview)
}

// BuildOverview computes the executive KPI summary from cities and quality checks.
func BuildOverview(cities []models.CityObservation, checks []models.QualityCheck) models.Overview {
	ov := models.Overview{
		Checks:   checks,
		Schedule: models.Schedule{Cron: "19 */6 * * *", Timezone: "UTC"},
	}
	if len(cities) > 0 {
		ov.CitiesCount = len(cities)
		var tempSum, humSum float64
		var hottest models.CityObservation
		var lastObs time.Time
		for i, c := range cities {
			tempSum += c.Temperature
			humSum += float64(c.Humidity)
			if i == 0 || c.Temperature > hottest.Temperature {
				hottest = c
			}
			if c.ObservationTimestamp.After(lastObs) {
				lastObs = c.ObservationTimestamp
			}
		}
		ov.AvgTemperature = round1(tempSum / float64(len(cities)))
		ov.AvgHumidity = round1(humSum / float64(len(cities)))
		ov.HottestCity = hottest.CityName
		ov.HottestTemp = round1(hottest.Temperature)
		if !lastObs.IsZero() {
			t := lastObs.UTC()
			ov.LastObservation = &t
		}
	}

	ov.QualityScore = ScoreChecks(checks)
	ov.QualityStatus = QualityStatus(checks)
	if len(checks) > 0 {
		lastAudit := checks[0].CheckTimestamp
		for _, c := range checks {
			if c.CheckTimestamp.After(lastAudit) {
				lastAudit = c.CheckTimestamp
			}
		}
		if !lastAudit.IsZero() {
			t := lastAudit.UTC()
			ov.LastAudit = &t
		}
	}
	return ov
}

// ScoreChecks averages the quality checks: PASS=100, WARN=50, FAIL=0.
func ScoreChecks(checks []models.QualityCheck) float64 {
	if len(checks) == 0 {
		return 0
	}
	var total float64
	for _, c := range checks {
		switch strings.ToUpper(c.Status) {
		case "PASS":
			total += 100
		case "WARN":
			total += 50
		}
	}
	return round1(total / float64(len(checks)))
}

// QualityStatus summarizes the latest audit run.
func QualityStatus(checks []models.QualityCheck) string {
	if len(checks) == 0 {
		return "N/A"
	}
	var hasWarn bool
	for _, c := range checks {
		switch strings.ToUpper(c.Status) {
		case "FAIL":
			return "CRITICAL FAIL"
		case "WARN":
			hasWarn = true
		}
	}
	if hasWarn {
		return "WARNING"
	}
	return "HEALTHY"
}

func (h *Handler) Trends(w http.ResponseWriter, r *http.Request) {
	days := intParam(r, "days", 30, 1, 365)
	cities, ok := parseCities(r.URL.Query().Get("cities"), h.allowedCities)
	if !ok {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid cities parameter"})
		return
	}
	key := "trends:" + strconv.Itoa(days) + ":" + strings.Join(cities, ",")

	rows, err := cache.GetOrLoad(h.cache, key, func() ([]models.DailyTrend, error) {
		return h.store.DailyTrends(r.Context(), days, cities)
	})
	if err != nil {
		h.fail(w, "load trends", err)
		return
	}
	setCacheHeaders(w)
	writeJSON(w, http.StatusOK, map[string]any{
		"days":   days,
		"cities": cities,
		"rows":   rows,
	})
}

func (h *Handler) QualityLatest(w http.ResponseWriter, r *http.Request) {
	checks, err := h.cachedChecks(r.Context())
	if err != nil {
		h.fail(w, "load latest quality", err)
		return
	}
	var lastAudit *time.Time
	if len(checks) > 0 {
		t := checks[0].CheckTimestamp.UTC()
		lastAudit = &t
	}
	setCacheHeaders(w)
	writeJSON(w, http.StatusOK, map[string]any{
		"checks":     checks,
		"score":      ScoreChecks(checks),
		"status":     QualityStatus(checks),
		"last_audit": lastAudit,
	})
}

func (h *Handler) QualityHistory(w http.ResponseWriter, r *http.Request) {
	limit := intParam(r, "limit", 60, 1, 500)
	key := "quality:history:" + strconv.Itoa(limit)
	runs, err := cache.GetOrLoad(h.cache, key, func() ([]models.QualityRun, error) {
		return h.store.QualityHistory(r.Context(), limit)
	})
	if err != nil {
		h.fail(w, "load quality history", err)
		return
	}
	setCacheHeaders(w)
	writeJSON(w, http.StatusOK, map[string]any{"runs": runs})
}

func (h *Handler) QualityLogs(w http.ResponseWriter, r *http.Request) {
	limit := intParam(r, "limit", 100, 1, 1000)
	status := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("status")))
	if status != "PASS" && status != "WARN" && status != "FAIL" {
		status = ""
	}
	key := "quality:logs:" + strconv.Itoa(limit) + ":" + status
	logs, err := cache.GetOrLoad(h.cache, key, func() ([]models.QualityLog, error) {
		return h.store.QualityLogs(r.Context(), limit, status)
	})
	if err != nil {
		h.fail(w, "load quality logs", err)
		return
	}
	setCacheHeaders(w)
	writeJSON(w, http.StatusOK, map[string]any{"logs": logs})
}

func (h *Handler) fail(w http.ResponseWriter, op string, err error) {
	h.logger.Error("handler error", "op", op, "error", err)
	writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load data"})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	enc := json.NewEncoder(w)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(payload); err != nil && !errors.Is(err, context.Canceled) {
		slog.Default().Error("encode response", "error", err)
	}
}

func setCacheHeaders(w http.ResponseWriter) {
	w.Header().Set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600")
}

func intParam(r *http.Request, name string, fallback, min, max int) int {
	v := strings.TrimSpace(r.URL.Query().Get(name))
	if v == "" {
		return fallback
	}
	n, err := strconv.Atoi(v)
	if err != nil {
		return fallback
	}
	if n < min {
		return min
	}
	if n > max {
		return max
	}
	return n
}

// parseCities normalizes the cities query parameter: it deduplicates,
// canonicalizes against the allowlist (when configured) and sorts the names so
// equivalent requests share a cache key. Unknown or malformed values are
// rejected to prevent cache-busting BigQuery queries.
func parseCities(raw string, allowed map[string]string) ([]string, bool) {
	out := make([]string, 0)
	if strings.TrimSpace(raw) == "" {
		return out, true
	}
	parts := strings.Split(raw, ",")
	if len(parts) > 10 {
		return nil, false
	}
	seen := make(map[string]bool)
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		if len(p) > 64 || !validCityName(p) {
			return nil, false
		}
		if len(allowed) > 0 {
			canonical, ok := allowed[strings.ToLower(p)]
			if !ok {
				return nil, false
			}
			p = canonical
		}
		key := strings.ToLower(p)
		if seen[key] {
			continue
		}
		seen[key] = true
		out = append(out, p)
	}
	if len(out) > 10 {
		return nil, false
	}
	sort.Strings(out)
	return out, true
}

func validCityName(s string) bool {
	for _, r := range s {
		if !unicode.IsLetter(r) && r != ' ' && r != '-' && r != '\'' && r != '.' {
			return false
		}
	}
	return true
}

func round1(v float64) float64 {
	return math.Round(v*10) / 10
}
