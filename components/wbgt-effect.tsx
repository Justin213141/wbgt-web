"use client"

import { useMemo } from "react"
import { useActiveLocation } from "@/hooks/use-active-location"
import { useForecastSeries } from "@/hooks/use-forecast-series"
import { useObservations } from "@/hooks/use-observations"
import { calculateObservationWbgt } from "@/lib/api"
import { forecastInHours, pickCurrentObservation } from "@/lib/current-conditions"
import type { WeatherObservation } from "@/lib/types"
import { cn, formatTime } from "@/lib/utils"
import { DEFAULT_ASSUMPTIONS, type WbgtAssumptions } from "@/lib/wbgt-assumptions"
import { getWbgtTextColor, getWbgtZoneDotColor, msToKmh } from "@/lib/weather-utils"

const NO_OBSERVATIONS: WeatherObservation[] = []

function WbgtValue({ value }: { value: number }) {
  if (!Number.isFinite(value)) return <span className="text-muted-foreground">–</span>
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: getWbgtZoneDotColor(value) }} aria-hidden="true" />
      <span className={cn("font-semibold tabular-nums", getWbgtTextColor(value))}>{value.toFixed(1)}°</span>
    </span>
  )
}

/** "+1.3", "−0.4", "0.0" when they agree to one decimal, or "–" when unknown */
function formatChange(value: number, standard: number): string {
  if (!Number.isFinite(value) || !Number.isFinite(standard)) return "–"
  const change = Number(value.toFixed(1)) - Number(standard.toFixed(1))
  const size = Math.abs(change).toFixed(1)
  if (size === "0.0") return size
  return `${change > 0 ? "+" : "−"}${size}`
}

/** "31 °C, 45% humidity, 12 km/h wind, 640 W/m² sun" */
function summarise(w: WeatherObservation): string {
  const sun = w.solar_radiation > 0 ? `${Math.round(w.solar_radiation)} W/m² sun` : "no sun"
  return `${Math.round(w.temperature)} °C, ${Math.round(w.humidity)}% humidity, ${Math.round(msToKmh(w.wind_speed_ms))} km/h wind, ${sun}`
}

/**
 * WBGT now and in 3 and 6 hours at the active location, under the standard assumptions and
 * the chosen ones. "Now" is the same reading as the Now card on the Today page.
 */
export function WbgtEffect({ assumptions }: { assumptions: WbgtAssumptions }) {
  const { lat, lon } = useActiveLocation()
  const { observations = NO_OBSERVATIONS } = useObservations(lat, lon)
  const { forecast, isLoading, error } = useForecastSeries(lat, lon)

  const rows = useMemo(() => {
    const now = pickCurrentObservation(observations, forecast, lat, lon, assumptions) ?? forecast[0]
    return [
      { label: "Now", weather: now },
      { label: "In 3 h", weather: forecastInHours(forecast, 3) },
      { label: "In 6 h", weather: forecastInHours(forecast, 6) },
    ].map(({ label, weather }) => ({
      label,
      weather,
      standard: weather ? calculateObservationWbgt(weather, lat, lon, DEFAULT_ASSUMPTIONS) : NaN,
      yours: weather ? calculateObservationWbgt(weather, lat, lon, assumptions) : NaN,
    }))
  }, [observations, forecast, lat, lon, assumptions])

  const isDark = rows.every(r => r.weather && !(r.weather.solar_radiation > 0))

  return (
    <>
      <table className="mt-1 w-full text-xs lg:text-sm">
        <thead>
          <tr className="text-left text-muted-foreground lg:text-xs">
            <th scope="col" className="pb-1 pr-2 font-medium">Time</th>
            <th scope="col" className="pb-1 pr-2 font-medium">Standard</th>
            <th scope="col" className="pb-1 pr-2 font-medium">Yours</th>
            <th scope="col" className="pb-1 text-right font-medium">Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, weather, standard, yours }) => (
            <tr key={label} className="border-t align-top">
              <th scope="row" className="py-1 pr-2 text-left font-normal lg:py-1.5">
                <span className="font-medium">{label}</span>
                {weather && (
                  <>
                    <span className="ml-1.5 whitespace-nowrap text-xs text-muted-foreground">
                      {formatTime(weather.timestamp || weather.localTimestamp)}
                    </span>
                    <span className="hidden text-xs text-muted-foreground lg:block">{summarise(weather)}</span>
                  </>
                )}
              </th>
              <td className="py-1 pr-2 lg:py-1.5"><WbgtValue value={standard} /></td>
              <td className="py-1 pr-2 lg:py-1.5"><WbgtValue value={yours} /></td>
              <td className="py-1 text-right tabular-nums lg:py-1.5">{formatChange(yours, standard)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {error ? (
        <p className="mt-1 text-xs text-destructive">Failed to load weather data. Please try again later.</p>
      ) : isLoading ? (
        <p className="mt-1 text-xs text-muted-foreground">Loading weather…</p>
      ) : isDark ? (
        <p className="mt-1 text-xs text-muted-foreground">
          No sun at any of these times, so shade and ground surface make no difference.
        </p>
      ) : null}
    </>
  )
}
