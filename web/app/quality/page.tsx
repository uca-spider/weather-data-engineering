import { QualityClient } from "@/components/quality-client";
import { ErrorPanel, PageIntro } from "@/components/ui";
import { getOverview, getQualityHistory, getQualityLogs } from "@/lib/api";

export const dynamic = "force-dynamic";

export const metadata = { title: "Data Quality" };

export default async function QualityPage() {
  let overview;
  let history;
  let logs;
  try {
    [overview, history, logs] = await Promise.all([
      getOverview(),
      getQualityHistory(60),
      getQualityLogs(200),
    ]);
  } catch (err) {
    return (
      <>
        <PageIntro
          title="Data quality"
          description="Automated checks run at the end of every pipeline execution."
        />
        <ErrorPanel message={err instanceof Error ? err.message : undefined} />
      </>
    );
  }

  return (
    <div className="space-y-5">
      <PageIntro
        title="Data quality"
        description="Four checks run after every pipeline execution: freshness, city completeness, tropical climate range and schedule gap."
      />
      <QualityClient overview={overview} runs={history.runs} logs={logs.logs} />
    </div>
  );
}
