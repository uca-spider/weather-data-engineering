"use client";

import L from "leaflet";
import { useTheme } from "next-themes";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";

import { tempColor } from "@/lib/format";
import type { CityObservation } from "@/lib/types";

const TILES = {
  light: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
};

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

function markerIcon(city: CityObservation, selected: boolean) {
  const color = tempColor(city.temperature);
  return L.divIcon({
    className: "weather-marker",
    html: `<div class="weather-marker-inner${selected ? " selected" : ""}" style="background:${color}">${city.temperature.toFixed(1)}°</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export default function WeatherMap({
  cities,
  selectedCity,
  onSelect,
}: {
  cities: CityObservation[];
  selectedCity: string;
  onSelect: (city: string) => void;
}) {
  const { resolvedTheme } = useTheme();
  const theme = resolvedTheme === "dark" ? "dark" : "light";

  return (
    <MapContainer
      center={[-2.3, 118]}
      zoom={5}
      minZoom={4}
      maxZoom={10}
      scrollWheelZoom={false}
      className="h-full w-full"
    >
      <TileLayer
        key={theme}
        url={TILES[theme]}
        attribution={ATTRIBUTION}
        subdomains="abcd"
        maxZoom={19}
      />
      {cities.map((city) => (
        <Marker
          key={city.city_name}
          position={[city.latitude, city.longitude]}
          icon={markerIcon(city, city.city_name === selectedCity)}
          eventHandlers={{ click: () => onSelect(city.city_name) }}
        >
          <Popup>
            <div className="min-w-[180px] space-y-1">
              <p className="text-sm font-semibold">{city.city_name}</p>
              <p className="text-xs capitalize text-muted-foreground">
                {city.weather_description}
              </p>
              <p className="text-xs">
                {city.temperature.toFixed(1)}°C · feels like {city.feels_like.toFixed(1)}°C
              </p>
              <p className="text-xs">
                Humidity {city.humidity}% · Wind {city.wind_speed.toFixed(1)} m/s
              </p>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
