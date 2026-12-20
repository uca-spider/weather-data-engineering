// Package config loads serving API configuration from environment variables.
package config

import (
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	ProjectID      string
	Region         string
	MartsDataset   string
	Port           string
	AllowedOrigins []string
	AllowedCities  []string
	CacheTTL       time.Duration
	RateLimitRPM   int
	RateLimitBurst int
}

func Load() Config {
	ttlSeconds := 300
	if v := os.Getenv("CACHE_TTL_SECONDS"); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			ttlSeconds = n
		}
	}

	return Config{
		ProjectID:      env("GCP_PROJECT_ID", "weather-513509"),
		Region:         env("GCP_REGION", "asia-southeast2"),
		MartsDataset:   env("GCP_MARTS_DATASET", "weather_data_marts"),
		Port:           env("PORT", "8080"),
		AllowedOrigins: splitList(env("ALLOWED_ORIGINS", "http://localhost:3000,https://*.vercel.app")),
		AllowedCities:  splitList(env("ALLOWED_CITIES", "Jakarta,Surabaya,Bandung,Medan,Makassar")),
		CacheTTL:       time.Duration(ttlSeconds) * time.Second,
		RateLimitRPM:   intEnv("RATE_LIMIT_RPM", 60, 0, 6000),
		RateLimitBurst: intEnv("RATE_LIMIT_BURST", 20, 1, 1000),
	}
}

func env(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func intEnv(key string, fallback, min, max int) int {
	raw := strings.TrimSpace(os.Getenv(key))
	if raw == "" {
		return fallback
	}
	n, err := strconv.Atoi(raw)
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

func splitList(raw string) []string {
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}
