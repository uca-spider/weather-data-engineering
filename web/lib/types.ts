export type CityObservation = {
  city_name: string;
  latitude: number;
  longitude: number;
  observation_timestamp: string;
  temperature: number;
  feels_like: number;
  humidity: number;
  pressure: number;
  wind_speed: number;
  cloudiness: number;
  weather_main: string;
  weather_description: string;
};

export type DailyTrend = {
  city_name: string;
  observation_date: string;
  total_observations: number;
  avg_temperature: number;
  min_temperature: number;
  max_temperature: number;
  avg_humidity: number;
  avg_wind_speed: number;
  dominant_weather: string;
};

export type QualityCheck = {
  check_timestamp: string;
  check_name: string;
  check_category: string;
  status: "PASS" | "WARN" | "FAIL" | string;
  metric_value: number;
  threshold: string;
  message: string;
};

export type QualityRun = {
  check_timestamp: string;
  checks: number;
  score: number;
  warn_count: number;
  fail_count: number;
};

export type Schedule = {
  cron: string;
  timezone: string;
};

export type Overview = {
  avg_temperature: number;
  hottest_city: string;
  hottest_temperature: number;
  avg_humidity: number;
  cities_count: number;
  last_observation: string | null;
  quality_score: number;
  quality_status: string;
  last_audit: string | null;
  checks: QualityCheck[];
  schedule: Schedule;
};

export type CitiesResponse = {
  cities: CityObservation[];
  count: number;
};

export type TrendsResponse = {
  days: number;
  cities: string[];
  rows: DailyTrend[];
};

export type QualityLatestResponse = {
  checks: QualityCheck[];
  score: number;
  status: string;
  last_audit: string | null;
};

export type QualityHistoryResponse = {
  runs: QualityRun[];
};

export type QualityLogsResponse = {
  logs: QualityCheck[];
};
