import { StatusPill } from "@/components/ui";
import { formatRelative, formatWib } from "@/lib/format";
import type { Overview } from "@/lib/types";
import { qualityStatus, statusStyle } from "@/lib/weather";

function KpiCard({
  label,
  value,
  sub,
  valueClassName,
}: {
  label: string;
  value: string;
  sub: string;
  valueClassName?: string;
}) {
  return (
    <div className="card card-pad flex h-full flex-col justify-between gap-3">
      <span className="label-caps">{label}</span>
      <div>
        <div
          className={
            valueClassName ??
            "text-2xl font-semibold leading-none tracking-tight tabular-nums"
          }
        >
          {value}
        </div>
        <div className="mt-2 text-xs text-muted-foreground">{sub}</div>
      </div>
    </div>
  );
}

export function KpiCards({ overview }: { overview: Overview }) {
  const status = qualityStatus(overview.quality_status);
  const quality = statusStyle(status);

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <KpiCard
        label="Avg temperature"
        value={`${overview.avg_temperature.toFixed(1)}°C`}
        sub={`Mean across ${overview.cities_count} cities`}
      />
      <KpiCard
        label="Hottest city"
        value={`${overview.hottest_temperature.toFixed(1)}°C`}
        sub={overview.hottest_city}
      />
      <KpiCard
        label="Avg humidity"
        value={`${Math.round(overview.avg_humidity)}%`}
        sub={`Mean across ${overview.cities_count} cities`}
      />
      <div className="card card-pad flex h-full flex-col justify-between gap-3">
        <span className="label-caps">Data quality</span>
        <div>
          <div className="flex items-baseline gap-1.5">
            <span
              className={`text-2xl font-semibold leading-none tracking-tight tabular-nums ${quality.text}`}
            >
              {overview.quality_score.toFixed(1)}
            </span>
            <span className="text-xs font-medium text-muted-foreground">/ 100</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <StatusPill status={status} />
            <span className="text-xs text-muted-foreground">
              {overview.checks.length} checks
            </span>
          </div>
        </div>
      </div>
      <KpiCard
        label="Last observation"
        value={formatWib(overview.last_observation)}
        sub={formatRelative(overview.last_observation)}
        valueClassName="text-sm font-semibold leading-snug tracking-tight tabular-nums"
      />
    </div>
  );
}
