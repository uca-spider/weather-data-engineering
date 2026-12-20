// Package bq reads the dbt marts in BigQuery through Application Default Credentials.
package bq

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"cloud.google.com/go/bigquery"
	"google.golang.org/api/iterator"

	"github.com/uca-spider/weather-data-engineering/api/internal/config"
	"github.com/uca-spider/weather-data-engineering/api/internal/models"
)

type Client struct {
	bq       *bigquery.Client
	project  string
	location string
	marts    string
}

func New(ctx context.Context, cfg config.Config) (*Client, error) {
	c, err := bigquery.NewClient(ctx, cfg.ProjectID)
	if err != nil {
		return nil, fmt.Errorf("bigquery client: %w", err)
	}
	return &Client{
		bq:       c,
		project:  cfg.ProjectID,
		location: cfg.Region,
		marts:    cfg.MartsDataset,
	}, nil
}

func (c *Client) Close() error { return c.bq.Close() }

func (c *Client) table(name string) string {
	return fmt.Sprintf("`%s.%s.%s`", c.project, c.marts, name)
}

func (c *Client) run(ctx context.Context, query string, params []bigquery.QueryParameter) (*bigquery.RowIterator, context.CancelFunc, error) {
	q := c.bq.Query(query)
	q.Location = c.location
	q.Parameters = params
	qctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	// The iterator keeps reading after run returns, so the caller must call
	// cancel when iteration finishes.
	it, err := q.Read(qctx)
	if err != nil {
		cancel()
		return nil, nil, err
	}
	return it, cancel, nil
}

func queryAll[T any](it *bigquery.RowIterator, cancel context.CancelFunc) ([]T, error) {
	defer cancel()
	out := make([]T, 0)
	for {
		var row T
		err := it.Next(&row)
		if errors.Is(err, iterator.Done) {
			return out, nil
		}
		if err != nil {
			return nil, err
		}
		out = append(out, row)
	}
}

func (c *Client) LatestCities(ctx context.Context) ([]models.CityObservation, error) {
	query := fmt.Sprintf(`
		WITH latest_obs AS (
			SELECT
				c.city_name,
				c.latitude,
				c.longitude,
				f.observation_timestamp,
				f.temperature,
				COALESCE(f.feels_like, f.temperature) AS feels_like,
				COALESCE(f.humidity, 0) AS humidity,
				COALESCE(f.pressure, 0) AS pressure,
				COALESCE(f.wind_speed, 0) AS wind_speed,
				COALESCE(f.cloudiness, 0) AS cloudiness,
				COALESCE(f.weather_main, 'Unknown') AS weather_main,
				COALESCE(f.weather_description, 'unknown') AS weather_description,
				ROW_NUMBER() OVER (PARTITION BY f.city_id ORDER BY f.observation_timestamp DESC) AS rn
			FROM %s f
			JOIN %s c ON f.city_id = c.city_id
		)
		SELECT * EXCEPT(rn)
		FROM latest_obs
		WHERE rn = 1
		ORDER BY city_name ASC
	`, c.table("fact_weather_observations"), c.table("dim_cities"))

	it, cancel, err := c.run(ctx, query, nil)
	if err != nil {
		return nil, err
	}
	return queryAll[models.CityObservation](it, cancel)
}

func (c *Client) DailyTrends(ctx context.Context, days int, cities []string) ([]models.DailyTrend, error) {
	var b strings.Builder
	fmt.Fprintf(&b, `
		SELECT
			city_name,
			CAST(observation_date AS STRING) AS observation_date,
			total_observations,
			avg_temperature,
			min_temperature,
			max_temperature,
			avg_humidity,
			avg_wind_speed,
			dominant_weather
		FROM %s
		WHERE observation_date >= DATE_SUB(CURRENT_DATE(), INTERVAL @days DAY)
	`, c.table("agg_daily_weather"))

	params := []bigquery.QueryParameter{
		{Name: "days", Value: days},
	}
	if len(cities) > 0 {
		b.WriteString(" AND city_name IN UNNEST(@cities)")
		params = append(params, bigquery.QueryParameter{Name: "cities", Value: cities})
	}
	b.WriteString(" ORDER BY observation_date ASC, city_name ASC")

	it, cancel, err := c.run(ctx, b.String(), params)
	if err != nil {
		return nil, err
	}
	return queryAll[models.DailyTrend](it, cancel)
}

func (c *Client) LatestQualityChecks(ctx context.Context) ([]models.QualityCheck, error) {
	query := fmt.Sprintf(`
		SELECT
			check_timestamp,
			check_name,
			check_category,
			status,
			COALESCE(metric_value, 0) AS metric_value,
			COALESCE(threshold, '') AS threshold,
			message
		FROM %s
		WHERE check_timestamp = (
			SELECT MAX(check_timestamp) FROM %s
		)
		ORDER BY check_name ASC
	`, c.table("data_quality_audit_log"), c.table("data_quality_audit_log"))

	it, cancel, err := c.run(ctx, query, nil)
	if err != nil {
		return nil, err
	}
	return queryAll[models.QualityCheck](it, cancel)
}

func (c *Client) QualityHistory(ctx context.Context, limit int) ([]models.QualityRun, error) {
	query := fmt.Sprintf(`
		SELECT check_timestamp, checks, score, warn_count, fail_count
		FROM (
			SELECT
				check_timestamp,
				COUNT(*) AS checks,
				ROUND(
					SUM(CASE status WHEN 'PASS' THEN 100.0 WHEN 'WARN' THEN 50.0 ELSE 0.0 END) / COUNT(*),
					1
				) AS score,
				COUNTIF(status = 'WARN') AS warn_count,
				COUNTIF(status = 'FAIL') AS fail_count
			FROM %s
			GROUP BY check_timestamp
			ORDER BY check_timestamp DESC
			LIMIT @limit
		)
		ORDER BY check_timestamp ASC
	`, c.table("data_quality_audit_log"))

	it, cancel, err := c.run(ctx, query, []bigquery.QueryParameter{{Name: "limit", Value: limit}})
	if err != nil {
		return nil, err
	}
	return queryAll[models.QualityRun](it, cancel)
}

func (c *Client) QualityLogs(ctx context.Context, limit int, status string) ([]models.QualityLog, error) {
	var b strings.Builder
	fmt.Fprintf(&b, `
		SELECT
			check_timestamp,
			check_name,
			check_category,
			status,
			COALESCE(metric_value, 0) AS metric_value,
			COALESCE(threshold, '') AS threshold,
			message
		FROM %s
	`, c.table("data_quality_audit_log"))

	params := []bigquery.QueryParameter{
		{Name: "limit", Value: limit},
	}
	if status != "" {
		b.WriteString(" WHERE status = @status")
		params = append(params, bigquery.QueryParameter{Name: "status", Value: status})
	}
	b.WriteString(" ORDER BY check_timestamp DESC, check_name ASC LIMIT @limit")

	it, cancel, err := c.run(ctx, b.String(), params)
	if err != nil {
		return nil, err
	}
	return queryAll[models.QualityLog](it, cancel)
}
