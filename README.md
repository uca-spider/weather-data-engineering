# Weather Data Pipeline: OpenWeatherMap to BigQuery

[![Pipeline](https://github.com/uca-spider/weather-data-engineering/actions/workflows/weather_pipeline.yml/badge.svg)](https://github.com/uca-spider/weather-data-engineering/actions/workflows/weather_pipeline.yml)
[![Python 3.11](https://img.shields.io/badge/python-3.11-blue.svg)](https://www.python.org/downloads/release/python-3110/)
[![BigQuery](https://img.shields.io/badge/Google_Cloud-BigQuery-red.svg)](https://cloud.google.com/bigquery)
[![dbt-bigquery](https://img.shields.io/badge/dbt--bigquery-1.7-orange.svg)](https://www.getdbt.com/)
[![Airflow](https://img.shields.io/badge/Airflow-2.8-017CEE.svg)](https://airflow.apache.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED.svg)](https://www.docker.com/)
[![Go 1.26](https://img.shields.io/badge/Go-1.26-00ADD8.svg?logo=go&logoColor=white)](https://go.dev/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black.svg?logo=nextdotjs)](https://nextjs.org/)
[![Vercel](https://img.shields.io/badge/Vercel-deployed-000000.svg?logo=vercel)](https://vercel.com/)

A batch ELT pipeline that collects current weather for five Indonesian cities every 6 hours, loads it into **BigQuery**, models it with **dbt**, and checks its health with an automated **data quality audit**. In the cloud it runs as a **Cloud Run Job** triggered by **Cloud Scheduler** on a guaranteed 6-hour schedule; the same ELT steps can be run locally with **Apache Airflow** (Docker Compose) or manually from **GitHub Actions**. A **Go API on Cloud Run** serves the marts and a **Next.js dashboard on Vercel** visualizes them.

**Live dashboard:** [weather-spider.vercel.app](https://weather-spider.vercel.app) · **API:** [weather-api-t7zjya52lq-et.a.run.app](https://weather-api-t7zjya52lq-et.a.run.app/api/v1/overview)

**Status:** runs end to end in the cloud on **Cloud Scheduler → Cloud Run Job → BigQuery → dbt → Go API → Next.js** (pipeline live since 20 December 2026, provisioned with `infra/setup_gcp_scheduler.sh`; serving layer live since 20 December 2026, provisioned with `infra/setup_gcp_serving.sh`), locally with Docker Compose (Airflow), and manually via GitHub Actions. It has been collecting data since 2 November 2026. The schedule moved from GitHub Actions, whose `schedule` trigger turned out to be best-effort and ran only about 44% of the slots, to Cloud Scheduler on 20 December 2026 (see [Known failures](#known-failures)). A Cloud Scheduler-triggered run was verified end to end on 20 December 2026 (24/24 dbt tests, 4 audit checks logged). It is a portfolio project, not a hosted service.

## Results so far

| Metric | Value (as of 20 Dec 2026, after the Cloud Scheduler cutover) |
|--------|---------------------------|
| Cities covered | 5 (Jakarta, Surabaya, Bandung, Medan, Makassar) |
| Schedule | every 6 hours (`19 */6 * * *`, UTC) — Cloud Scheduler → Cloud Run Job; local Airflow at the same cadence |
| Rows in `raw_weather_data` | 425 (5 cities × 85 loads), 2 Nov – 20 Dec 2026 |
| Duplicate rows removed by dbt so far | 0 (425 raw rows, 425 unique observations) |
| dbt tests | 24 passing |
| Latest data quality score | 87.5 / 100 (20 Dec 2026, first Cloud Scheduler runs: 3 checks PASS, `schedule_gap` WARN 9.02 h from pre-cutover gaps, expected to clear within 24 h) |
| Serving layer | Go API on Cloud Run (`weather-api`, scale-to-zero, 5-minute cache) + Next.js dashboard on Vercel ([live](https://weather-spider.vercel.app)) |

![Airflow DAG graph](docs/images/airflow-dag.png)
![dbt lineage](docs/images/dbt-lineage.png)

## Architecture

```
OpenWeatherMap API
        |
        v
Orchestration — same ELT steps, three runners:
  - Cloud Scheduler (19 */6 * * *, UTC) -> Cloud Run Job -> src/pipeline_runner.py
    (primary: guaranteed trigger, runtime service account, no key file)
  - GitHub Actions workflow_dispatch -> src/pipeline_runner.py (manual / emergency only)
  - Airflow DAG (local, Docker): 19 */6 * * *, 2 retries, 5-minute delay

  fetch_weather
    -> validate_data            (warns only; does not stop the run) [Airflow DAG only]
    -> load_to_bigquery         (BigQuery load job, append to raw table, partitioned by day)
    -> run_dbt_transformations  (dbt run, then dbt test)
    -> run_data_quality_checks  (audit; critical failure stops the run)
    -> log_summary
        |
        v
BigQuery
  weather_data           raw_weather_data
  weather_data_staging   stg_weather_cleaned (view)
  weather_data_marts     dim_cities, dim_dates, fact_weather_observations,
                         agg_daily_weather, data_quality_audit_log
        |
        v
Go API (Cloud Run service, weather-api, read-only, 5-minute in-memory cache)
        |
        v
Next.js dashboard (Vercel) — Overview, Trends, Data Quality, Pipeline
```

## Tech stack

- Cloud Scheduler → Cloud Run Job (primary scheduled runner), Artifact Registry, Cloud Build, Secret Manager
- Apache Airflow 2.8.1 (LocalExecutor), PostgreSQL 14 for Airflow metadata
- GitHub Actions (`workflow_dispatch` manual runner)
- Google BigQuery (region `asia-southeast2`)
- dbt Core with `dbt-bigquery` 1.7.4
- Python, `requests`, `google-cloud-bigquery`
- Go 1.26 (`net/http`, `cloud.google.com/go/bigquery`) for the serving API on Cloud Run
- Next.js 15 (App Router), TypeScript, Tailwind CSS, Recharts, Leaflet for the dashboard on Vercel
- Docker and Docker Compose

## Data model

| Layer | Model | Notes |
|-------|-------|-------|
| Raw | `raw_weather_data` | Appended on every run with a BigQuery load job; table partitioned by day on `timestamp` |
| Staging | `stg_weather_cleaned` | Casts types, filters null cities and timestamps, builds `observation_id` (MD5 of city and timestamp), and removes duplicates with `QUALIFY ROW_NUMBER()` |
| Marts | `dim_cities`, `dim_dates` | Dimensions with MD5 surrogate keys |
| Marts | `fact_weather_observations` | Partitioned by `observation_date`, clustered by `city_id` and `weather_main` |
| Marts | `agg_daily_weather` | Daily average, min and max temperature, humidity, pressure, wind speed, and dominant weather per city |

dbt tests cover `not_null`, `unique`, and `relationships` on the staging and mart models (24 tests).

## Data quality

Quality is checked in three places:

1. **In the Airflow DAG (`validate_data`)**: required fields and plausible ranges for each record. It only logs warnings, and runs only in the Airflow DAG (not in the Cloud Run Job or GitHub Actions run).
2. **In dbt**: `not_null`, `unique`, and `relationships` tests run after every `dbt run`. A failing test fails the step. Runs in both runners.
3. **Audit (`WeatherQualityChecker`)**: runs after dbt in all runners, and writes every result to `weather_data_marts.data_quality_audit_log`.
   - **Freshness**: the latest observation must be within the 7-hour SLA (measured in seconds, so freshly loaded data is never misreported as stale)
   - **Completeness**: all five expected cities must be present
   - **Climate range**: temperature 15-45 °C, humidity 20-100%, pressure 900-1100 hPa
   - **Schedule gap**: batches (one load, grouped to the minute) in the last 24 hours must be at most 7 hours apart. PASS ≤ 7 h, WARN 7–12 h, FAIL > 12 h (a missed 6-hour slot) or fewer than two batches in 24 h. Freshness alone cannot catch a missed schedule, because the audit runs right after a successful load and therefore always sees a fresh observation; the gap check looks at the spacing between batches instead.
   - Each check scores PASS (100), WARN (50) or FAIL (0), and the overall score is the average of the four checks. A critical failure raises an error and stops the run.

   At cutover, the trailing 24-hour window can still contain gaps from the GitHub Actions era, so the first few audits may record `schedule_gap` as WARN or FAIL; the window is clean after 24 hours of the new schedule.

To read the overall score of the latest audit:

```sql
SELECT
  check_timestamp,
  ROUND(AVG(CASE status WHEN 'PASS' THEN 100 WHEN 'WARN' THEN 50 ELSE 0 END), 1) AS quality_score
FROM `PROJECT_ID.weather_data_marts.data_quality_audit_log`
GROUP BY check_timestamp
ORDER BY check_timestamp DESC
LIMIT 1;
```

## Getting started

### Prerequisites

- Docker and Docker Compose
- An [OpenWeatherMap](https://openweathermap.org/api) API key
- A Google Cloud project with BigQuery enabled and a service account key (JSON)

### Setup

```bash
git clone https://github.com/uca-spider/weather-data-engineering.git
cd weather-data-engineering

cp .env.example .env
# Edit .env: GCP_PROJECT_ID, OPENWEATHER_API_KEY, and the Airflow login

# Put your service account key here (this folder is git-ignored)
mkdir -p credentials
cp /path/to/your-key.json credentials/gcp-credentials.json
```

Create the dbt datasets once, then start Airflow:

```bash
python src/setup_dbt_datasets.py       # creates the staging and marts datasets
docker compose up airflow-init
docker compose up -d
```

Open Airflow at <http://localhost:8080>, log in with the user you set in `.env`, unpause `weather_ingestion_pipeline`, and trigger a run.

### Run in the cloud (Cloud Scheduler → Cloud Run Job)

This is the primary runner: a Cloud Run Job runs `src/pipeline_runner.py` (fetch, load, dbt run/test, quality audit) and is triggered by Cloud Scheduler at `19 */6 * * *` UTC. There is no local machine involved and no service-account key stored: the job runs as a runtime service account (`weather-pipeline-sa`) and reads the API key from Secret Manager (`weather-pipeline-openweather-api-key`).

Prerequisites: `gcloud` CLI authenticated with permissions to manage Cloud Run, Cloud Scheduler, Secret Manager, Artifact Registry, Cloud Build and IAM; billing enabled on the project (already required by BigQuery); the three BigQuery datasets from `python src/setup_dbt_datasets.py`.

```bash
OPENWEATHER_API_KEY=your_key bash infra/setup_gcp_scheduler.sh
```

The script is idempotent. It enables the APIs, creates the Artifact Registry repository, builds `Dockerfile.pipeline` with Cloud Build, creates the two service accounts, stores the API key as a secret version, deploys the Cloud Run Job and creates/updates the Cloud Scheduler job. Later runs without `OPENWEATHER_API_KEY` reuse the stored secret version. See [docs/SETUP.md](docs/SETUP.md#scheduler-in-cloud-run--cloud-scheduler) for the guardrails and verification steps.

### Run manually (GitHub Actions)

`.github/workflows/weather_pipeline.yml` no longer has a `schedule` trigger; it stays as a manual/emergency runner. Set the repository secrets `OPENWEATHER_API_KEY`, `GCP_PROJECT_ID` and `GCP_SA_KEY` (full service account JSON), then trigger it from the **Actions** tab with **Run workflow**. It uses the same `src/pipeline_runner.py`, with the service-account key file.

### Serving layer (Go API + Next.js dashboard)

The dashboard is live at [weather-spider.vercel.app](https://weather-spider.vercel.app) and reads the JSON API at [weather-api-t7zjya52lq-et.a.run.app](https://weather-api-t7zjya52lq-et.a.run.app). It has four pages: **Overview** (KPI cards, Indonesia map, city explorer), **Trends** (daily temperature/humidity/wind, weather distribution, heatmap), **Data Quality** (latest four checks, score history, audit log) and **Pipeline** (schedule, architecture, stack). Light and dark themes are both supported.

API endpoints:

| Endpoint | Returns |
|---|---|
| `GET /health` | Liveness probe |
| `GET /api/v1/overview` | KPI summary (avg temperature, hottest city, humidity, latest quality score/status, latest checks, schedule) |
| `GET /api/v1/cities/current` | Latest observation per city with coordinates and conditions |
| `GET /api/v1/trends?days=30&cities=Jakarta` | Daily aggregates from `agg_daily_weather` |
| `GET /api/v1/quality/latest` | Four checks from the latest audit run, score and status |
| `GET /api/v1/quality/history?limit=60` | Score and status per audit run |
| `GET /api/v1/quality/logs?status=WARN&limit=100` | Audit log entries, optionally filtered by status |

Run the API locally (it reads BigQuery via Application Default Credentials):

```bash
cd api
GOOGLE_APPLICATION_CREDENTIALS=../credentials/gcp-credentials.json go run ./cmd/server
# http://localhost:8080/health
```

Run the dashboard locally against that API:

```bash
cd web
cp .env.example .env.local   # API_URL and NEXT_PUBLIC_API_URL = http://localhost:8080
npm install
npm run dev
# http://localhost:3000
```

Deploy the API to Cloud Run (idempotent; builds `api/Dockerfile` with Cloud Build, creates `weather-serving-sa`, deploys `weather-api` with scale-to-zero, per-IP rate limiting and CORS for `*.vercel.app`):

```bash
bash infra/setup_gcp_serving.sh
```

The dashboard is a Vercel project named `weather-spider` with **Root Directory** `web/`, connected to this repository (pushes to `main` auto-deploy). Production environment variables: `API_URL` and `NEXT_PUBLIC_API_URL`, both set to the Cloud Run URL printed by the setup script. To deploy manually: `vercel deploy --prod --yes --project weather-spider` from the repository root. See [docs/SETUP.md](docs/SETUP.md#serving-layer-go-api--nextjs-dashboard) for details.

> Never commit `.env` or anything in `credentials/`. Both are listed in `.gitignore`.

### Checking pipeline health

Count DAG runs by state from the Airflow metadata database:

```bash
docker compose exec -T postgres psql -U airflow -d airflow -c "SELECT run_type, state, COUNT(*) FROM dag_run WHERE dag_id='weather_ingestion_pipeline' GROUP BY run_type, state ORDER BY run_type, state;"
```

For the cloud runner, inspect the Cloud Run Job executions and the scheduler:

```bash
gcloud run jobs executions list --job weather-pipeline --region asia-southeast2 --limit 10
gcloud scheduler jobs describe weather-pipeline-6h --location asia-southeast2
gcloud logging read 'resource.type="cloud_run_job" AND resource.labels.job_name="weather-pipeline"' --limit 20 --freshness=1d
```

For manual runs, check the repository's **Actions** tab.

## Project structure

```
weather-data-engineering/
├── .github/workflows/
│   └── weather_pipeline.yml            # Manual cloud run (workflow_dispatch only)
├── airflow/dags/
│   └── weather_ingestion_pipeline.py   # Ingestion DAG (local Airflow)
├── dbt/weather_dbt/
│   ├── models/staging/                 # stg_weather_cleaned + sources and tests
│   └── models/marts/                   # dim, fact and aggregate models + tests
├── api/
│   ├── cmd/server/                     # Go API entrypoint
│   ├── internal/                       # config, BigQuery queries, handlers, middleware, cache
│   ├── Dockerfile                      # Multi-stage build → distroless nonroot
│   └── go.mod
├── web/
│   ├── app/                            # Next.js App Router pages (overview, trends, quality, pipeline)
│   ├── components/                     # KPI cards, map, charts, tables, theme toggle
│   └── lib/                            # API client, types, formatting helpers
├── src/
│   ├── ingestion/                      # API fetcher and BigQuery loader
│   ├── validation/                     # WeatherQualityChecker (4 checks incl. schedule gap)
│   └── pipeline_runner.py              # Standalone ELT runner (Cloud Run Job / GitHub Actions)
├── infra/
│   ├── setup_gcp_scheduler.sh          # Provisions Cloud Run Job + Cloud Scheduler (idempotent)
│   ├── cloudbuild.pipeline.yaml        # Cloud Build config for the pipeline image
│   ├── setup_gcp_serving.sh            # Provisions Cloud Run service weather-api (idempotent)
│   └── cloudbuild.api.yaml             # Cloud Build config for the API image
├── docs/images/                        # Screenshots used in this README
├── docker-compose.yml
├── Dockerfile                          # Airflow image with dbt installed
├── Dockerfile.pipeline                 # Slim runtime image for the Cloud Run Job
├── .env.example
├── requirements.txt
└── requirements-pipeline.txt           # Runtime deps for the Cloud Run Job image
```

## Design decisions and trade-offs

- **Append to raw, deduplicate in dbt.** The loader uses a BigQuery load job (`load_table_from_json` with `WRITE_APPEND`) and never updates rows. Duplicates are removed in the staging layer. The raw table is a full history, but the loader itself is not idempotent. Re-running a failed task can add duplicate raw rows, which dbt then removes. No duplicates have occurred so far (425 raw rows, 425 unique observations), so this mechanism is covered by dbt's `unique` test but not yet exercised by real duplicates. The loader originally used streaming inserts (`insert_rows_json`), but those land in a buffer that is not immediately visible, so dbt could rebuild the marts before the new rows were queryable; a load job makes the data available synchronously.
- **Partitioning and clustering.** The raw table is partitioned by day, and the fact table is partitioned by date and clustered by city and weather type, to limit the data scanned by serving API queries.
- **Quality gate after dbt.** The audit reads the marts, so it checks what the serving API exposes, and a stale or incomplete load stops the pipeline. The `schedule_gap` check makes a missed 6-hour slot visible too, which the freshness check alone could not do.
- **Freshness measured in seconds.** `TIMESTAMP_DIFF` in minutes rounds a just-loaded observation down to 0, and `0 or 9999` in Python then falls back to "no data"; measuring in seconds avoids that false alarm.
- **Guaranteed trigger on Cloud Scheduler, compute on Cloud Run Jobs.** GitHub Actions `schedule` triggers share a queue and proved unreliable (see [Known failures](#known-failures)), so the trigger moved to a dedicated scheduler and the runner to a container. The job uses the runtime service account through ADC (`DBT_TARGET=cloud` in `profiles.yml`), so no long-lived key is stored in Secret Manager, only the OpenWeatherMap API key. Scheduler retries are disabled because the loader is not idempotent yet; the job itself allows one task retry and a 15-minute timeout.
- **Serving split: Go API on Cloud Run, Next.js on Vercel.** The Go service reads only the marts through ADC as `weather-serving-sa` (`bigquery.jobUser` plus dataset-level `READER` on `weather_data_marts`), caches responses in memory for 5 minutes (max 256 entries), sets `Cache-Control` headers and restricts browser origins via `ALLOWED_ORIGINS` (including `https://*.vercel.app` for previews). It is hardened against abuse: per-IP token-bucket rate limiting (default 60 requests/minute, burst 20, `429` with `Retry-After`), a city allowlist that rejects unknown/malformed `cities` values (`400`) and normalizes them for cache keys, bounded query parameters and URI length, defensive security headers, parameterized BigQuery queries and `--max-instances 2` on Cloud Run. The Next.js dashboard renders pages on the server with a 5-minute revalidate, so browser visitors never talk to BigQuery. This replaced the local Streamlit dashboard, which mixed hardcoded light cards into a dark theme and had a stale KPI query. The health route is `/health` because Cloud Run intercepts `/healthz` at its frontend.
- **Cost stays inside the free tier.** With 1 vCPU, 512 MiB, ~2 minutes per run and 4 runs a day, the job uses roughly 14,400 vCPU-seconds and 7,200 GiB-seconds per month against monthly free tiers of 240,000 vCPU-seconds and 450,000 GiB-seconds. The API service (1 vCPU, 256 MiB, scale-to-zero, max 2 instances), Cloud Scheduler (1 job, 3 free), Secret Manager, Cloud Build and Vercel Hobby are also within their free tiers; even without the free tier, the Cloud Run usage at this size is under $0.30/month. Artifact Registry has a 0.5 GB free tier, so untagged images older than 7 days are removed automatically by the policy in `infra/artifact-cleanup-policy.json` (only the two `:latest` images, ~197 MB, are kept). Cloud Build source snapshots in the default staging bucket are excluded from the build context via `.gcloudignore` and expire after 1 day via `infra/gcs-cloudbuild-lifecycle.json`. Keep an eye on runaway retries and set a billing budget alert as described in [docs/SETUP.md](docs/SETUP.md#scheduler-in-cloud-run--cloud-scheduler).
- **6-hour schedule.** Weather changes slowly, and 6 hours keeps API calls and BigQuery usage small.

## Known failures

Two of 16 early runs failed (4 and 5 Nov 2026, the 18:00 WIB slot). In both cases `fetch_weather` failed on all three attempts with connection errors for every city within milliseconds. The cause was that the local machine was offline: the pipeline ran on a laptop that uses a mobile hotspot, which was switched off at that time of day. No data was loaded for those slots, and the downstream tasks were marked `upstream_failed`. The current-weather endpoint cannot be backfilled, so those slots remain gaps in the data.

Since 21 November 2026 the pipeline also ran on GitHub Actions, which is not tied to the laptop, so the laptop-offline gaps stopped. But GitHub Actions `schedule` triggers are best-effort, and the misses were much larger than "occasional": between 21 Nov and 20 Dec 2026 only **51 of ~115 scheduled slots ran (~44%)**, an average of 1.76 runs per day instead of 4. The median gap between runs was 12.3 hours, with gaps of 17–29 hours (for example 30 Nov–4 Dec and 14–15 Dec); some days had only one load (5 rows). Offsetting the cron to minute 19 did not fix it. Since the freshness audit runs right after a successful load, it never flagged these misses — which is why the `schedule_gap` check was added together with the move to Cloud Scheduler.

## Limitations

- Missed slots cannot be backfilled, because the API returns only current conditions
- Single data source (OpenWeatherMap) and five cities, so the data volume is small (5 rows per run; 20 rows per day when all four slots run)
- The loader is not idempotent: a retried run can append duplicate raw rows, which dbt then deduplicates. For the same reason, Cloud Scheduler retries are set to 0 and the Cloud Run Job allows only one task retry
- `validate_data` runs only in the Airflow DAG, not in the Cloud Run Job or GitHub Actions
- No unit tests for the Python code yet (the dbt tests are the automated checks); the Go API has handler and middleware tests, the Next.js app has no automated tests yet
- The serving API and dashboard are public and read-only with no authentication; rate limiting is in-memory per Cloud Run instance (at most 2 instances), so it is not a distributed limit. That is fine for public weather data but not for private data or strict abuse protection
- Great Expectations is not used; quality checks are custom
- Authentication differs by runner: the Cloud Run Job uses its runtime service account (no key file), Airflow locally uses a mounted key file, and manual GitHub Actions runs use a long-lived service-account key stored in repository secrets (`GCP_SA_KEY`)
- The first audit after the cutover can still see pre-cutover gaps in its trailing 24-hour window and record `schedule_gap` as WARN/FAIL; this clears after 24 hours
- No alerting; failures are visible only in the Cloud Run execution logs, Airflow UI or the GitHub Actions run log

## Roadmap

- [x] Run the pipeline outside the laptop — done via GitHub Actions (21 Nov 2026), then replaced because its schedule dropped ~56% of slots
- [x] Move scheduling to a guaranteed trigger — done via Cloud Scheduler → Cloud Run Job (20 Dec 2026), plus a `schedule_gap` audit check
- [ ] Make the load fully idempotent (`MERGE` on `observation_id`; the loader now uses a load job but still appends)
- [ ] Unit tests for the fetcher, loader and quality checker (pytest), run in GitHub Actions
- [ ] Log the underlying exception for connection errors in the fetcher
- [x] Deploy the dashboard — done via Go API on Cloud Run + Next.js on Vercel (20 Dec 2026)
- [ ] CI/CD via GitHub Actions + Workload Identity Federation (Go tests, dbt parse, frontend build; deploy API on push to `main`)
- [ ] Uptime checks and Cloud Monitoring alerts for the API, dashboard and pipeline job
- [ ] Add alerts on audit or task failure (email or chat webhook)
- [ ] Evaluate a second data source with historical data (for example Open-Meteo) for backfill and cross-source checks

## Acknowledgements

Weather data from [OpenWeatherMap](https://openweathermap.org/). Map tiles in the dashboard are © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors and [CARTO](https://carto.com/attributions).
