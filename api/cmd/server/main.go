// Command server runs the weather serving API on Cloud Run or locally.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/uca-spider/weather-data-engineering/api/internal/bq"
	"github.com/uca-spider/weather-data-engineering/api/internal/cache"
	"github.com/uca-spider/weather-data-engineering/api/internal/config"
	"github.com/uca-spider/weather-data-engineering/api/internal/handlers"
	"github.com/uca-spider/weather-data-engineering/api/internal/middleware"
	"github.com/uca-spider/weather-data-engineering/api/internal/ratelimit"
)

func main() {
	cfg := config.Load()
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	slog.SetDefault(logger)

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	client, err := bq.New(ctx, cfg)
	if err != nil {
		logger.Error("failed to create BigQuery client", "error", err)
		os.Exit(1)
	}
	defer client.Close()

	h := handlers.New(client, cache.New(cfg.CacheTTL), logger, cfg.AllowedCities)
	limiter := ratelimit.New(cfg.RateLimitRPM, cfg.RateLimitBurst)
	routes := middleware.LimitURL(2048, h.Routes())
	routes = middleware.RateLimit(limiter, routes)
	routes = middleware.CORS(cfg.AllowedOrigins, routes)
	routes = middleware.SecurityHeaders(routes)
	handler := middleware.Logging(logger, middleware.Recover(logger, routes))

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}

	go func() {
		logger.Info("weather-api listening",
			"port", cfg.Port,
			"project", cfg.ProjectID,
			"region", cfg.Region,
			"marts_dataset", cfg.MartsDataset,
			"cache_ttl_seconds", int(cfg.CacheTTL.Seconds()),
			"rate_limit_rpm", cfg.RateLimitRPM,
			"rate_limit_burst", cfg.RateLimitBurst,
		)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server error", "error", err)
			stop()
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("graceful shutdown failed", "error", err)
	}
}
