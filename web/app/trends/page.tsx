import { TrendsClient } from "@/components/trends-client";
import { ErrorPanel, PageIntro } from "@/components/ui";
import { getTrends } from "@/lib/api";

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
          eyebrow="Trends"
          title="Historical weather trends"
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
    <div className="space-y-6">
      <PageIntro
        eyebrow="Trends"
        title="Historical weather trends"
        description={
          first && last
            ? `Daily aggregates per city from ${first} to ${last}, computed by dbt from raw observations.`
            : "Daily aggregates per city from the dbt mart agg_daily_weather."
        }
      />
      <TrendsClient rows={trends.rows} />
    </div>
  );
}
