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
          eyebrow="Data Quality"
          title="Quality observability"
          description="Automated checks run at the end of every pipeline execution."
        />
        <ErrorPanel message={err instanceof Error ? err.message : undefined} />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Data Quality"
        title="Quality observability"
        description="Every pipeline run logs four checks — freshness, city completeness, tropical climate range and schedule gap — to the audit table."
      />
      <QualityClient overview={overview} runs={history.runs} logs={logs.logs} />
    </div>
  );
}
