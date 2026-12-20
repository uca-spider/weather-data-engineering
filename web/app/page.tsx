import { Activity, ArrowUpRight, Database, Server } from "lucide-react";
import Link from "next/link";

import { CitiesTable } from "@/components/cities-table";
import { CityExplorer } from "@/components/city-explorer";
import { KpiCards } from "@/components/kpi-cards";
import { ErrorPanel, PageIntro, StatusPill } from "@/components/ui";
import { getCities, getOverview } from "@/lib/api";
import { formatUtc } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  let overview;
  let cities;
  try {
    [overview, cities] = await Promise.all([getOverview(), getCities()]);
  } catch (err) {
    return (
      <>
        <PageIntro
          eyebrow="Overview"
          title="Weather intelligence for Indonesia"
          description="Live observations from five major Indonesian cities, served from the dbt marts."
        />
        <ErrorPanel message={err instanceof Error ? err.message : undefined} />
      </>
    );
  }

  const status =
    overview.quality_status === "HEALTHY"
      ? "PASS"
      : overview.quality_status === "CRITICAL FAIL"
        ? "FAIL"
        : "WARN";

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Overview"
        title="Weather intelligence for Indonesia"
        description="Current conditions across five major cities, refreshed by a scheduled pipeline every six hours."
      >
        <div className="hidden items-center gap-2 sm:flex">
          <StatusPill status={status} />
          <span className="text-xs text-muted-foreground">
            audit {formatUtc(overview.last_audit)}
          </span>
        </div>
      </PageIntro>

      <KpiCards overview={overview} />

      <CityExplorer cities={cities.cities} />

      <CitiesTable cities={cities.cities} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/trends"
          className="card card-pad group flex items-start justify-between gap-3 transition-colors hover:border-primary/40"
        >
          <div>
            <span className="rounded-lg bg-muted p-1.5 text-primary">
              <Activity className="h-4 w-4" />
            </span>
            <h3 className="mt-3 font-display text-sm font-semibold">Explore trends</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Daily temperature, humidity, wind and weather distribution per city.
            </p>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
        </Link>
        <Link
          href="/quality"
          className="card card-pad group flex items-start justify-between gap-3 transition-colors hover:border-primary/40"
        >
          <div>
            <span className="rounded-lg bg-muted p-1.5 text-primary">
              <Database className="h-4 w-4" />
            </span>
            <h3 className="mt-3 font-display text-sm font-semibold">Inspect data quality</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Four automated checks, quality score history and the raw audit log.
            </p>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
        </Link>
        <Link
          href="/pipeline"
          className="card card-pad group flex items-start justify-between gap-3 transition-colors hover:border-primary/40"
        >
          <div>
            <span className="rounded-lg bg-muted p-1.5 text-primary">
              <Server className="h-4 w-4" />
            </span>
            <h3 className="mt-3 font-display text-sm font-semibold">See the pipeline</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Schedule, architecture and the stack behind this dashboard.
            </p>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
        </Link>
      </div>
    </div>
  );
}
