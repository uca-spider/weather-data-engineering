#!/usr/bin/env bash
# Provision a guaranteed 6-hour schedule for the weather pipeline:
# Cloud Scheduler -> Cloud Run Job (src/pipeline_runner.py -> BigQuery -> dbt -> audit).
#
# Prerequisites:
#   - gcloud CLI installed and authenticated (gcloud auth login)
#   - a principal allowed to manage Cloud Run, Cloud Scheduler, Secret Manager,
#     Artifact Registry, Cloud Build and IAM in the target project
#
# Usage:
#   OPENWEATHER_API_KEY=xxxx bash infra/setup_gcp_scheduler.sh
#   # later runs may omit OPENWEATHER_API_KEY to reuse the stored secret version
#
# Optional overrides (environment variables):
#   GCP_PROJECT_ID (default: gcloud config core/project)
#   GCP_REGION (default: asia-southeast2)
#   GCP_DATASET_ID (default: weather_data)
#   SCHEDULE (default: "19 */6 * * *")   TIME_ZONE (default: UTC)
#   JOB_NAME, SCHEDULER_NAME, SERVICE_ACCOUNT_NAME, SCHEDULER_SERVICE_ACCOUNT_NAME,
#   SECRET_NAME, REPOSITORY
#
# Re-running the script rebuilds the image and updates the job and scheduler in place.

set -euo pipefail

PROJECT_ID="${GCP_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}"
if [[ -z "${PROJECT_ID}" || "${PROJECT_ID}" == "(unset)" ]]; then
  echo "GCP_PROJECT_ID is not set and gcloud has no default project." >&2
  exit 1
fi

REGION="${GCP_REGION:-asia-southeast2}"
DATASET_ID="${GCP_DATASET_ID:-weather_data}"
SCHEDULE="${SCHEDULE:-19 */6 * * *}"
TIME_ZONE="${TIME_ZONE:-UTC}"
JOB_NAME="${JOB_NAME:-weather-pipeline}"
SCHEDULER_NAME="${SCHEDULER_NAME:-weather-pipeline-6h}"
SA_NAME="${SERVICE_ACCOUNT_NAME:-weather-pipeline-sa}"
SCHED_SA_NAME="${SCHEDULER_SERVICE_ACCOUNT_NAME:-weather-scheduler-sa}"
SECRET_NAME="${SECRET_NAME:-weather-pipeline-openweather-api-key}"
REPOSITORY="${REPOSITORY:-weather-pipeline}"

SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
SCHED_SA_EMAIL="${SCHED_SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPOSITORY}/pipeline:latest"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${REPO_ROOT}"

echo "Project: ${PROJECT_ID} | Region: ${REGION} | Schedule: ${SCHEDULE} (${TIME_ZONE})"

echo "==> Enabling required APIs"
gcloud services enable \
  run.googleapis.com \
  cloudscheduler.googleapis.com \
  secretmanager.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  cloudresourcemanager.googleapis.com \
  iam.googleapis.com \
  --project "${PROJECT_ID}"

echo "==> Ensuring Artifact Registry repository '${REPOSITORY}'"
if ! gcloud artifacts repositories describe "${REPOSITORY}" \
  --location "${REGION}" --project "${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud artifacts repositories create "${REPOSITORY}" \
    --repository-format docker --location "${REGION}" --project "${PROJECT_ID}" \
    --description "Weather pipeline Cloud Run Job image"
fi

echo "==> Building and pushing pipeline image: ${IMAGE}"
gcloud builds submit \
  --project "${PROJECT_ID}" \
  --config infra/cloudbuild.pipeline.yaml \
  --substitutions "_IMAGE=${IMAGE}" \
  .

echo "==> Ensuring service accounts"
if ! gcloud iam service-accounts describe "${SA_EMAIL}" --project "${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud iam service-accounts create "${SA_NAME}" --project "${PROJECT_ID}" \
    --display-name "Weather pipeline runner"
fi
if ! gcloud iam service-accounts describe "${SCHED_SA_EMAIL}" --project "${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud iam service-accounts create "${SCHED_SA_NAME}" --project "${PROJECT_ID}" \
    --display-name "Weather pipeline scheduler invoker"
fi

echo "==> Granting BigQuery roles to ${SA_EMAIL}"
for role in roles/bigquery.dataEditor roles/bigquery.jobUser; do
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member "serviceAccount:${SA_EMAIL}" --role "${role}" --condition=None >/dev/null
done

echo "==> Ensuring Secret Manager secret '${SECRET_NAME}'"
if ! gcloud secrets describe "${SECRET_NAME}" --project "${PROJECT_ID}" >/dev/null 2>&1; then
  if [[ -z "${OPENWEATHER_API_KEY:-}" ]]; then
    echo "Secret '${SECRET_NAME}' does not exist yet. Re-run with OPENWEATHER_API_KEY set." >&2
    exit 1
  fi
  printf '%s' "${OPENWEATHER_API_KEY}" | gcloud secrets create "${SECRET_NAME}" \
    --project "${PROJECT_ID}" --replication-policy automatic --data-file=-
elif [[ -n "${OPENWEATHER_API_KEY:-}" ]]; then
  printf '%s' "${OPENWEATHER_API_KEY}" | gcloud secrets versions add "${SECRET_NAME}" \
    --project "${PROJECT_ID}" --data-file=-
fi

# Least privilege: the runner can read this one secret, not every secret in the project.
gcloud secrets add-iam-policy-binding "${SECRET_NAME}" --project "${PROJECT_ID}" \
  --member "serviceAccount:${SA_EMAIL}" \
  --role roles/secretmanager.secretAccessor >/dev/null

echo "==> Deploying Cloud Run Job '${JOB_NAME}' (1 vCPU, 512Mi, timeout 15m, max-retries 1)"
gcloud run jobs deploy "${JOB_NAME}" \
  --project "${PROJECT_ID}" --region "${REGION}" \
  --image "${IMAGE}" \
  --service-account "${SA_EMAIL}" \
  --cpu 1 --memory 512Mi \
  --tasks 1 --parallelism 1 \
  --max-retries 1 --task-timeout 15m \
  --set-env-vars "GCP_PROJECT_ID=${PROJECT_ID},GCP_DATASET_ID=${DATASET_ID},GCP_REGION=${REGION},DBT_TARGET=cloud" \
  --set-secrets "OPENWEATHER_API_KEY=${SECRET_NAME}:latest" >/dev/null

gcloud run jobs add-iam-policy-binding "${JOB_NAME}" \
  --project "${PROJECT_ID}" --region "${REGION}" \
  --member "serviceAccount:${SCHED_SA_EMAIL}" \
  --role roles/run.invoker >/dev/null

echo "==> Ensuring Cloud Scheduler job '${SCHEDULER_NAME}'"
# Cloud Run jobs are triggered through the Cloud Run Admin API with an OAuth token.
# Scheduler retries are disabled on purpose: the loader is not idempotent yet, so a
# second execution after a partial failure could append duplicate raw rows. The job
# itself retries a failed task once (--max-retries 1).
SCHEDULER_ARGS=(
  --project "${PROJECT_ID}"
  --location "${REGION}"
  --schedule "${SCHEDULE}"
  --time-zone "${TIME_ZONE}"
  --uri "https://run.googleapis.com/v2/projects/${PROJECT_ID}/locations/${REGION}/jobs/${JOB_NAME}:run"
  --http-method POST
  --message-body "{}"
  --oauth-service-account-email "${SCHED_SA_EMAIL}"
  --attempt-deadline 30s
  --max-retry-attempts 0
)
# `create` takes --headers, `update` takes --update-headers (it has no --headers).
if gcloud scheduler jobs describe "${SCHEDULER_NAME}" \
  --location "${REGION}" --project "${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud scheduler jobs update http "${SCHEDULER_NAME}" "${SCHEDULER_ARGS[@]}" \
    --update-headers "Content-Type=application/json"
else
  gcloud scheduler jobs create http "${SCHEDULER_NAME}" "${SCHEDULER_ARGS[@]}" \
    --headers "Content-Type=application/json"
fi

echo
echo "Done. Verify the setup with:"
echo "  gcloud run jobs execute ${JOB_NAME} --region ${REGION} --project ${PROJECT_ID} --wait"
echo "  gcloud scheduler jobs run ${SCHEDULER_NAME} --location ${REGION} --project ${PROJECT_ID}"
echo "  gcloud run jobs executions list --job ${JOB_NAME} --region ${REGION} --project ${PROJECT_ID} --limit 5"
