import { CitiesTable } from "@/components/cities-table";
import { CityExplorer } from "@/components/city-explorer";
import { KpiCards } from "@/components/kpi-cards";
import { ErrorPanel, PageIntro, StatusPill } from "@/components/ui";
import { getCities, getOverview } from "@/lib/api";
import { formatWib } from "@/lib/format";
import { qualityStatus } from "@/lib/weather";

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
          title="Current conditions"
          description="Latest observations across five Indonesian cities, served from the dbt marts."
        />
        <ErrorPanel message={err instanceof Error ? err.message : undefined} />
      </>
    );
  }

  return (
    <div className="space-y-5">
      <PageIntro
        title="Current conditions"
        description="Latest observations across five Indonesian cities. Refreshed every six hours by a scheduled pipeline."
      >
        <div className="hidden items-center gap-2 sm:flex">
          <StatusPill status={qualityStatus(overview.quality_status)} />
          <span className="text-xs text-muted-foreground">
            audit {formatWib(overview.last_audit)}
          </span>
        </div>
      </PageIntro>

      <KpiCards overview={overview} />

      <CityExplorer cities={cities.cities} />

      <CitiesTable cities={cities.cities} />
    </div>
  );
}
