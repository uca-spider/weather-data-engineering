# 🚀 Setup Guide

Complete step-by-step instructions to set up the Weather Data Engineering Pipeline.

## Table of Contents
- [Prerequisites](#prerequisites)
- [GCP Setup](#gcp-setup)
- [API Keys](#api-keys)
- [Local Environment](#local-environment)
- [Docker Setup](#docker-setup)
- [Serving Layer (Go API + Next.js)](#serving-layer-go-api--nextjs-dashboard)
- [Verification](#verification)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Software
- **Docker Desktop** (4.0+)
  - Windows: [Download](https://www.docker.com/products/docker-desktop)
  - Mac: [Download](https://www.docker.com/products/docker-desktop)
  - Linux: `sudo apt install docker.io docker-compose`
- **Python 3.11+**
  - Check: `python --version`
  - Download: [python.org](https://www.python.org/downloads/)
- **Git**
  - Check: `git --version`
  - Download: [git-scm.com](https://git-scm.com/)
- **Go 1.26+** (for the serving API; the Go toolchain can also auto-download it)
  - Check: `go version`
- **Node.js 20+ and npm** (for the Next.js dashboard)
  - Check: `node --version`
- **Vercel CLI** (optional, for manual dashboard deploys)
  - `npm install -g vercel@latest`

### Accounts Needed
- Google Cloud Platform (Free tier)
- OpenWeatherMap (Free API key)
- Vercel (Hobby/free tier) — for the dashboard

---

## GCP Setup

### 1. Create GCP Account

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Sign up (you'll get $300 free credits for 90 days)
3. Complete billing setup (required but won't be charged within free tier)

### 2. Create New Project

```bash
# Via Console UI
1. Go to: https://console.cloud.google.com/projectcreate
2. Project Name: "weather-data-engineering"
3. Click "Create"
4. Note your PROJECT_ID (will be used later)

# Or via gcloud CLI (after installing gcloud)
gcloud projects create weather-data-engineering
gcloud config set project weather-data-engineering
```

### 3. Enable Required APIs

```bash
# Via Console UI
Go to: APIs & Services > Enable APIs and Services
Search and enable:
- BigQuery API
- BigQuery Data Transfer API

# Or via gcloud CLI
gcloud services enable bigquery.googleapis.com
gcloud services enable bigquerydatatransfer.googleapis.com
```

### 4. Create BigQuery Dataset

```bash
# Via Console UI
1. Go to BigQuery: https://console.cloud.google.com/bigquery
2. Click your project name
3. Click "CREATE DATASET"
   - Dataset ID: weather_data
   - Location: choose one region and keep it for all later steps
   - Default table expiration: Never
4. Click "CREATE DATASET"

# Or via bq CLI
bq --location=<your-region> mk --dataset weather_data
```

### 5. Create Service Account

```bash
# Via Console UI
1. Go to: IAM & Admin > Service Accounts
2. Click "CREATE SERVICE ACCOUNT"
3. Service account details:
   - Name: weather-pipeline-sa
   - ID: weather-pipeline-sa
   - Description: Service account for weather data pipeline
4. Click "CREATE AND CONTINUE"
5. Grant roles:
   - BigQuery Data Editor
   - BigQuery Job User
6. Click "DONE"

# Or via gcloud CLI
gcloud iam service-accounts create weather-pipeline-sa \
    --display-name="Weather Pipeline Service Account"

gcloud projects add-iam-policy-binding weather-data-engineering \
    --member="serviceAccount:weather-pipeline-sa@weather-data-engineering.iam.gserviceaccount.com" \
    --role="roles/bigquery.dataEditor"

gcloud projects add-iam-policy-binding weather-data-engineering \
    --member="serviceAccount:weather-pipeline-sa@weather-data-engineering.iam.gserviceaccount.com" \
    --role="roles/bigquery.jobUser"
```

### 6. Create and Download Service Account Key

```bash
# Via Console UI
1. Go to: IAM & Admin > Service Accounts
2. Click on "weather-pipeline-sa@..."
3. Go to "KEYS" tab
4. Click "ADD KEY" > "Create new key"
5. Select "JSON"
6. Click "CREATE"
7. Save file as: gcp-credentials.json
8. IMPORTANT: Keep this file secure, never commit to git!

# Or via gcloud CLI
gcloud iam service-accounts keys create gcp-credentials.json \
    --iam-account=weather-pipeline-sa@weather-data-engineering.iam.gserviceaccount.com
```

### 7. Move Credentials to Project

```bash
# Create credentials directory
mkdir -p credentials

# Move the downloaded JSON file
mv ~/Downloads/gcp-credentials.json credentials/

# Secure the file
chmod 600 credentials/gcp-credentials.json
```

---

## API Keys

### OpenWeatherMap API

1. Go to [OpenWeatherMap](https://openweathermap.org/api)
2. Sign up for free account
3. Go to [API Keys](https://home.openweathermap.org/api_keys)
4. Copy your API key
5. Free tier: 1,000 calls/day (sufficient for this project)

---

## Local Environment

### 1. Clone Repository

```bash
git clone https://github.com/uca-spider/weather-data-engineering.git
cd weather-data-engineering
```

### 2. Create Virtual Environment

```bash
# Create venv
python -m venv venv

# Activate
# Windows
venv\Scripts\activate
# Mac/Linux
source venv/bin/activate

# Verify
which python  # Should point to venv
```

### 3. Install Python Dependencies

```bash
# Upgrade pip
pip install --upgrade pip

# Install requirements
pip install -r requirements.txt

# Verify installation (Airflow itself runs inside Docker, not in this venv)
python -c "import google.cloud.bigquery; print('BigQuery client OK')"
```

### 4. Configure Environment Variables

```bash
# Copy template
cp .env.example .env

# Edit .env file
nano .env  # or use your preferred editor
```

**.env file contents:**
```bash
# GCP Configuration
GCP_PROJECT_ID=weather-data-engineering
GCP_DATASET_ID=weather_data
GOOGLE_APPLICATION_CREDENTIALS=/opt/airflow/credentials/gcp-credentials.json

# API Keys
OPENWEATHER_API_KEY=your_openweathermap_api_key_here

# Airflow
AIRFLOW_UID=50000
```

Airflow executor and metadata database settings are defined in `docker-compose.yml`.
`.env.example` contains more entries than the code reads; the ones above are the
ones actually used.

---

## Docker Setup

### 1. Initialize Airflow

```bash
# Create necessary directories
mkdir -p ./airflow/dags ./airflow/logs ./airflow/plugins ./airflow/config
mkdir -p ./credentials

# Set permissions
chmod -R 777 ./airflow/logs

# Initialize Airflow database
docker-compose up airflow-init
```

### 2. Start Services

```bash
# Start all services
docker-compose up -d

# Verify services are running
docker-compose ps

# Expected output:
# NAME                     STATUS
# airflow-webserver        Up (healthy)
# airflow-scheduler        Up (healthy)
# postgres                 Up (healthy)
```

### 3. Access Airflow UI

```bash
# Open browser
http://localhost:8080

# Local default login created by docker-compose.yml (change it if the port is exposed):
Username: airflow
Password: airflow
```

---

## Verification

### 1. Check Airflow Connection

```bash
# List DAGs
docker-compose exec airflow-webserver airflow dags list

# Should see: weather_ingestion_pipeline
```

### 2. Test BigQuery Connection

```bash
# Test from Python
python << EOF
from google.cloud import bigquery
import os

os.environ['GOOGLE_APPLICATION_CREDENTIALS'] = 'credentials/gcp-credentials.json'
client = bigquery.Client(project='weather-data-engineering')

# List datasets
datasets = list(client.list_datasets())
print(f"Found {len(datasets)} datasets")
for dataset in datasets:
    print(f"  - {dataset.dataset_id}")
EOF
```

### 3. Test API Keys

```bash
# Test OpenWeatherMap
python << EOF
import requests
import os

api_key = os.getenv('OPENWEATHER_API_KEY')
url = f"https://api.openweathermap.org/data/2.5/weather?q=Jakarta&appid={api_key}"
response = requests.get(url)
print(f"Status: {response.status_code}")
print(f"Response: {response.json()}")
EOF

```

### 4. Run Test DAG

```bash
# Trigger test run
docker-compose exec airflow-webserver airflow dags trigger weather_ingestion_pipeline

# Watch logs
docker-compose logs -f airflow-scheduler
```

---

## Troubleshooting

### Issue: Docker containers won't start

```bash
# Check Docker is running
docker ps

# Check logs
docker-compose logs

# Restart
docker-compose down
docker-compose up -d
```

### Issue: Permission denied on credentials

```bash
# Fix permissions
chmod 600 credentials/gcp-credentials.json

# Ensure correct path in .env
echo $GOOGLE_APPLICATION_CREDENTIALS
```

### Issue: BigQuery authentication failed

```bash
# Verify service account has correct roles
gcloud projects get-iam-policy weather-data-engineering \
    --flatten="bindings[].members" \
    --filter="bindings.members:weather-pipeline-sa@*"

# Should show:
# - roles/bigquery.dataEditor
# - roles/bigquery.jobUser
```

### Issue: Airflow DAG not showing

```bash
# Check DAG for syntax errors
docker-compose exec airflow-webserver python /opt/airflow/dags/weather_ingestion_pipeline.py

# Refresh DAGs
docker-compose exec airflow-webserver airflow dags reserialize
```

### Issue: OpenWeatherMap API rate limit

```bash
# Check remaining calls
# Response header: X-RateLimit-Remaining

# The DAG runs 4 times a day x 5 cities = 20 calls/day, far below the limit.
# If you hit it anyway, check for repeated manual triggers.
```

### Issue: Port 8080 already in use

```bash
# Find process using port
# Windows
netstat -ano | findstr :8080
# Mac/Linux
lsof -i :8080

# Kill process or change Airflow port in docker-compose.yml
# ports:
#   - "8081:8080"
```

---

## Scheduler in Cloud Run + Cloud Scheduler

This is the primary scheduled runner: Cloud Scheduler triggers a Cloud Run Job
every 6 hours (`19 */6 * * *`, UTC) and the job runs
`python src/pipeline_runner.py` (fetch → load → dbt run/test → quality audit).
It replaces the GitHub Actions `schedule` trigger, which was best-effort (only
51 of ~115 slots ran between 21 Nov and 20 Dec 2026).

### Prerequisites

- `gcloud` CLI installed and authenticated (`gcloud auth login`) with permissions
  to manage Cloud Run, Cloud Scheduler, Secret Manager, Artifact Registry,
  Cloud Build and IAM
- Billing enabled on the GCP project (already needed for BigQuery)
- The three BigQuery datasets exist: `python src/setup_dbt_datasets.py`

**Authentication options.** `gcloud auth login` (your own user account) is the
simplest and needs no key file. A service-account key also works:

```bash
gcloud auth activate-service-account --key-file=credentials/gcp-credentials.json
```

but that account needs admin-level roles, because the script enables APIs,
creates service accounts, grants IAM bindings and deploys Cloud Run/Scheduler
resources: Service Usage Admin, Cloud Run Admin, Cloud Scheduler Admin, Secret
Manager Admin, Artifact Registry Admin, Cloud Build Editor, Service Account
Admin, Project IAM Admin, Service Account User and Storage Admin (the last one
for the `gcloud builds submit` staging bucket). The BigQuery-only key in
`credentials/` (`weather@weather-513509.iam.gserviceaccount.com`) is **not**
enough. The key is only used to provision; at runtime the Cloud Run Job uses its
own runtime service account and no key file. Running this section in
**Cloud Shell** is another option: `gcloud` and authentication are already set
up there.

### Provision

```bash
# from the repository root
OPENWEATHER_API_KEY=your_openweathermap_key bash infra/setup_gcp_scheduler.sh
```

The script is idempotent (safe to re-run). It creates or updates:

| Resource | Default name | Notes |
|----------|--------------|-------|
| Artifact Registry repo | `weather-pipeline` (region `asia-southeast2`) | Docker image repository |
| Pipeline image | `asia-southeast2-docker.pkg.dev/PROJECT_ID/weather-pipeline/pipeline:latest` | Built from `Dockerfile.pipeline` via `infra/cloudbuild.pipeline.yaml` |
| Runtime service account | `weather-pipeline-sa` | `roles/bigquery.dataEditor`, `roles/bigquery.jobUser`, `roles/secretmanager.secretAccessor` on the API-key secret only |
| Scheduler service account | `weather-scheduler-sa` | `roles/run.invoker` on the Cloud Run Job only |
| Secret Manager secret | `weather-pipeline-openweather-api-key` | Holds `OPENWEATHER_API_KEY` |
| Cloud Run Job | `weather-pipeline` | 1 vCPU, 512 MiB, 1 task, timeout 15m, `--max-retries 1`, env `DBT_TARGET=cloud` (ADC, no key file) |
| Cloud Scheduler job | `weather-pipeline-6h` | `19 */6 * * *` UTC, POST to `run.googleapis.com/.../jobs/weather-pipeline:run` with an OAuth token |

Re-running without `OPENWEATHER_API_KEY` reuses the stored secret version. The
image, job and scheduler job are updated in place.

### Guardrails (keeping cost inside the free tier)

At 1 vCPU / 512 MiB, ~2 minutes per run and 4 runs a day, the job uses about
14,400 vCPU-seconds and 7,200 GiB-seconds per month, well inside the Cloud Run
Jobs free tier (240,000 vCPU-seconds and 450,000 GiB-seconds per month).
Cloud Scheduler (3 jobs free per billing account), Secret Manager and Cloud
Build are also within their free tiers. Even without the free tier, Cloud Run
would cost roughly $0.27/month at this size.

- Job limits: 1 vCPU, 512 MiB, `--task-timeout 15m`, `--max-retries 1` so a hung
  run cannot burn time indefinitely
- Scheduler retries are disabled (`--max-retry-attempts 0`) because the loader is
  not idempotent yet; a scheduler retry after a partial failure could append
  duplicate raw rows
- Set a billing budget alert once (console: **Billing → Budgets & alerts → Create
  budget**, scope to this project, amount e.g. `$5`, alerts at 50% and 100% of
  actual spend). Cloud Run free-tier usage is not charged, so the alert is only a
  safety net against runaway usage
- Artifact Registry stores the pipeline and API images in the shared
  `weather-pipeline` repository, against a 0.5 GB free tier. The policy in
  `infra/artifact-cleanup-policy.json` deletes untagged images older than 7 days,
  so old builds do not accumulate. Preview it with `--dry-run`, then apply:

  ```bash
  gcloud artifacts repositories set-cleanup-policies weather-pipeline \
    --location asia-southeast2 \
    --policy infra/artifact-cleanup-policy.json --dry-run
  gcloud artifacts repositories set-cleanup-policies weather-pipeline \
    --location asia-southeast2 \
    --policy infra/artifact-cleanup-policy.json --no-dry-run
  ```

  Only the two `:latest` images are kept between deploys (~197 MB total).
- Cloud Build uploads source snapshots to its default staging bucket
  (`gs://PROJECT_ID_cloudbuild/source/`). The repo-level and `api/` `.gcloudignore`
  files keep those archives small (no `venv/`, `node_modules/`, `web/` or local
  `api/bin/*.exe`), and the lifecycle policy in
  `infra/gcs-cloudbuild-lifecycle.json` deletes snapshots older than 1 day. Apply it
  with:

  ```bash
  gcloud storage buckets update gs://PROJECT_ID_cloudbuild \
    --lifecycle-file infra/gcs-cloudbuild-lifecycle.json
  ```

### Verify

```bash
# Run the job once manually and wait for it to finish
gcloud run jobs execute weather-pipeline --region asia-southeast2 --wait

# Check the latest executions
gcloud run jobs executions list --job weather-pipeline --region asia-southeast2 --limit 5

# Trigger the scheduler immediately instead of waiting for the next slot
gcloud scheduler jobs run weather-pipeline-6h --location asia-southeast2

# Read the job logs
gcloud logging read 'resource.type="cloud_run_job" AND resource.labels.job_name="weather-pipeline"' \
  --limit 50 --freshness=1d
```

A healthy run ends with `ALL PIPELINE STAGES COMPLETED SUCCESSFULLY` and adds 5
rows to `raw_weather_data` plus 4 rows (freshness, completeness, climate range,
schedule gap) to `weather_data_marts.data_quality_audit_log`.

### Cleanup

```bash
gcloud scheduler jobs delete weather-pipeline-6h --location asia-southeast2
gcloud run jobs delete weather-pipeline --region asia-southeast2
gcloud artifacts repositories delete weather-pipeline --location asia-southeast2
gcloud secrets delete weather-pipeline-openweather-api-key
gcloud iam service-accounts delete weather-pipeline-sa@PROJECT_ID.iam.gserviceaccount.com
gcloud iam service-accounts delete weather-scheduler-sa@PROJECT_ID.iam.gserviceaccount.com
```

### Troubleshooting

- **Scheduler execution shows 403 / permission denied**: the scheduler service
  account needs `roles/run.invoker` on the job. Re-run the setup script or check
  with `gcloud run jobs get-iam-policy weather-pipeline --region asia-southeast2`.
- **dbt fails with authentication errors in the job**: confirm the job has
  `DBT_TARGET=cloud` and that `weather-pipeline-sa` has `roles/bigquery.dataEditor`
  and `roles/bigquery.jobUser`.
- **`schedule_gap` is WARN/FAIL right after cutover**: expected while the
  trailing 24-hour window still contains gaps from the old GitHub Actions
  schedule. It clears after 24 hours of the new schedule.

---

## Serving layer: Go API + Next.js dashboard

The serving layer is public and read-only:

```
Next.js dashboard (Vercel, project weather-spider, root web/)
        |
        v  HTTPS JSON (server-side fetch, revalidate 300s)
Go API (Cloud Run service weather-api, scale-to-zero, 5-min in-memory cache)
        |
        v  ADC as weather-serving-sa (jobUser + dataset READER on weather_data_marts)
BigQuery marts
```

### Prerequisites

- `gcloud` CLI installed and authenticated (`gcloud auth login`) with permissions
  to manage Cloud Run, Artifact Registry, Cloud Build and IAM (the same
  requirements as the scheduler setup script)
- `curl` and `node` on `PATH` (the setup script uses them to patch dataset-level
  IAM, because `bq add-iam-policy-binding -d` is allowlist-only)
- A Vercel account of your own and Vercel CLI 48+ for manual deploys. Recent CLI
  versions use the OAuth 2.0 device flow: `vercel login` prints a URL and a code
  to approve in the browser, then verify with `vercel whoami`.

### Provision the API

```bash
# from the repository root
bash infra/setup_gcp_serving.sh
```

The script is idempotent. It creates or updates:

| Resource | Default name | Notes |
|----------|--------------|-------|
| Artifact Registry repo | `weather-pipeline` (region `asia-southeast2`) | Reused from the pipeline setup if present |
| API image | `asia-southeast2-docker.pkg.dev/PROJECT_ID/weather-pipeline/weather-api:latest` | Built from `api/Dockerfile` via `infra/cloudbuild.api.yaml` |
| Serving service account | `weather-serving-sa` | `roles/bigquery.jobUser` on the project; `READER` (`roles/bigquery.dataViewer`) on the `weather_data_marts` dataset only |
| Cloud Run service | `weather-api` | 1 vCPU, 256 MiB, concurrency 80, timeout 30s, min 0 / max 2 instances, public (`--allow-unauthenticated`) |

Environment overrides: `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_MARTS_DATASET`,
`SERVICE_NAME`, `SERVICE_ACCOUNT_NAME`, `REPOSITORY`, `ALLOWED_ORIGINS`
(default `http://localhost:3000,https://*.vercel.app`), `ALLOWED_CITIES`
(default `Jakarta,Surabaya,Bandung,Medan,Makassar`), `CACHE_TTL_SECONDS`
(default `300`), `RATE_LIMIT_RPM` (default `60` per client IP per instance,
`0` disables) and `RATE_LIMIT_BURST` (default `20`). The script prints the Cloud
Run URL and smoke tests `/health` and `/api/v1/overview`.

To allow a custom dashboard domain, add it to `ALLOWED_ORIGINS` (comma-separated)
and re-run the script.

### Security

The API serves public, read-only weather data without authentication, so the
goal is to keep it cheap and hard to abuse:

- **Per-IP rate limiting.** In-memory token bucket, default 60 requests/minute
  with a burst of 20, returning `429` with `Retry-After`. The limiter is per
  Cloud Run instance (max 2 instances), so the effective ceiling is at most
  about 2x that value; `X-Forwarded-For` uses the rightmost entry appended by
  Cloud Run, so clients cannot spoof a fresh IP per request. Rejected requests
  are logged with the client IP.
- **Bounded work per request.** `cities` is validated against `ALLOWED_CITIES`
  (unknown or malformed values return `400`), deduplicated, canonicalized and
  sorted, so equivalent requests share a cache key and random parameters cannot
  trigger arbitrary BigQuery jobs. `days` is clamped to 1-365, `limit` to
  1-1000, request URIs longer than 2048 bytes get `414`, and the in-memory cache
  is capped at 256 entries.
- **Least privilege.** The service account has `roles/bigquery.jobUser` plus
  `READER` on `weather_data_marts` only; all queries are parameterized and
  table names come from configuration. The pipeline job can only be invoked by
  `weather-scheduler-sa`.
- **Defensive headers and limits.** `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
  `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`,
  `Strict-Transport-Security`, 16 KiB max request headers, 10 s read timeout,
  30 s write timeout, 30 s Cloud Run request timeout and `--max-instances 2`
  cap compute. CORS restricts browser origins, but is not an access control:
  the API is public by design.
- **Injection safety.** All BigQuery values are query parameters; the only
  interpolation is fixed table identifiers from config.

### Run locally

API (reads BigQuery via Application Default Credentials):

```bash
cd api
GOOGLE_APPLICATION_CREDENTIALS=../credentials/gcp-credentials.json go run ./cmd/server
# GET http://localhost:8080/health
```

Dashboard:

```bash
cd web
cp .env.example .env.local   # API_URL and NEXT_PUBLIC_API_URL = http://localhost:8080
npm install
npm run dev
# http://localhost:3000
```

### Deploy the dashboard (Vercel)

The Vercel project is `weather-spider`, connected to this GitHub repository with
**Root Directory** set to `web/` and Production Branch `main`. Pushes to `main`
auto-deploy.

1. Set environment variables for Production, Preview and Development:

   ```bash
   vercel env add API_URL production --value "https://<your-cloud-run-url>" --yes --no-sensitive --force
   vercel env add NEXT_PUBLIC_API_URL production --value "https://<your-cloud-run-url>" --yes --no-sensitive --force
   ```

   Repeat for `preview` and `development` if needed.

2. Deploy manually from the repository root (not from `web/`, because Vercel
   applies the project Root Directory to the uploaded repository):

   ```bash
   vercel whoami   # must show your own account
   vercel deploy --prod --yes --project weather-spider
   ```

3. If the project Root Directory is wrong, fix it with:

   ```bash
   vercel project update weather-spider --root-directory web
   ```

### Verify

```bash
API_URL=$(gcloud run services describe weather-api --region asia-southeast2 --format 'value(status.url)')
curl -fsS "$API_URL/health"
curl -fsS "$API_URL/api/v1/overview"
curl -sS -D - -o /dev/null -H "Origin: https://weather-spider.vercel.app" "$API_URL/api/v1/overview" | grep -i access-control-allow-origin
```

Then open the dashboard pages `/`, `/trends`, `/quality` and `/pipeline` and
check that data loads in both light and dark themes.

Security smoke checks:

```bash
# Validation: unknown city returns 400
curl -sS -o /dev/null -w '%{http_code}\n' "$API_URL/api/v1/trends?cities=Atlantis"

# Security headers are present
curl -sS -D - -o /dev/null "$API_URL/health" | grep -iE 'x-content-type-options|x-frame-options|content-security-policy'

# Burst above 20 requests quickly returns 429 with Retry-After
for i in $(seq 1 30); do
  curl -sS -o /dev/null -w '%{http_code}\n' "$API_URL/health"
done | sort | uniq -c
```

The 429s clear within a few seconds as tokens refill (one per second at the
default rate). If you need stronger edge protection later (distributed rate
limiting, bot rules, IP allow/deny), put Cloud Armor or an API gateway in front
of Cloud Run; for a portfolio project the in-app limiter plus `--max-instances 2`
is enough.

### Cleanup

```bash
gcloud run services delete weather-api --region asia-southeast2
gcloud iam service-accounts delete weather-serving-sa@PROJECT_ID.iam.gserviceaccount.com
```

Delete the Vercel project from the dashboard or with
`vercel project delete weather-spider`. Keep the Artifact Registry repository if
the pipeline still uses it.

### Troubleshooting

- **`/healthz` returns 404 on Cloud Run**: Cloud Run intercepts `/healthz` at its
  frontend; use `/health`.
- **CORS header missing**: add the exact frontend origin to `ALLOWED_ORIGINS` and
  re-run `infra/setup_gcp_serving.sh`.
- **Vercel deploy fails with `Root Directory "web" does not exist`**: deploy from
  the repository root with `--project weather-spider`, or update the project root
  with `vercel project update weather-spider --root-directory web`.
- **API returns 500**: check `gcloud run services logs read weather-api --region asia-southeast2 --limit 50`
  and confirm `weather-serving-sa` has `READER` access on `weather_data_marts`.

---

## Manual run in GitHub Actions

`.github/workflows/weather_pipeline.yml` no longer has a `schedule` trigger; it
needs no Docker and remains for manual or emergency runs. Add the repository
secrets `GCP_SA_KEY` (service-account JSON), `GCP_PROJECT_ID` and
`OPENWEATHER_API_KEY`, then trigger it from the Actions tab with **Run workflow**.
The dataset name (`weather_data`) is fixed in the workflow file.

---

## Next Steps

After successful setup:

1. ✅ Review DAG in Airflow UI
2. ✅ Enable the DAG (toggle switch)
3. ✅ Trigger manual run to test
4. ✅ Check BigQuery tables are created
5. ✅ Run dbt transformations
6. ✅ Open the live dashboard: [weather-spider.vercel.app](https://weather-spider.vercel.app)

See [README.md](../README.md) for usage instructions.

---

## Useful Commands

```bash
# Stop all services
docker-compose down

# Stop and remove volumes (clean slate)
docker-compose down -v

# View logs
docker-compose logs -f [service-name]

# Restart specific service
docker-compose restart airflow-scheduler

# Execute command in container
docker-compose exec airflow-webserver bash

# Check Airflow version
docker-compose exec airflow-webserver airflow version
```

---

## Security Checklist

- [ ] Service account key secured (not in git)
- [ ] .env file in .gitignore
- [ ] Minimum IAM permissions granted
- [ ] API keys kept secret
- [ ] Docker containers regularly updated
- [ ] Logs don't expose sensitive data

---

**Need help?** Check [Troubleshooting](#troubleshooting) or review error logs.
