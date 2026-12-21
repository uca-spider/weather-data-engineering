import { Github } from "lucide-react";

import { ScheduleCard } from "@/components/schedule-card";
import { ErrorPanel, PageIntro } from "@/components/ui";
import { getOverview } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata = { title: "Pipeline" };

const REPO_URL = "https://github.com/uca-spider/weather-data-engineering";

const STEPS = [
  {
    title: "OpenWeatherMap",
    subtitle: "Ingestion source",
    body: "Current weather for Jakarta, Surabaya, Bandung, Medan and Makassar. API key stored in Secret Manager.",
  },
  {
    title: "Cloud Scheduler",
    subtitle: "19 */6 * * * UTC",
    body: "Triggers the Cloud Run Job every six hours with an OAuth token bound to a dedicated invoker service account.",
  },
  {
    title: "Cloud Run Job",
    subtitle: "weather-pipeline",
    body: "Python container runs ingestion, loads raw + staging tables in BigQuery, executes dbt and writes the quality audit.",
  },
  {
    title: "dbt on BigQuery",
    subtitle: "24 models & tests",
    body: "Staging → intermediate → marts: fact_weather_observations, agg_daily_weather, dim_cities and data_quality_audit_log.",
  },
  {
    title: "Go API",
    subtitle: "Cloud Run service",
    body: "Read-only JSON API over the marts with a 5-minute in-memory cache and least-privilege BigQuery access.",
  },
  {
    title: "Next.js dashboard",
    subtitle: "Vercel",
    body: "This app. Server components fetch the API, client components render charts, maps and filters.",
  },
];

const QUALITY_CHECKS = [
  {
    name: "Freshness SLA",
    body: "Latest observation must be under 7 hours old.",
  },
  {
    name: "City completeness",
    body: "All five monitored cities must have a current observation (100%).",
  },
  {
    name: "Tropical climate range",
    body: "Flags observations outside plausible Indonesian temperatures.",
  },
  {
    name: "Schedule gap",
    body: "Detects gaps over 7 hours between pipeline runs in the last 24 hours.",
  },
];

export default async function PipelinePage() {
  let overview;
  try {
    overview = await getOverview();
  } catch (err) {
    return (
      <>
        <PageIntro
          title="Pipeline"
          description="End-to-end architecture from ingestion to this dashboard."
        />
        <ErrorPanel message={err instanceof Error ? err.message : undefined} />
      </>
    );
  }

  return (
    <div className="space-y-5">
      <PageIntro
        title="Pipeline"
        description="Scheduled ingestion in GCP, transformed in BigQuery with dbt, served by a Go API and rendered with Next.js."
      >
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn">
          <Github className="h-4 w-4" />
          View source
        </a>
      </PageIntro>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="card card-pad h-full">
            <div className="mb-4">
              <h2 className="text-base font-semibold">Architecture</h2>
              <p className="font-mono text-[11px] text-muted-foreground">
                OpenWeatherMap → Cloud Scheduler → Cloud Run Job → BigQuery → dbt → Go API → Next.js
              </p>
            </div>
            <ol className="grid gap-2.5 sm:grid-cols-2">
              {STEPS.map((step, i) => (
                <li key={step.title} className="rounded-md border bg-muted/30 p-3">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="text-sm font-semibold">{step.title}</h3>
                  </div>
                  <p className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-primary">
                    {step.subtitle}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <ScheduleCard
          cron={overview.schedule.cron}
          timezone={overview.schedule.timezone}
          lastAudit={overview.last_audit}
          lastObservation={overview.last_observation}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card card-pad">
          <div className="mb-3">
            <h2 className="text-base font-semibold">Quality checks</h2>
            <p className="text-xs text-muted-foreground">
              Run after every dbt build; results stored in data_quality_audit_log
            </p>
          </div>
          <ul className="space-y-2">
            {QUALITY_CHECKS.map((check) => (
              <li key={check.name} className="rounded-md border bg-muted/30 p-3">
                <p className="text-sm font-semibold">{check.name}</p>
                <p className="text-xs text-muted-foreground">{check.body}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="card card-pad">
          <div className="mb-3">
            <h2 className="text-base font-semibold">Stack</h2>
            <p className="text-xs text-muted-foreground">Tools used at each layer</p>
          </div>
          <dl className="space-y-3 text-sm">
            {[
              ["Ingestion", "Python 3 · OpenWeatherMap API · BigQuery client"],
              ["Transformation", "dbt-bigquery · 24 models & data tests"],
              ["Orchestration", "Cloud Scheduler · Cloud Run Job · Cloud Build"],
              ["Serving API", "Go 1.26 · net/http · BigQuery · Cloud Run"],
              ["Frontend", "Next.js 15 · TypeScript · Tailwind CSS · Recharts · Leaflet"],
              ["Quality", "4 automated checks + audit log + score history"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex flex-col gap-0.5 border-b pb-3 last:border-b-0 last:pb-0"
              >
                <dt className="label-caps">{label}</dt>
                <dd className="text-xs text-muted-foreground sm:text-sm">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
