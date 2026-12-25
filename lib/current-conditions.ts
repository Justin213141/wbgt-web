import { calculateObservationWbgt } from "./api"
import type { WeatherForecast, WeatherObservation } from "./types"
import { parseApiDate } from "./utils"
import type { WbgtAssumptions } from "./wbgt-assumptions"

const HOUR_MS = 3_600_000

const stampOf = (x: { timestamp?: string; localTimestamp?: string }) => x.timestamp || x.localTimestamp || ""

/**
 * The observation to show as "now", or null when the forecast should be used instead.
 *
 * Newest observation with every reading WBGT needs, not in the future (fallback sources can
 * include forecast hours) and under 3 hours old. Observed sunlight lags behind the weather, so
 * during the day a missing or zero reading is replaced by the forecast, and WBGT is
 * recalculated from the value that is shown.
 */
export function pickCurrentObservation(
  observations: WeatherObservation[],
  forecast: WeatherForecast[],
  lat: number,
  lon: number,
  assumptions: WbgtAssumptions
): WeatherObservation | null {
  const nowMs = Date.now()
  const ageHoursOf = (obs: WeatherObservation) => (nowMs - parseApiDate(stampOf(obs)).getTime()) / HOUR_MS
  const first = forecast[0]

  const withForecastGaps = (obs: WeatherObservation): WeatherObservation => {
    const hour = parseApiDate(stampOf(obs)).getHours()
    const solarIsStale = hour >= 6 && hour < 19 && !(obs.solar_radiation > 0)
    if (solarIsStale && first?.solar_radiation > 0) {
      const filled: WeatherObservation = {
        ...obs,
        solar_radiation: first.solar_radiation,
        direct_radiation: first.direct_radiation,
        diffuse_radiation: first.diffuse_radiation,
        solar_source: undefined,
        solar_site: undefined,
        cloud_cover: first.cloud_cover,
      }
      return { ...filled, wbgt: calculateObservationWbgt(filled, lat, lon, assumptions) }
    }
    return Number.isFinite(obs.cloud_cover) || !first ? obs : { ...obs, cloud_cover: first.cloud_cover }
  }

  return (
    observations
      .filter(obs => ageHoursOf(obs) > -0.25 && ageHoursOf(obs) < 3)
      .sort((a, b) => ageHoursOf(a) - ageHoursOf(b))
      .map(withForecastGaps)
      .find(obs => Number.isFinite(obs.wbgt)) ?? null
  )
}

/** The forecast hour closest to `hours` from now, or undefined when the forecast lacks it */
export function forecastInHours(forecast: WeatherForecast[], hours: number): WeatherForecast | undefined {
  const target = Math.round(Date.now() / HOUR_MS + hours)
  return forecast.find(f => Math.round(parseApiDate(stampOf(f)).getTime() / HOUR_MS) === target)
}
