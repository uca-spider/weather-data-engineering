import { formatWib, tempColor } from "@/lib/format";
import type { CityObservation } from "@/lib/types";
import { weatherIcon } from "@/lib/weather";

export function CitiesTable({ cities }: { cities: CityObservation[] }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b px-5 py-4">
        <div>
          <h2 className="font-display text-base font-semibold">All cities</h2>
          <p className="text-xs text-muted-foreground">
            Latest observation per city from the dbt marts
          </p>
        </div>
        <span className="pill bg-muted text-muted-foreground">{cities.length} cities</span>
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
                      className="inline-flex min-w-[54px] items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold text-white"
                      style={{ background: tempColor(city.temperature) }}
                    >
                      {city.temperature.toFixed(1)}°C
                    </span>
                  </td>
                  <td className="text-muted-foreground">{city.feels_like.toFixed(1)}°C</td>
                  <td className="text-muted-foreground">{city.humidity}%</td>
                  <td className="text-muted-foreground">{city.pressure} hPa</td>
                  <td className="text-muted-foreground">{city.wind_speed.toFixed(1)} m/s</td>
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
