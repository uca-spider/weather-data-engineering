import { TrendsClient } from "@/components/trends-client";
import { ErrorPanel, PageIntro } from "@/components/ui";
import { getTrends } from "@/lib/api";
import { formatShortDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = { title: "Trends" };

export default async function TrendsPage() {
  let trends;
  try {
    trends = await getTrends(365);
  } catch (err) {
    return (
      <>
        <PageIntro
          title="Historical trends"
          description="Daily aggregates per city from the dbt mart agg_daily_weather."
        />
        <ErrorPanel message={err instanceof Error ? err.message : undefined} />
      </>
    );
  }

  const dates = trends.rows.map((r) => r.observation_date).sort();
  const first = dates[0];
  const last = dates[dates.length - 1];

  return (
    <div className="space-y-5">
      <PageIntro
        title="Historical trends"
        description={
          first && last
            ? `Daily aggregates per city from ${formatShortDate(first)} to ${formatShortDate(last)}.`
            : "Daily aggregates per city from the dbt mart agg_daily_weather."
        }
      />
      <TrendsClient rows={trends.rows} />
    </div>
  );
}
