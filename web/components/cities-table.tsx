import { formatWib, tempColor } from "@/lib/format";
import type { CityObservation } from "@/lib/types";
import { weatherIcon } from "@/lib/weather";

export function CitiesTable({ cities }: { cities: CityObservation[] }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-base font-semibold">All cities</h2>
          <p className="text-xs text-muted-foreground">Latest observation per city</p>
        </div>
        <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          {cities.length} cities
        </span>
      </div>
      <div className="table-wrap rounded-none border-0">
        <table className="data-table">
          <thead>
            <tr>
              <th>City</th>
              <th>Temp</th>
              <th>Feels like</th>
              <th>Humidity</th>
              <th>Pressure</th>
              <th>Wind</th>
              <th>Condition</th>
              <th>Observed</th>
            </tr>
          </thead>
          <tbody>
            {cities.map((city) => {
              const Icon = weatherIcon(city.weather_main);
              return (
                <tr key={city.city_name}>
                  <td className="font-medium">{city.city_name}</td>
                  <td>
                    <span
                      className="inline-flex min-w-[54px] items-center justify-center rounded px-1.5 py-0.5 font-mono text-xs font-semibold"
                      style={{
                        background: tempColor(city.temperature),
                        color: "rgb(var(--background))",
                      }}
                    >
                      {city.temperature.toFixed(1)}°C
                    </span>
                  </td>
                  <td className="tabular-nums text-muted-foreground">
                    {city.feels_like.toFixed(1)}°C
                  </td>
                  <td className="tabular-nums text-muted-foreground">{city.humidity}%</td>
                  <td className="tabular-nums text-muted-foreground">{city.pressure} hPa</td>
                  <td className="tabular-nums text-muted-foreground">
                    {city.wind_speed.toFixed(1)} m/s
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-1.5 capitalize">
                      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                      {city.weather_description}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-xs text-muted-foreground">
                    {formatWib(city.observation_timestamp)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
