package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/uca-spider/weather-data-engineering/api/internal/models"
)

func TestScoreChecks(t *testing.T) {
	tests := []struct {
		name   string
		checks []models.QualityCheck
		want   float64
	}{
		{"empty", nil, 0},
		{"all pass", []models.QualityCheck{{Status: "PASS"}, {Status: "PASS"}, {Status: "PASS"}, {Status: "PASS"}}, 100},
		{"one warn", []models.QualityCheck{{Status: "PASS"}, {Status: "PASS"}, {Status: "PASS"}, {Status: "WARN"}}, 87.5},
		{"one fail", []models.QualityCheck{{Status: "PASS"}, {Status: "PASS"}, {Status: "PASS"}, {Status: "FAIL"}}, 75},
		{"mixed", []models.QualityCheck{{Status: "WARN"}, {Status: "FAIL"}}, 25},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := ScoreChecks(tt.checks); got != tt.want {
				t.Fatalf("ScoreChecks() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestQualityStatus(t *testing.T) {
	if got := QualityStatus(nil); got != "N/A" {
		t.Fatalf("empty status = %q", got)
	}
	if got := QualityStatus([]models.QualityCheck{{Status: "PASS"}, {Status: "PASS"}}); got != "HEALTHY" {
		t.Fatalf("healthy = %q", got)
	}
	if got := QualityStatus([]models.QualityCheck{{Status: "PASS"}, {Status: "WARN"}}); got != "WARNING" {
		t.Fatalf("warning = %q", got)
	}
	if got := QualityStatus([]models.QualityCheck{{Status: "WARN"}, {Status: "FAIL"}}); got != "CRITICAL FAIL" {
		t.Fatalf("fail = %q", got)
	}
}

type fakeStore struct {
	cities []models.CityObservation
	checks []models.QualityCheck
}

func (f fakeStore) LatestCities(context.Context) ([]models.CityObservation, error) {
	return f.cities, nil
}
func (f fakeStore) DailyTrends(context.Context, int, []string) ([]models.DailyTrend, error) {
	return nil, nil
}
func (f fakeStore) LatestQualityChecks(context.Context) ([]models.QualityCheck, error) {
	return f.checks, nil
}
func (f fakeStore) QualityHistory(context.Context, int) ([]models.QualityRun, error) {
	return nil, nil
}
func (f fakeStore) QualityLogs(context.Context, int, string) ([]models.QualityLog, error) {
	return nil, nil
}

func TestOverviewEndpoint(t *testing.T) {
	ts := time.Date(2026, 12, 20, 12, 19, 0, 0, time.UTC)
	store := fakeStore{
		cities: []models.CityObservation{
			{CityName: "Jakarta", Temperature: 30, Humidity: 80, ObservationTimestamp: ts},
			{CityName: "Surabaya", Temperature: 34, Humidity: 70, ObservationTimestamp: ts.Add(-time.Minute)},
		},
		checks: []models.QualityCheck{
			{CheckTimestamp: ts, CheckName: "freshness_sla", Status: "PASS"},
			{CheckTimestamp: ts, CheckName: "schedule_gap", Status: "WARN"},
		},
	}
	h := New(store, nil, nil, nil)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/overview", nil)
	rec := httptest.NewRecorder()
	h.Routes().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", rec.Code, rec.Body.String())
	}
	var ov models.Overview
	if err := json.Unmarshal(rec.Body.Bytes(), &ov); err != nil {
		t.Fatalf("decode: %v", err)
	}
	if ov.CitiesCount != 2 || ov.HottestCity != "Surabaya" || ov.HottestTemp != 34 {
		t.Fatalf("unexpected overview: %+v", ov)
	}
	if ov.AvgTemperature != 32 || ov.QualityScore != 75 || ov.QualityStatus != "WARNING" {
		t.Fatalf("unexpected aggregates: %+v", ov)
	}
	if ov.Schedule.Cron != "19 */6 * * *" || ov.Schedule.Timezone != "UTC" {
		t.Fatalf("unexpected schedule: %+v", ov.Schedule)
	}
}

func TestParseCities(t *testing.T) {
	allowed := map[string]string{
		"jakarta":  "Jakarta",
		"surabaya": "Surabaya",
		"bandung":  "Bandung",
	}

	cities, ok := parseCities(" surabaya , Jakarta,jakarta ", allowed)
	if !ok {
		t.Fatal("valid cities rejected")
	}
	if len(cities) != 2 || cities[0] != "Jakarta" || cities[1] != "Surabaya" {
		t.Fatalf("cities = %v, want canonical sorted [Jakarta Surabaya]", cities)
	}

	if cities, ok := parseCities("", allowed); !ok || len(cities) != 0 {
		t.Fatalf("empty = (%v, %v)", cities, ok)
	}

	for _, raw := range []string{"Atlantis", "Jakarta;DROP TABLE", "Jakarta,Atlantis"} {
		if _, ok := parseCities(raw, allowed); ok {
			t.Errorf("parseCities(%q) accepted invalid input", raw)
		}
	}
}

func TestTrendsRejectsInvalidCities(t *testing.T) {
	h := New(fakeStore{}, nil, nil, []string{"Jakarta", "Surabaya"})
	req := httptest.NewRequest(http.MethodGet, "/api/v1/trends?cities=Atlantis", nil)
	rec := httptest.NewRecorder()
	h.Routes().ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400; body = %s", rec.Code, rec.Body.String())
	}
}
