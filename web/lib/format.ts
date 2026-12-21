const WIB_TIME_ZONE = "Asia/Jakarta";

export function formatWib(iso: string | null | undefined, withTime = true): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const opts: Intl.DateTimeFormatOptions = withTime
    ? {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: WIB_TIME_ZONE,
      }
    : { day: "2-digit", month: "short", year: "numeric", timeZone: WIB_TIME_ZONE };
  return `${date.toLocaleString("en-GB", opts)} WIB`;
}

export function formatWibTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return `${date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: WIB_TIME_ZONE,
  })} WIB`;
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "just now";
  const mins = Math.round(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export function humanizeCheckName(name: string): string {
  const labels: Record<string, string> = {
    freshness_sla: "Freshness SLA",
    city_completeness_rate: "City completeness",
    tropical_climate_range: "Tropical climate range",
    schedule_gap: "Schedule gap",
  };
  if (labels[name]) return labels[name];
  return name
    .split("_")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

export function humanizeStatus(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

export const TEMP_BANDS = [
  { label: "<26°C", color: "rgb(var(--running))" },
  { label: "26–29°C", color: "rgb(var(--source-2))" },
  { label: "29–31°C", color: "rgb(var(--delayed))" },
  { label: "31–33°C", color: "rgb(var(--source-3))" },
  { label: "33°C+", color: "rgb(var(--failed))" },
] as const;

export function tempBand(temp: number): number {
  if (temp < 26) return 0;
  if (temp < 29) return 1;
  if (temp < 31) return 2;
  if (temp < 33) return 3;
  return 4;
}

export function tempColor(temp: number): string {
  return TEMP_BANDS[tempBand(temp)].color;
}
