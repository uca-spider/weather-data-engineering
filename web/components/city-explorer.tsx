"use client";

import dynamic from "next/dynamic";
import {
  Cloud,
  Compass,
  Droplets,
  Eye,
  Gauge,
  Thermometer,
  Wind,
} from "lucide-react";
import { useMemo, useState } from "react";

import { Skeleton } from "@/components/ui";
import { formatUtc, tempColor } from "@/lib/format";
import type { CityObservation } from "@/lib/types";
import { weatherIcon } from "@/lib/weather";

const WeatherMap = dynamic(() => import("@/components/weather-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Gauge;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border bg-muted/30 p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold">{value}</div>
    </div>
  );
}

export function CityExplorer({ cities }: { cities: CityObservation[] }) {
  const initial = useMemo(() => {
    if (cities.length === 0) return "";
    return [...cities].sort((a, b) => b.temperature - a.temperature)[0].city_name;
  }, [cities]);

  const [selectedCity, setSelectedCity] = useState(initial);
  const selected = cities.find((c) => c.city_name === selectedCity) ?? cities[0];
  const WeatherIcon = weatherIcon(selected?.weather_main);

  if (!selected) {
    return null;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="card overflow-hidden lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold">Temperature map</h2>
            <p className="text-xs text-muted-foreground">
              Click a marker or a city chip to inspect current conditions
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: "#0ea5e9" }} /> &lt;26°
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: "#f59e0b" }} /> 29–31°
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: "#ef4444" }} /> &gt;33°
            </span>
          </div>
        </div>
        <div className="h-[380px] sm:h-[440px]">
          <WeatherMap
            cities={cities}
            selectedCity={selected.city_name}
            onSelect={setSelectedCity}
          />
        </div>
        <div className="thin-scroll flex gap-2 overflow-x-auto border-t px-4 py-3">
          {cities.map((city) => {
            const active = city.city_name === selected.city_name;
            return (
              <button
                key={city.city_name}
                type="button"
                onClick={() => setSelectedCity(city.city_name)}
                className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary/40 bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: tempColor(city.temperature) }}
                />
                {city.city_name}
                <span className="font-semibold">{city.temperature.toFixed(1)}°</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card card-pad flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label-caps">Selected city</p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">
              {selected.city_name}
            </h2>
            <p className="mt-1 text-sm capitalize text-muted-foreground">
              {selected.weather_description}
            </p>
          </div>
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500/15 to-sky-500/15 text-primary">
            <WeatherIcon className="h-7 w-7" />
          </div>
        </div>

        <div className="flex items-end gap-2">
          <span className="font-display text-5xl font-bold leading-none tracking-tight">
            {selected.temperature.toFixed(1)}
            <span className="text-2xl">°C</span>
          </span>
          <span className="pb-1 text-xs text-muted-foreground">
            feels like {selected.feels_like.toFixed(1)}°C
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Stat icon={Droplets} label="Humidity" value={`${selected.humidity}%`} />
          <Stat icon={Gauge} label="Pressure" value={`${selected.pressure} hPa`} />
          <Stat icon={Wind} label="Wind" value={`${selected.wind_speed.toFixed(1)} m/s`} />
          <Stat icon={Cloud} label="Cloud cover" value={`${selected.cloudiness}%`} />
          <Stat icon={Thermometer} label="Feels like" value={`${selected.feels_like.toFixed(1)}°C`} />
          <Stat icon={Compass} label="Coordinates" value={`${selected.latitude.toFixed(2)}, ${selected.longitude.toFixed(2)}`} />
        </div>

        <div className="mt-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Eye className="h-3.5 w-3.5" />
          Observed {formatUtc(selected.observation_timestamp)}
        </div>
      </div>
    </div>
  );
}
