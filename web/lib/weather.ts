import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
  type LucideIcon,
} from "lucide-react";

export function weatherIcon(weatherMain: string | null | undefined): LucideIcon {
  const key = (weatherMain ?? "").toLowerCase();
  if (key.includes("thunder")) return CloudLightning;
  if (key.includes("drizzle")) return CloudDrizzle;
  if (key.includes("rain")) return CloudRain;
  if (key.includes("snow")) return CloudSnow;
  if (key.includes("mist") || key.includes("fog") || key.includes("haze") || key.includes("smoke"))
    return CloudFog;
  if (key.includes("cloud")) return Cloud;
  if (key.includes("clear")) return Sun;
  return CloudSun;
}

export const CITY_COLORS = [
  "#0d9488",
  "#f59e0b",
  "#6366f1",
  "#f43f5e",
  "#0ea5e9",
  "#8b5cf6",
  "#84cc16",
];

export const WEATHER_COLORS: Record<string, string> = {
  Clear: "#f59e0b",
  Clouds: "#64748b",
  Rain: "#0ea5e9",
  Drizzle: "#38bdf8",
  Thunderstorm: "#8b5cf6",
  Mist: "#94a3b8",
  Fog: "#94a3b8",
  Haze: "#a8a29e",
  Smoke: "#a8a29e",
};

export function weatherColor(name: string): string {
  for (const [key, color] of Object.entries(WEATHER_COLORS)) {
    if (name.toLowerCase().includes(key.toLowerCase())) return color;
  }
  return "#0d9488";
}

export const STATUS_STYLES: Record<string, { pill: string; dot: string; text: string }> = {
  PASS: {
    pill: "bg-success/10 text-success",
    dot: "bg-success",
    text: "text-success",
  },
  WARN: {
    pill: "bg-warning/10 text-warning",
    dot: "bg-warning",
    text: "text-warning",
  },
  FAIL: {
    pill: "bg-danger/10 text-danger",
    dot: "bg-danger",
    text: "text-danger",
  },
};

export function statusStyle(status: string) {
  return STATUS_STYLES[status.toUpperCase()] ?? STATUS_STYLES.WARN;
}
