"use client";

import { useEffect, useState } from "react";

import { formatCountdown, nextRuns } from "@/components/next-run";
import { formatWib } from "@/lib/format";

export function ScheduleCard({
  cron,
  timezone,
  lastAudit,
  lastObservation,
}: {
  cron: string;
  timezone: string;
  lastAudit: string | null;
  lastObservation: string | null;
}) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const runs = now ? nextRuns(now, 4) : [];

  return (
    <div className="card card-pad flex h-full flex-col gap-4">
      <div>
        <h2 className="text-base font-semibold">Schedule</h2>
        <p className="text-xs text-muted-foreground">Cloud Scheduler → Cloud Run Job</p>
      </div>

      <div className="rounded-md border bg-muted/40 p-3">
        <p className="label-caps">Cron</p>
        <p className="mt-1 font-mono text-sm font-semibold">{cron}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {timezone} · every 6 hours · times shown in WIB
        </p>
      </div>

      <div>
        <p className="label-caps mb-2">Upcoming runs</p>
        <ul className="space-y-1">
          {runs.length === 0 ? (
            <li className="text-xs text-muted-foreground">Calculating…</li>
          ) : (
            runs.map((run, i) => (
              <li
                key={run.toISOString()}
                className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs tabular-nums ${
                  i === 0 ? "bg-primary/10 text-primary" : "text-muted-foreground"
                }`}
              >
                <span>{formatWib(run.toISOString())}</span>
                <span>
                  {i === 0 && now ? `in ${formatCountdown(run.getTime() - now.getTime())}` : ""}
                </span>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="mt-auto space-y-2 border-t pt-3 text-xs text-muted-foreground">
        <div className="flex items-center justify-between gap-2">
          <span>Last audit</span>
          <span className="font-medium tabular-nums text-foreground">{formatWib(lastAudit)}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Last observation</span>
          <span className="font-medium tabular-nums text-foreground">
            {formatWib(lastObservation)}
          </span>
        </div>
      </div>
    </div>
  );
}
