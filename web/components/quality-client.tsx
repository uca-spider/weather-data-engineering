"use client";

import { useTheme } from "next-themes";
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
import { PALETTE, type Palette } from "@/lib/palette";
import type { Overview, QualityCheck, QualityRun } from "@/lib/types";
import { qualityStatus, statusStyle } from "@/lib/weather";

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

function ringColor(status: string, palette: Palette): string {
  if (status === "HEALTHY") return palette.healthy;
  if (status === "CRITICAL FAIL") return palette.failed;
  return palette.delayed;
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
  const { resolvedTheme } = useTheme();
  const palette = PALETTE[resolvedTheme === "dark" ? "dark" : "light"];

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
      })),
    [runs],
  );

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(100, Math.max(0, overview.quality_score)) / 100);
  const color = ringColor(overview.quality_status, palette);

  const tooltipStyle = {
    backgroundColor: palette.panel,
    border: `1px solid ${palette.border}`,
    borderRadius: 6,
    color: palette.text,
    fontSize: 12,
  };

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
                stroke={palette.border}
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
                style={{ fontSize: 24, fontWeight: 700, fill: palette.text }}
              >
                {overview.quality_score.toFixed(1)}
              </text>
              <text
                x="60"
                y="74"
                textAnchor="middle"
                style={{ fontSize: 9, fill: palette.muted }}
              >
                out of 100
              </text>
            </svg>
          </div>
          <div>
            <p className="label-caps">Overall quality score</p>
            <div className="mt-1.5">
              <StatusPill status={qualityStatus(overview.quality_status)} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Latest audit {formatWib(overview.last_audit)}
            </p>
          </div>
        </div>

        <div className="card card-pad lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Latest audit run</h2>
              <p className="text-xs text-muted-foreground">
                Four automated checks written to data_quality_audit_log
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="pill bg-healthy/10 text-healthy">{counts.pass} pass</span>
              <span className="pill bg-delayed/10 text-delayed">{counts.warn} warn</span>
              <span className="pill bg-failed/10 text-failed">{counts.fail} fail</span>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {overview.checks.map((check) => {
              const style = statusStyle(check.status);
              return (
                <div key={check.check_name} className="rounded-md border bg-muted/30 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">
                        {humanizeCheckName(check.check_name)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{check.check_category}</p>
                    </div>
                    <StatusPill status={check.status} />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span
                      className={`whitespace-nowrap text-base font-semibold tabular-nums ${style.text}`}
                    >
                      {metricText(check)}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      threshold {check.threshold}
                    </span>
                  </div>
                  <p
                    className="mt-1 line-clamp-2 text-xs text-muted-foreground"
                    title={check.message}
                  >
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
            <h2 className="text-base font-semibold">Quality score history</h2>
            <p className="text-xs text-muted-foreground">
              Average of the checks in each audit run (PASS 100 · WARN 50 · FAIL 0) · times in WIB
            </p>
          </div>
          <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {runs.length} runs
          </span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={history} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke={palette.border} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="time"
              tick={{ fill: palette.muted, fontSize: 10 }}
              axisLine={{ stroke: palette.border }}
              tickLine={false}
              minTickGap={30}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 50, 100]}
              tick={{ fill: palette.muted, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <ReferenceLine
              y={100}
              stroke={palette.healthy}
              strokeDasharray="4 4"
              strokeOpacity={0.5}
            />
            <Area
              type="monotone"
              dataKey="score"
              name="Score"
              stroke={palette.source2}
              strokeWidth={2}
              fill={palette.source2}
              fillOpacity={0.1}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-base font-semibold">Audit log</h2>
            <p className="text-xs text-muted-foreground">
              Showing {filteredLogs.length} of {logs.length} recent entries
            </p>
          </div>
          <div className="flex items-center gap-0.5 rounded-md border p-0.5">
            {(["ALL", "PASS", "WARN", "FAIL"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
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
                  <td className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                    {formatWib(log.check_timestamp)}
                  </td>
                  <td className="whitespace-nowrap font-medium">
                    {humanizeCheckName(log.check_name)}
                  </td>
                  <td>
                    <StatusPill status={log.status} />
                  </td>
                  <td className="whitespace-nowrap tabular-nums text-muted-foreground">
                    {metricText(log)}
                  </td>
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
