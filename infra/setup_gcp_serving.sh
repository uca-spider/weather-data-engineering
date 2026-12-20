#!/usr/bin/env bash
# Provision the serving layer API: a public, read-only Go service on Cloud Run
# that reads the dbt marts in BigQuery through Application Default Credentials.
#
# Prerequisites:
#   - gcloud CLI installed and authenticated (gcloud auth login)
#   - a principal allowed to manage Cloud Run, Artifact Registry, Cloud Build,
#     BigQuery IAM and project IAM in the target project
#
# Usage:
#   bash infra/setup_gcp_serving.sh
#
# Optional overrides (environment variables):
#   GCP_PROJECT_ID (default: gcloud config core/project)
#   GCP_REGION (default: asia-southeast2)
#   GCP_MARTS_DATASET (default: weather_data_marts)
#   SERVICE_NAME (default: weather-api)
#   SERVICE_ACCOUNT_NAME (default: weather-serving-sa)
#   REPOSITORY (default: weather-pipeline)
#   ALLOWED_ORIGINS (default: http://localhost:3000,https://*.vercel.app)
#   ALLOWED_CITIES (default: Jakarta,Surabaya,Bandung,Medan,Makassar)
#   CACHE_TTL_SECONDS (default: 300)
#   RATE_LIMIT_RPM (default: 60, per client IP per instance; 0 disables)
#   RATE_LIMIT_BURST (default: 20)
#
# Re-running the script rebuilds the image and updates the Cloud Run service in place.

set -euo pipefail

PROJECT_ID="${GCP_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null || true)}"
if [[ -z "${PROJECT_ID}" || "${PROJECT_ID}" == "(unset)" ]]; then
  echo "GCP_PROJECT_ID is not set and gcloud has no default project." >&2
  exit 1
fi

REGION="${GCP_REGION:-asia-southeast2}"
MARTS_DATASET="${GCP_MARTS_DATASET:-weather_data_marts}"
SERVICE_NAME="${SERVICE_NAME:-weather-api}"
SA_NAME="${SERVICE_ACCOUNT_NAME:-weather-serving-sa}"
REPOSITORY="${REPOSITORY:-weather-pipeline}"
ALLOWED_ORIGINS="${ALLOWED_ORIGINS:-http://localhost:3000,https://*.vercel.app}"
ALLOWED_CITIES="${ALLOWED_CITIES:-Jakarta,Surabaya,Bandung,Medan,Makassar}"
CACHE_TTL_SECONDS="${CACHE_TTL_SECONDS:-300}"
RATE_LIMIT_RPM="${RATE_LIMIT_RPM:-60}"
RATE_LIMIT_BURST="${RATE_LIMIT_BURST:-20}"

SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPOSITORY}/weather-api:latest"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${REPO_ROOT}"

echo "Project: ${PROJECT_ID} | Region: ${REGION} | Service: ${SERVICE_NAME}"

echo "==> Enabling required APIs"
gcloud services enable \
  run.googleapis.com \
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
    --description "Weather pipeline images"
fi

echo "==> Building and pushing API image: ${IMAGE}"
gcloud builds submit \
  --project "${PROJECT_ID}" \
  --config infra/cloudbuild.api.yaml \
  --substitutions "_IMAGE=${IMAGE}" \
  api

echo "==> Ensuring service account ${SA_EMAIL}"
if ! gcloud iam service-accounts describe "${SA_EMAIL}" --project "${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud iam service-accounts create "${SA_NAME}" --project "${PROJECT_ID}" \
    --display-name "Weather serving API"
fi

echo "==> Granting least-privilege BigQuery roles"
# jobUser is needed to run queries; dataViewer is scoped to the marts dataset only.
# `bq add-iam-policy-binding -d` is allowlist-only, so dataset access is patched via
# the BigQuery REST API (preserving existing access entries).
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member "serviceAccount:${SA_EMAIL}" --role "roles/bigquery.jobUser" --condition=None >/dev/null

ACCESS_TOKEN="$(gcloud auth print-access-token)"
DATASET_URL="https://bigquery.googleapis.com/bigquery/v2/projects/${PROJECT_ID}/datasets/${MARTS_DATASET}"
PATCH_BODY="$(curl -fsS -H "Authorization: Bearer ${ACCESS_TOKEN}" "${DATASET_URL}" | node -e '
let raw = "";
process.stdin.on("data", (d) => (raw += d)).on("end", () => {
  const ds = JSON.parse(raw);
  const email = process.argv[1];
  const access = Array.isArray(ds.access) ? ds.access : [];
  if (!access.some((a) => a.userByEmail === email && a.role === "READER")) {
    access.push({ role: "READER", userByEmail: email });
  }
  process.stdout.write(JSON.stringify({ access }));
});
' "${SA_EMAIL}")"
curl -fsS -X PATCH \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "${PATCH_BODY}" "${DATASET_URL}" >/dev/null

echo "==> Deploying Cloud Run service '${SERVICE_NAME}' (1 vCPU, 256Mi, scale-to-zero)"
gcloud run deploy "${SERVICE_NAME}" \
  --project "${PROJECT_ID}" --region "${REGION}" \
  --image "${IMAGE}" \
  --service-account "${SA_EMAIL}" \
  --allow-unauthenticated \
  --port 8080 \
  --cpu 1 --memory 256Mi \
  --concurrency 80 --timeout 30 \
  --min-instances 0 --max-instances 2 \
  --set-env-vars "^@^GCP_PROJECT_ID=${PROJECT_ID}@GCP_REGION=${REGION}@GCP_MARTS_DATASET=${MARTS_DATASET}@ALLOWED_ORIGINS=${ALLOWED_ORIGINS}@ALLOWED_CITIES=${ALLOWED_CITIES}@CACHE_TTL_SECONDS=${CACHE_TTL_SECONDS}@RATE_LIMIT_RPM=${RATE_LIMIT_RPM}@RATE_LIMIT_BURST=${RATE_LIMIT_BURST}" >/dev/null

URL="$(gcloud run services describe "${SERVICE_NAME}" \
  --project "${PROJECT_ID}" --region "${REGION}" \
  --format 'value(status.url)')"

echo
echo "API URL: ${URL}"
echo "Smoke testing ${URL}/health and ${URL}/api/v1/overview ..."
curl -fsS "${URL}/health" && echo
curl -fsS "${URL}/api/v1/overview" | head -c 400 && echo
echo
echo "Done. Set this in the Next.js frontend (Vercel) as API_URL and NEXT_PUBLIC_API_URL:"
echo "  ${URL}"
echo
echo "To allow a custom frontend domain, update ALLOWED_ORIGINS and re-run this script."
