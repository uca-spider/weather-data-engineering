"use client";

import { CalendarClock, Clock, RefreshCw, Timer } from "lucide-react";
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
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold">Schedule</h2>
          <p className="text-xs text-muted-foreground">Cloud Scheduler → Cloud Run Job</p>
        </div>
        <span className="rounded-lg bg-muted p-1.5 text-primary">
          <CalendarClock className="h-4 w-4" />
        </span>
      </div>

      <div className="rounded-xl border bg-muted/30 p-3">
        <p className="label-caps">Cron</p>
        <p className="mt-1 font-mono text-sm font-semibold">{cron}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {timezone} · every 6 hours · times shown in WIB
        </p>
      </div>

      <div>
        <p className="label-caps mb-2">Upcoming runs</p>
        <ul className="space-y-1.5">
          {runs.length === 0 ? (
            <li className="text-xs text-muted-foreground">Calculating…</li>
          ) : (
            runs.map((run, i) => (
              <li
                key={run.toISOString()}
                className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs ${
                  i === 0 ? "bg-accent text-accent-foreground" : "text-muted-foreground"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  {formatWib(run.toISOString())}
                </span>
                <span className="tabular-nums">
                  {i === 0 && now ? `in ${formatCountdown(run.getTime() - now.getTime())}` : ""}
                </span>
              </li>
            ))
          )}
        </ul>
      </div>

      <div className="mt-auto space-y-2 border-t pt-3 text-xs text-muted-foreground">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Timer className="h-3.5 w-3.5" /> Last audit
          </span>
          <span className="font-medium text-foreground">{formatWib(lastAudit)}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Last observation
          </span>
          <span className="font-medium text-foreground">{formatWib(lastObservation)}</span>
        </div>
      </div>
    </div>
  );
}
