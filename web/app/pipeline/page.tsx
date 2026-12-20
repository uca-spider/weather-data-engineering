import {
  ArrowRight,
  Cloud,
  CloudCog,
  Database,
  FileCheck2,
  Github,
  Globe,
  Layers,
  Server,
  Timer,
} from "lucide-react";

import { ScheduleCard } from "@/components/schedule-card";
import { ErrorPanel, PageIntro } from "@/components/ui";
import { getOverview } from "@/lib/api";
import { formatUtc } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = { title: "Pipeline" };

const REPO_URL = "https://github.com/uca-spider/weather-data-engineering";

const STEPS = [
  {
    icon: Cloud,
    title: "OpenWeatherMap",
    subtitle: "Ingestion source",
    body: "Current weather for Jakarta, Surabaya, Bandung, Medan and Makassar. API key stored in Secret Manager.",
  },
  {
    icon: Timer,
    title: "Cloud Scheduler",
    subtitle: "19 */6 * * * UTC",
    body: "Triggers the Cloud Run Job every six hours with an OAuth token bound to a dedicated invoker service account.",
  },
  {
    icon: CloudCog,
    title: "Cloud Run Job",
    subtitle: "weather-pipeline",
    body: "Python container runs ingestion, loads raw + staging tables in BigQuery, executes dbt and writes the quality audit.",
  },
  {
    icon: Layers,
    title: "dbt on BigQuery",
    subtitle: "24 models & tests",
    body: "Staging → intermediate → marts: fact_weather_observations, agg_daily_weather, dim_cities and data_quality_audit_log.",
  },
  {
    icon: Server,
    title: "Go API",
    subtitle: "Cloud Run service",
    body: "Read-only JSON API over the marts with a 5-minute in-memory cache and least-privilege BigQuery access.",
  },
  {
    icon: Globe,
    title: "Next.js dashboard",
    subtitle: "Vercel",
    body: "This app. Server components fetch the API, client components render charts, maps and filters.",
  },
];

const QUALITY_CHECKS = [
  {
    icon: FileCheck2,
    name: "Freshness SLA",
    body: "Latest observation must be under 7 hours old.",
  },
  {
    icon: Database,
    name: "City completeness",
    body: "All five monitored cities must have a current observation (100%).",
  },
  {
    icon: Layers,
    name: "Tropical climate range",
    body: "Flags observations outside plausible Indonesian temperatures.",
  },
  {
    icon: Timer,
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
          eyebrow="Pipeline"
          title="How the data flows"
          description="End-to-end architecture from ingestion to this dashboard."
        />
        <ErrorPanel message={err instanceof Error ? err.message : undefined} />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Pipeline"
        title="How the data flows"
        description="A small end-to-end data platform: scheduled ingestion in GCP, transformed in BigQuery with dbt, served by a Go API and rendered with Next.js."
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
              <h2 className="font-display text-base font-semibold">Architecture</h2>
              <p className="text-xs text-muted-foreground">
                OpenWeatherMap → Cloud Scheduler → Cloud Run Job → BigQuery → dbt → Go API → Next.js
              </p>
            </div>
            <ol className="grid gap-3 sm:grid-cols-2">
              {STEPS.map((step, i) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.title}
                    className="relative flex gap-3 rounded-xl border bg-muted/20 p-3.5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <h3 className="font-display text-sm font-semibold">{step.title}</h3>
                      </div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-primary">
                        {step.subtitle}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{step.body}</p>
                    </div>
                  </li>
                );
              })}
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
            <h2 className="font-display text-base font-semibold">Quality checks</h2>
            <p className="text-xs text-muted-foreground">
              Run after every dbt build; results stored in data_quality_audit_log
            </p>
          </div>
          <ul className="space-y-2.5">
            {QUALITY_CHECKS.map((check) => {
              const Icon = check.icon;
              return (
                <li key={check.name} className="flex items-start gap-3 rounded-xl border bg-muted/20 p-3">
                  <span className="rounded-lg bg-muted p-1.5 text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">{check.name}</p>
                    <p className="text-xs text-muted-foreground">{check.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="card card-pad">
          <div className="mb-3">
            <h2 className="font-display text-base font-semibold">Stack</h2>
            <p className="text-xs text-muted-foreground">
              Everything in this repository, from ingestion to UI
            </p>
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
              <div key={label} className="flex flex-col gap-0.5 border-b pb-3 last:border-b-0 last:pb-0">
                <dt className="label-caps">{label}</dt>
                <dd className="text-xs text-muted-foreground sm:text-sm">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex items-center gap-1.5 rounded-xl border bg-muted/30 px-3 py-2 text-[11px] text-muted-foreground">
            <ArrowRight className="h-3.5 w-3.5 text-primary" />
            Last observation {formatUtc(overview.last_observation)} · last audit{" "}
            {formatUtc(overview.last_audit)}
          </div>
        </div>
      </div>
    </div>
  );
}
