"use client";

import { Fragment, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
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

import { formatShortDate } from "@/lib/format";
import type { DailyTrend } from "@/lib/types";
import { CITY_COLORS, weatherColor } from "@/lib/weather";

type ChartRow = { date: string } & Record<string, number | string>;
type WeatherRow = { city: string } & Record<string, number | string>;

const RANGES = [
  { label: "7d", days: 7 },
  { label: "14d", days: 14 },
  { label: "30d", days: 30 },
  { label: "90d", days: 90 },
  { label: "All", days: 0 },
];

const axisTick = { fill: "hsl(var(--muted-foreground))", fontSize: 11 };
const axisLine = { stroke: "hsl(var(--border))" };
const gridStroke = "hsl(var(--border))";
const tooltipStyle = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 12,
  color: "hsl(var(--foreground))",
  fontSize: 12,
  boxShadow: "0 12px 32px -16px rgba(15, 23, 42, 0.4)",
};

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
        <h2 className="font-display text-base font-semibold">{title}</h2>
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

function heatCellStyle(temp?: number) {
  if (temp == null) return {};
  const bg =
    temp < 26
      ? "#bae6fd"
      : temp < 28
        ? "#99f6e4"
        : temp < 30
          ? "#fde68a"
          : temp < 32
            ? "#fdba74"
            : "#fca5a5";
  return { backgroundColor: bg, color: "#0f172a" };
}

export function TrendsClient({ rows }: { rows: DailyTrend[] }) {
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

  const colorOf = (city: string) => CITY_COLORS[allCities.indexOf(city) % CITY_COLORS.length];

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
    <div className="space-y-5">
      <div className="card card-pad flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="label-caps mr-1">Cities</span>
          {allCities.map((city) => {
            const active = selected.includes(city);
            return (
              <button
                key={city}
                type="button"
                onClick={() => toggleCity(city)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary/40 bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: active ? colorOf(city) : "hsl(var(--muted-foreground))" }}
                />
                {city}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1 rounded-lg border p-1">
          {RANGES.map((r) => (
            <button
              key={r.label}
              type="button"
              onClick={() => setRange(r.days)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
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

      <ChartCard
        title="Daily average temperature"
        subtitle="dbt marts · agg_daily_weather · °C per city"
      >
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
            <YAxis tick={axisTick} axisLine={false} tickLine={false} domain={["auto", "auto"]} unit="°" />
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
                activeDot={{ r: 4 }}
                unit="°C"
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Average humidity" subtitle="Daily average relative humidity (%)">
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
              <YAxis tick={axisTick} axisLine={false} tickLine={false} unit="%" domain={[40, 100]} />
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
                  unit="%"
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Average wind speed" subtitle="Daily average wind speed (m/s)">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={windRows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="windGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0ea5e9" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.02} />
                </linearGradient>
              </defs>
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
                <Area
                  key={city}
                  type="monotone"
                  dataKey={city}
                  name={city}
                  stroke={colorOf(city)}
                  fill="url(#windGradient)"
                  fillOpacity={0.5}
                  strokeWidth={2}
                  unit=" m/s"
                  connectNulls
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Temperature range by city"
          subtitle="Average daily minimum vs maximum over the selected period"
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={rangeData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="city" tick={axisTick} axisLine={axisLine} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} unit="°" />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "hsl(var(--muted) / 0.5)" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />
              <Bar dataKey="min" name="Avg min" fill="#0ea5e9" radius={[4, 4, 0, 0]} unit="°C" />
              <Bar dataKey="max" name="Avg max" fill="#f43f5e" radius={[4, 4, 0, 0]} unit="°C" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Dominant weather"
          subtitle="Number of days per dominant condition"
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={weatherData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="city" tick={axisTick} axisLine={axisLine} tickLine={false} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "hsl(var(--muted) / 0.5)" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />
              {weatherKeys.map((key) => (
                <Bar
                  key={key}
                  dataKey={key}
                  name={key}
                  stackId="weather"
                  fill={weatherColor(key)}
                  radius={[3, 3, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <ChartCard
        title="Temperature heatmap"
        subtitle="Average temperature per city per day (last 30 days in range)"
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
                    className="h-6 rounded-[3px] border border-black/5"
                    style={heatCellStyle(cell.value)}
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
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm" style={{ background: "#bae6fd" }} /> &lt;26°C
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm" style={{ background: "#99f6e4" }} /> 26–28°C
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm" style={{ background: "#fde68a" }} /> 28–30°C
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm" style={{ background: "#fdba74" }} /> 30–32°C
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm" style={{ background: "#fca5a5" }} /> &gt;32°C
          </span>
        </div>
      </ChartCard>
    </div>
  );
}
