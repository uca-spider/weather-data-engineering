"use client";

import {
  CalendarClock,
  CheckCircle2,
  Clock,
  MapPin,
  Thermometer,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { StatusPill } from "@/components/ui";
import { formatWib, humanizeCheckName } from "@/lib/format";
import type { Overview, QualityCheck, QualityRun } from "@/lib/types";
import { statusStyle } from "@/lib/weather";

const CHECK_ICONS: Record<string, typeof Clock> = {
  freshness_sla: Clock,
  city_completeness_rate: MapPin,
  tropical_climate_range: Thermometer,
  schedule_gap: CalendarClock,
};

const tooltipStyle = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 12,
  color: "hsl(var(--foreground))",
  fontSize: 12,
  boxShadow: "0 12px 32px -16px rgba(15, 23, 42, 0.4)",
};

function ringColor(status: string): string {
  if (status === "HEALTHY") return "hsl(var(--success))";
  if (status === "CRITICAL FAIL") return "hsl(var(--danger))";
  return "hsl(var(--warning))";
}

function metricText(check: QualityCheck): string {
  if (check.check_name === "city_completeness_rate") return `${check.metric_value.toFixed(0)}%`;
  if (check.check_name === "tropical_climate_range")
    return `${check.metric_value.toFixed(0)} anomalies`;
  return `${check.metric_value.toFixed(2)} h`;
}

function shortTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  });
}

export function QualityClient({
  overview,
  runs,
  logs,
}: {
  overview: Overview;
  runs: QualityRun[];
  logs: QualityCheck[];
}) {
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PASS" | "WARN" | "FAIL">("ALL");

  const filteredLogs = useMemo(
    () =>
      (statusFilter === "ALL" ? logs : logs.filter((l) => l.status === statusFilter)).slice(
        0,
        100,
      ),
    [logs, statusFilter],
  );

  const counts = useMemo(() => {
    return overview.checks.reduce(
      (acc, c) => {
        if (c.status === "PASS") acc.pass += 1;
        else if (c.status === "WARN") acc.warn += 1;
        else if (c.status === "FAIL") acc.fail += 1;
        return acc;
      },
      { pass: 0, warn: 0, fail: 0 },
    );
  }, [overview.checks]);

  const history = useMemo(
    () =>
      runs.map((r) => ({
        time: shortTime(r.check_timestamp),
        score: r.score,
        warn: r.warn_count,
        fail: r.fail_count,
      })),
    [runs],
  );

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(100, Math.max(0, overview.quality_score)) / 100);
  const color = ringColor(overview.quality_status);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card card-pad flex flex-col items-center justify-center gap-3 text-center">
          <div className="relative">
            <svg viewBox="0 0 120 120" className="h-36 w-36">
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="hsl(var(--border))"
                strokeWidth="10"
              />
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={color}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                transform="rotate(-90 60 60)"
              />
              <text
                x="60"
                y="58"
                textAnchor="middle"
                style={{ fontSize: 24, fontWeight: 700, fill: "hsl(var(--foreground))" }}
              >
                {overview.quality_score.toFixed(1)}
              </text>
              <text
                x="60"
                y="74"
                textAnchor="middle"
                style={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
              >
                out of 100
              </text>
            </svg>
          </div>
          <div>
            <p className="label-caps">Overall quality score</p>
            <div className="mt-1.5">
              <StatusPill
                status={
                  overview.quality_status === "HEALTHY"
                    ? "PASS"
                    : overview.quality_status === "CRITICAL FAIL"
                      ? "FAIL"
                      : "WARN"
                }
              />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Latest audit {formatWib(overview.last_audit)}
            </p>
          </div>
        </div>

        <div className="card card-pad lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold">Latest audit run</h2>
              <p className="text-xs text-muted-foreground">
                Four automated checks written to `data_quality_audit_log`
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="pill bg-success/10 text-success">
                <CheckCircle2 className="h-3.5 w-3.5" /> {counts.pass} pass
              </span>
              <span className="pill bg-warning/10 text-warning">{counts.warn} warn</span>
              <span className="pill bg-danger/10 text-danger">
                <XCircle className="h-3.5 w-3.5" /> {counts.fail} fail
              </span>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {overview.checks.map((check) => {
              const Icon = CHECK_ICONS[check.check_name] ?? Clock;
              const style = statusStyle(check.status);
              return (
                <div key={check.check_name} className="rounded-xl border bg-muted/20 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-muted p-1.5 text-primary">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{humanizeCheckName(check.check_name)}</p>
                        <p className="text-[11px] text-muted-foreground">{check.check_category}</p>
                      </div>
                    </div>
                    <StatusPill status={check.status} />
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className={`font-display text-lg font-bold ${style.text}`}>
                      {metricText(check)}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      threshold {check.threshold}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground" title={check.message}>
                    {check.message}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold">Quality score history</h2>
            <p className="text-xs text-muted-foreground">
              Average of the checks in each audit run (PASS 100 · WARN 50 · FAIL 0) · times in WIB
            </p>
          </div>
          <span className="pill bg-muted text-muted-foreground">{runs.length} runs</span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={history} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="time"
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              axisLine={{ stroke: "hsl(var(--border))" }}
              tickLine={false}
              minTickGap={30}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 50, 100]}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <ReferenceLine y={100} stroke="hsl(var(--success))" strokeDasharray="4 4" strokeOpacity={0.6} />
            <Area
              type="monotone"
              dataKey="score"
              name="Score"
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              fill="url(#scoreGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold">Audit log</h2>
            <p className="text-xs text-muted-foreground">
              Showing {filteredLogs.length} of {logs.length} recent entries
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border p-1">
            {(["ALL", "PASS", "WARN", "FAIL"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  statusFilter === status
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
        <div className="table-wrap rounded-none border-0">
          <table className="data-table">
            <thead>
              <tr>
                <th>Timestamp (WIB)</th>
                <th>Check</th>
                <th>Status</th>
                <th>Metric</th>
                <th>Message</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((log, i) => (
                <tr key={`${log.check_timestamp}-${log.check_name}-${i}`}>
                  <td className="whitespace-nowrap text-xs text-muted-foreground">
                    {formatWib(log.check_timestamp)}
                  </td>
                  <td className="whitespace-nowrap font-medium">
                    {humanizeCheckName(log.check_name)}
                  </td>
                  <td>
                    <StatusPill status={log.status} />
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">{metricText(log)}</td>
                  <td className="max-w-[420px]">
                    <span className="block truncate text-muted-foreground" title={log.message}>
                      {log.message}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
