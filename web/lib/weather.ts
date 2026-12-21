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

import type { Palette, PaletteKey } from "@/lib/palette";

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

const CITY_COLOR_KEYS: PaletteKey[] = [
  "source1",
  "source2",
  "source3",
  "source4",
  "running",
];

export function cityColor(index: number, palette: Palette): string {
  return palette[CITY_COLOR_KEYS[index % CITY_COLOR_KEYS.length]];
}

const WEATHER_COLOR_KEYS: Record<string, PaletteKey> = {
  Clear: "delayed",
  Clouds: "paused",
  Rain: "running",
  Drizzle: "source2",
  Thunderstorm: "source1",
  Mist: "source4",
  Fog: "source4",
  Haze: "source4",
  Smoke: "source4",
};

export function weatherColor(name: string, palette: Palette): string {
  for (const [key, role] of Object.entries(WEATHER_COLOR_KEYS)) {
    if (name.toLowerCase().includes(key.toLowerCase())) return palette[role];
  }
  return palette.source2;
}

export const STATUS_STYLES: Record<string, { pill: string; dot: string; text: string }> = {
  PASS: {
    pill: "bg-healthy/10 text-healthy",
    dot: "bg-healthy",
    text: "text-healthy",
  },
  WARN: {
    pill: "bg-delayed/10 text-delayed",
    dot: "bg-delayed",
    text: "text-delayed",
  },
  FAIL: {
    pill: "bg-failed/10 text-failed",
    dot: "bg-failed",
    text: "text-failed",
  },
};

export function statusStyle(status: string) {
  return STATUS_STYLES[status.toUpperCase()] ?? STATUS_STYLES.WARN;
}

export function qualityStatus(status: string): "PASS" | "WARN" | "FAIL" {
  if (status === "HEALTHY") return "PASS";
  if (status === "CRITICAL FAIL") return "FAIL";
  return "WARN";
}
