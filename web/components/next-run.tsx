"use client";

import { Clock } from "lucide-react";
import { useEffect, useState } from "react";

import { formatWib, formatWibTime } from "@/lib/format";

// Next occurrences of the "19 */6 * * *" UTC schedule.
export function nextRuns(from: Date, count = 1): Date[] {
  const runs: Date[] = [];
  const candidate = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(), 0, 19, 0),
  );
  while (runs.length < count) {
    if (candidate.getTime() > from.getTime()) runs.push(new Date(candidate));
    candidate.setUTCHours(candidate.getUTCHours() + 6);
  }
  return runs;
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "now";
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function NextRun() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  if (!now) {
    return (
      <span className="hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium text-muted-foreground md:inline-flex">
        <Clock className="h-3.5 w-3.5" />
        Next run —
      </span>
    );
  }

  const next = nextRuns(now, 1)[0];
  const wibLabel = formatWibTime(next.toISOString());

  return (
    <span
      className="hidden items-center gap-1.5 rounded-full border bg-muted/50 px-3 py-1.5 text-xs font-medium text-muted-foreground md:inline-flex"
      title={`Next scheduled run at ${formatWib(next.toISOString())}`}
    >
      <Clock className="h-3.5 w-3.5 text-primary" />
      Next run in <span className="font-semibold text-foreground">{formatCountdown(next.getTime() - now.getTime())}</span>
      <span className="text-muted-foreground/70">· {wibLabel}</span>
    </span>
  );
}
