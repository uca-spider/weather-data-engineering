// Package models defines the JSON API contract for the weather serving layer.
package models

import "time"

type CityObservation struct {
	CityName             string    `json:"city_name" bigquery:"city_name"`
	Latitude             float64   `json:"latitude" bigquery:"latitude"`
	Longitude            float64   `json:"longitude" bigquery:"longitude"`
	ObservationTimestamp time.Time `json:"observation_timestamp" bigquery:"observation_timestamp"`
	Temperature          float64   `json:"temperature" bigquery:"temperature"`
	FeelsLike            float64   `json:"feels_like" bigquery:"feels_like"`
	Humidity             int64     `json:"humidity" bigquery:"humidity"`
	Pressure             int64     `json:"pressure" bigquery:"pressure"`
	WindSpeed            float64   `json:"wind_speed" bigquery:"wind_speed"`
	Cloudiness           int64     `json:"cloudiness" bigquery:"cloudiness"`
	WeatherMain          string    `json:"weather_main" bigquery:"weather_main"`
	WeatherDescription   string    `json:"weather_description" bigquery:"weather_description"`
}

type DailyTrend struct {
	CityName          string  `json:"city_name" bigquery:"city_name"`
	ObservationDate   string  `json:"observation_date" bigquery:"observation_date"`
	TotalObservations int64   `json:"total_observations" bigquery:"total_observations"`
	AvgTemperature    float64 `json:"avg_temperature" bigquery:"avg_temperature"`
	MinTemperature    float64 `json:"min_temperature" bigquery:"min_temperature"`
	MaxTemperature    float64 `json:"max_temperature" bigquery:"max_temperature"`
	AvgHumidity       float64 `json:"avg_humidity" bigquery:"avg_humidity"`
	AvgWindSpeed      float64 `json:"avg_wind_speed" bigquery:"avg_wind_speed"`
	DominantWeather   string  `json:"dominant_weather" bigquery:"dominant_weather"`
}

type QualityCheck struct {
	CheckTimestamp time.Time `json:"check_timestamp" bigquery:"check_timestamp"`
	CheckName      string    `json:"check_name" bigquery:"check_name"`
	CheckCategory  string    `json:"check_category" bigquery:"check_category"`
	Status         string    `json:"status" bigquery:"status"`
	MetricValue    float64   `json:"metric_value" bigquery:"metric_value"`
	Threshold      string    `json:"threshold" bigquery:"threshold"`
	Message        string    `json:"message" bigquery:"message"`
}

type QualityRun struct {
	CheckTimestamp time.Time `json:"check_timestamp" bigquery:"check_timestamp"`
	Checks         int64     `json:"checks" bigquery:"checks"`
	Score          float64   `json:"score" bigquery:"score"`
	WarnCount      int64     `json:"warn_count" bigquery:"warn_count"`
	FailCount      int64     `json:"fail_count" bigquery:"fail_count"`
}

type QualityLog = QualityCheck

type Schedule struct {
	Cron     string `json:"cron"`
	Timezone string `json:"timezone"`
}

type Overview struct {
	AvgTemperature  float64        `json:"avg_temperature"`
	HottestCity     string         `json:"hottest_city"`
	HottestTemp     float64        `json:"hottest_temperature"`
	AvgHumidity     float64        `json:"avg_humidity"`
	CitiesCount     int            `json:"cities_count"`
	LastObservation *time.Time     `json:"last_observation"`
	QualityScore    float64        `json:"quality_score"`
	QualityStatus   string         `json:"quality_status"`
	LastAudit       *time.Time     `json:"last_audit"`
	Checks          []QualityCheck `json:"checks"`
	Schedule        Schedule       `json:"schedule"`
}
