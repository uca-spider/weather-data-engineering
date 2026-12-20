import {
  Droplets,
  Flame,
  Gauge,
  MapPin,
  ThermometerSun,
} from "lucide-react";

import { StatusPill } from "@/components/ui";
import { formatRelative, formatUtc } from "@/lib/format";
import type { Overview } from "@/lib/types";
import { statusStyle } from "@/lib/weather";

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  tone = "text-primary",
  valueClassName,
}: {
  label: string;
  value: string;
  sub: string;
  icon: typeof Gauge;
  tone?: string;
  valueClassName?: string;
}) {
  return (
    <div className="card card-pad flex h-full flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-2">
        <span className="label-caps">{label}</span>
        <span className={`rounded-lg bg-muted p-1.5 ${tone}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div>
        <div
          className={
            valueClassName ??
            "font-display text-[26px] font-bold leading-none tracking-tight"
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
  const quality = statusStyle(overview.quality_status === "HEALTHY" ? "PASS" : overview.quality_status === "CRITICAL FAIL" ? "FAIL" : "WARN");

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <KpiCard
        label="Avg temperature"
        value={`${overview.avg_temperature.toFixed(1)}°C`}
        sub={`Across ${overview.cities_count} cities`}
        icon={ThermometerSun}
        tone="text-teal-600 dark:text-teal-400"
      />
      <KpiCard
        label="Hottest city"
        value={`${overview.hottest_temperature.toFixed(1)}°C`}
        sub={overview.hottest_city}
        icon={Flame}
        tone="text-orange-500"
      />
      <KpiCard
        label="Avg humidity"
        value={`${Math.round(overview.avg_humidity)}%`}
        sub="Tropical climate"
        icon={Droplets}
        tone="text-sky-500"
      />
      <div className="card card-pad flex h-full flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <span className="label-caps">Data quality</span>
          <span className="rounded-lg bg-muted p-1.5 text-primary">
            <Gauge className="h-4 w-4" />
          </span>
        </div>
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className={`font-display text-[26px] font-bold leading-none tracking-tight ${quality.text}`}>
              {overview.quality_score.toFixed(1)}
            </span>
            <span className="text-xs font-medium text-muted-foreground">/ 100</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <StatusPill status={overview.quality_status === "HEALTHY" ? "PASS" : overview.quality_status === "CRITICAL FAIL" ? "FAIL" : "WARN"} />
            <span className="text-xs text-muted-foreground">
              {overview.checks.length} checks
            </span>
          </div>
        </div>
      </div>
      <div className="card card-pad flex h-full flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-2">
          <span className="label-caps">Last observation</span>
          <span className="rounded-lg bg-muted p-1.5 text-primary">
            <MapPin className="h-4 w-4" />
          </span>
        </div>
        <div>
          <div className="font-display text-base font-bold leading-snug tracking-tight">
            {formatUtc(overview.last_observation)}
          </div>
          <div className="mt-2 text-xs text-muted-foreground">
            {formatRelative(overview.last_observation)}
          </div>
        </div>
      </div>
    </div>
  );
}
