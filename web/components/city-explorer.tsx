"use client";

import dynamic from "next/dynamic";
import { Cloud, Compass, Droplets, Gauge, Thermometer, Wind } from "lucide-react";
import { useMemo, useState } from "react";

import { Skeleton } from "@/components/ui";
import { TEMP_BANDS, formatWib, tempColor } from "@/lib/format";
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
    <div className="rounded-md border bg-muted/40 p-2.5">
      <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
        <Icon className="h-3 w-3" />
        {label}
      </div>
      <div className="mt-1 text-sm font-medium tabular-nums">{value}</div>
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
        <div className="flex flex-wrap items-start justify-between gap-2 border-b px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-base font-semibold">Temperature map</h2>
            <p className="text-xs text-muted-foreground">
              Select a city on the map or below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            {TEMP_BANDS.map((band) => (
              <span key={band.label} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-sm"
                  style={{ background: band.color }}
                />
                {band.label}
              </span>
            ))}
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
                className={`flex shrink-0 items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: tempColor(city.temperature) }}
                />
                {city.city_name}
                <span className="font-semibold tabular-nums">
                  {city.temperature.toFixed(1)}°
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card card-pad flex flex-col gap-5">
        <div>
          <p className="label-caps">Selected city</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">
            {selected.city_name}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm capitalize text-muted-foreground">
            <WeatherIcon className="h-4 w-4" />
            {selected.weather_description}
          </p>
        </div>

        <div className="flex items-end gap-2">
          <span className="text-4xl font-semibold leading-none tracking-tight tabular-nums">
            {selected.temperature.toFixed(1)}
            <span className="text-xl">°C</span>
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
          <Stat
            icon={Thermometer}
            label="Feels like"
            value={`${selected.feels_like.toFixed(1)}°C`}
          />
          <Stat
            icon={Compass}
            label="Coordinates"
            value={`${selected.latitude.toFixed(2)}, ${selected.longitude.toFixed(2)}`}
          />
        </div>

        <div className="mt-auto text-[11px] text-muted-foreground">
          Observed {formatWib(selected.observation_timestamp)}
        </div>
      </div>
    </div>
  );
}
