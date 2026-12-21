"use client";

import { useTheme } from "next-themes";
import { Fragment, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { TEMP_BANDS, formatShortDate, tempBand } from "@/lib/format";
import { PALETTE, type Palette } from "@/lib/palette";
import type { DailyTrend } from "@/lib/types";
import { cityColor, weatherColor } from "@/lib/weather";

type ChartRow = { date: string } & Record<string, number | string>;
type WeatherRow = { city: string } & Record<string, number | string>;

const RANGES = [
  { label: "7d", days: 7 },
  { label: "14d", days: 14 },
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
  { label: "All", days: 0 },
];

function ChartCard({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`card card-pad ${className ?? ""}`}>
      <div className="mb-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
      {children}
    </div>
  );
}

function pivot(
  rows: DailyTrend[],
  key: "avg_temperature" | "avg_humidity" | "avg_wind_speed",
): ChartRow[] {
  const map = new Map<string, ChartRow>();
  for (const r of rows) {
    const row = map.get(r.observation_date) ?? { date: r.observation_date };
    row[r.city_name] = r[key];
    map.set(r.observation_date, row);
  }
  return [...map.values()].sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function heatCellStyle(temp: number | undefined, palette: Palette) {
  if (temp == null) return {};
  const colors = [
    palette.running,
    palette.source2,
    palette.delayed,
    palette.source3,
    palette.failed,
  ];
  return { backgroundColor: colors[tempBand(temp)] };
}

export function TrendsClient({ rows }: { rows: DailyTrend[] }) {
  const { resolvedTheme } = useTheme();
  const palette = PALETTE[resolvedTheme === "dark" ? "dark" : "light"];

  const allCities = useMemo(
    () => Array.from(new Set(rows.map((r) => r.city_name))).sort(),
    [rows],
  );
  const [selected, setSelected] = useState<string[]>(allCities);
  const [range, setRange] = useState(30);

  const maxDate = useMemo(
    () => rows.reduce((acc, r) => (r.observation_date > acc ? r.observation_date : acc), ""),
    [rows],
  );

  const cutoff = useMemo(() => {
    if (!maxDate || range === 0) return "";
    const d = new Date(`${maxDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (range - 1));
    return d.toISOString().slice(0, 10);
  }, [maxDate, range]);

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) => selected.includes(r.city_name) && (!cutoff || r.observation_date >= cutoff),
      ),
    [rows, selected, cutoff],
  );

  const tempRows = useMemo(() => pivot(filtered, "avg_temperature"), [filtered]);
  const humidityRows = useMemo(() => pivot(filtered, "avg_humidity"), [filtered]);
  const windRows = useMemo(() => pivot(filtered, "avg_wind_speed"), [filtered]);

  const rangeData = useMemo(
    () =>
      selected.map((city) => {
        const rs = filtered.filter((r) => r.city_name === city);
        return {
          city,
          min: round1(mean(rs.map((r) => r.min_temperature))),
          max: round1(mean(rs.map((r) => r.max_temperature))),
        };
      }),
    [filtered, selected],
  );

  const weatherKeys = useMemo(
    () => Array.from(new Set(filtered.map((r) => r.dominant_weather))).sort(),
    [filtered],
  );

  const weatherData = useMemo<WeatherRow[]>(
    () =>
      selected.map((city) => {
        const row: WeatherRow = { city };
        for (const key of weatherKeys) {
          row[key] = filtered.filter(
            (r) => r.city_name === city && r.dominant_weather === key,
          ).length;
        }
        return row;
      }),
    [filtered, selected, weatherKeys],
  );

  const heatDates = useMemo(
    () => Array.from(new Set(filtered.map((r) => r.observation_date))).sort().slice(-30),
    [filtered],
  );

  const heatRows = useMemo(() => {
    const lookup = new Map<string, number>();
    for (const r of filtered) lookup.set(`${r.city_name}|${r.observation_date}`, r.avg_temperature);
    return selected.map((city) => ({
      city,
      values: heatDates.map((date) => ({
        date,
        value: lookup.get(`${city}|${date}`),
      })),
    }));
  }, [filtered, selected, heatDates]);

  const colorOf = (city: string) => cityColor(allCities.indexOf(city), palette);

  const axisTick = { fill: palette.muted, fontSize: 11 };
  const axisLine = { stroke: palette.border };
  const gridStroke = palette.border;
  const tooltipStyle = {
    backgroundColor: palette.panel,
    border: `1px solid ${palette.border}`,
    borderRadius: 6,
    color: palette.text,
    fontSize: 12,
  };

  const toggleCity = (city: string) => {
    setSelected((prev) =>
      prev.includes(city) ? prev.filter((c) => c !== city) : [...prev, city],
    );
  };

  if (rows.length === 0) {
    return (
      <div className="card card-pad text-sm text-muted-foreground">
        No historical data available yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card card-pad flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="label-caps mr-1">Cities</span>
          {allCities.map((city) => {
            const active = selected.includes(city);
            return (
              <button
                key={city}
                type="button"
                onClick={() => toggleCity(city)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: active ? colorOf(city) : palette.muted }}
                />
                {city}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-0.5 rounded-md border p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.label}
              type="button"
              onClick={() => setRange(r.days)}
              className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                range === r.days
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <ChartCard title="Daily average temperature" subtitle="°C per city">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={tempRows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDate}
              tick={axisTick}
              axisLine={axisLine}
              tickLine={false}
              minTickGap={28}
            />
            <YAxis
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              domain={["auto", "auto"]}
              unit="°"
            />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => formatShortDate(String(v))} />
            <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />
            {selected.map((city) => (
              <Line
                key={city}
                type="monotone"
                dataKey={city}
                name={city}
                stroke={colorOf(city)}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 3 }}
                unit="°C"
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Average humidity" subtitle="Relative humidity (%)">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={humidityRows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={axisTick}
                axisLine={axisLine}
                tickLine={false}
                minTickGap={28}
              />
              <YAxis
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                unit="%"
                domain={[40, 100]}
              />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => formatShortDate(String(v))} />
              {selected.map((city) => (
                <Line
                  key={city}
                  type="monotone"
                  dataKey={city}
                  name={city}
                  stroke={colorOf(city)}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 3 }}
                  unit="%"
                  connectNulls
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Average wind speed" subtitle="m/s">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={windRows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={axisTick}
                axisLine={axisLine}
                tickLine={false}
                minTickGap={28}
              />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} unit=" m/s" />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => formatShortDate(String(v))} />
              {selected.map((city) => (
                <Line
                  key={city}
                  type="monotone"
                  dataKey={city}
                  name={city}
                  stroke={colorOf(city)}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 3 }}
                  unit=" m/s"
                  connectNulls
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Temperature range by city"
          subtitle="Average daily min vs max over the selected period"
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={rangeData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="city" tick={axisTick} axisLine={axisLine} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} unit="°" />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: palette.border, fillOpacity: 0.35 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />
              <Bar
                dataKey="min"
                name="Avg min"
                fill={palette.running}
                radius={[2, 2, 0, 0]}
                unit="°C"
                isAnimationActive={false}
              />
              <Bar
                dataKey="max"
                name="Avg max"
                fill={palette.source3}
                radius={[2, 2, 0, 0]}
                unit="°C"
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Dominant weather" subtitle="Days per dominant condition">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={weatherData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="city" tick={axisTick} axisLine={axisLine} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: palette.border, fillOpacity: 0.35 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />
              {weatherKeys.map((key) => (
                <Bar
                  key={key}
                  dataKey={key}
                  name={key}
                  stackId="weather"
                  fill={weatherColor(key, palette)}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <ChartCard
        title="Temperature heatmap"
        subtitle="Daily average temperature, last 30 days in range"
      >
        <div className="thin-scroll overflow-x-auto">
          <div
            className="grid min-w-[720px] items-center gap-1 text-[10px]"
            style={{
              gridTemplateColumns: `140px repeat(${heatDates.length}, minmax(18px, 1fr))`,
            }}
          >
            <div />
            {heatDates.map((date, i) => (
              <div key={date} className="text-center text-muted-foreground">
                {i % 5 === 0 ? formatShortDate(date) : ""}
              </div>
            ))}
            {heatRows.map((row) => (
              <Fragment key={row.city}>
                <div className="truncate pr-2 text-xs font-medium">{row.city}</div>
                {row.values.map((cell) => (
                  <div
                    key={cell.date}
                    className="h-6 rounded-sm border border-border/60"
                    style={heatCellStyle(cell.value, palette)}
                    title={
                      cell.value == null
                        ? `${row.city} · ${cell.date} · no data`
                        : `${row.city} · ${cell.date} · ${cell.value.toFixed(1)}°C`
                    }
                  />
                ))}
              </Fragment>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          {TEMP_BANDS.map((band, i) => (
            <span key={band.label} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{
                  background: [
                    palette.running,
                    palette.source2,
                    palette.delayed,
                    palette.source3,
                    palette.failed,
                  ][i],
                }}
              />
              {band.label}
            </span>
          ))}
        </div>
      </ChartCard>
    </div>
  );
}
