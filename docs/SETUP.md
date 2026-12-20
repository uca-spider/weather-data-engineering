# 🚀 Setup Guide

Complete step-by-step instructions to set up the Weather Data Engineering Pipeline.

## Table of Contents
- [Prerequisites](#prerequisites)
- [GCP Setup](#gcp-setup)
- [API Keys](#api-keys)
- [Local Environment](#local-environment)
- [Docker Setup](#docker-setup)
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

### Accounts Needed
- Google Cloud Platform (Free tier)
- OpenWeatherMap (Free API key)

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
6. ✅ Launch Streamlit dashboard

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
