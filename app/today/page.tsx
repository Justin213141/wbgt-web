"use client"

import { PageContainer } from "@/components/page-container"
import { TodayConditions } from "@/components/today-conditions"
import { HourlyStrip } from "@/components/hourly-strip"
import { ModelToggles } from "@/components/model-toggles"
import { ModelFallbackNotice } from "@/components/model-fallback-notice"
import { AssumptionsNotice } from "@/components/assumptions-notice"
import { calculateObservationWbgt } from "@/lib/api"
import { useActiveLocation } from "@/hooks/use-active-location"
import { useForecastSeries, type ForecastRanges } from "@/hooks/use-forecast-series"
import { useObservations } from "@/hooks/use-observations"
import type { WeatherObservation, WeatherForecast } from "@/lib/types"
import { Loader2 } from "lucide-react"
import { parseApiDate, getSydneyHour, formatTimeRange } from "@/lib/utils"
import { useMemo } from "react"

const HOUR_MS = 3_600_000

const isNum = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v)

const stampOf = (x: { timestamp?: string; localTimestamp?: string }) => x.timestamp || x.localTimestamp || ""

interface MetricRange {
  min: number
  max: number
}

/** One WBGT/temperature sample, either observed or forecast (forecastIndex set) */
interface SummaryPoint {
  time: Date
  wbgt: number
  temperature: number
  forecastIndex?: number
}

/** "2:00 PM – 5:00 PM": first qualifying time to one hour after the last */
function timeWindow(times: Date[]): string | undefined {
  if (times.length === 0) return undefined
  const ms = times.map(t => t.getTime())
  return formatTimeRange(new Date(Math.min(...ms)), new Date(Math.max(...ms) + HOUR_MS))
}

/** Start of the Australian AQI category the value falls in */
const aqiCategoryStart = (aqi: number) => {
  if (aqi <= 33) return 0
  if (aqi <= 66) return 34
  if (aqi <= 99) return 67
  if (aqi <= 149) return 100
  return 150
}

/** Peak AQI (7am-10pm only) and the window of hours in the same category */
function peakAirQuality(items: { time: Date; stamp: string; aqi: number | undefined | null }[]) {
  const valid = items.filter(i => isNum(i.aqi) && getSydneyHour(i.stamp) >= 7 && getSydneyHour(i.stamp) < 22)
  if (valid.length === 0) return { peakAqi: undefined, peakAqiTime: undefined }
  const peak = Math.max(...valid.map(i => i.aqi as number))
  const start = aqiCategoryStart(peak)
  return {
    peakAqi: peak,
    peakAqiTime: timeWindow(valid.filter(i => (i.aqi as number) >= start).map(i => i.time)),
  }
}

/** Temperature and WBGT extremes over the points, plus rain over the forecast hours */
function buildSummary(points: SummaryPoint[], rainHours: WeatherForecast[], ranges: ForecastRanges | null) {
  const withWbgt = points.filter(p => isNum(p.wbgt))
  const withTemp = points.filter(p => isNum(p.temperature))
  if (withWbgt.length === 0 || withTemp.length === 0) return undefined

  const maxWbgt = Math.max(...withWbgt.map(p => p.wbgt))
  const minPoint = withTemp.reduce((a, b) => (b.temperature < a.temperature ? b : a))
  const maxPoint = withTemp.reduce((a, b) => (b.temperature > a.temperature ? b : a))
  // Spread only when the extreme came from a forecast hour
  const rangeOf = (p: SummaryPoint): MetricRange | undefined =>
    p.forecastIndex !== undefined ? ranges?.temperature[p.forecastIndex] : undefined

  const rainValues = rainHours.filter(f => isNum(f.rain_chance))
  const maxRain = rainValues.length > 0 ? Math.max(...rainValues.map(f => f.rain_chance)) : 0
  const rainTimeWindow =
    maxRain > 25
      ? timeWindow(rainValues.filter(f => f.rain_chance >= maxRain - 10).map(f => parseApiDate(stampOf(f))))
      : undefined

  return {
    minTemp: minPoint.temperature,
    maxTemp: maxPoint.temperature,
    minTempRange: rangeOf(minPoint),
    maxTempRange: rangeOf(maxPoint),
    maxWbgt,
    maxWbgtTimeWindow: timeWindow(withWbgt.filter(p => p.wbgt >= maxWbgt - 1).map(p => p.time)),
    rainChance: maxRain,
    rainTimeWindow,
  }
}

const NO_OBSERVATIONS: WeatherObservation[] = []

export default function TodayPage() {
  const { lat, lon } = useActiveLocation()

  // Observations for current conditions (most recent actual data)
  const { observations = NO_OBSERVATIONS, assumptions } = useObservations(lat, lon)

  // Forecast data, following the multi-model setting and the per-model toggles
  const {
    multiModelSetting,
    selectedModels,
    toggleModel,
    modelResults,
    models,
    multiModelEnabled,
    error: modelError,
    isLoading,
    forecast,
    ranges,
    modelWbgt,
  } = useForecastSeries(lat, lon)

  // Newest observation with every reading WBGT needs, not in the future (fallback sources can
  // include forecast hours) and under 3 hours old; otherwise the Now card uses the forecast.
  // Observed sunlight lags behind the weather, so during the day a missing or zero reading is
  // replaced by the forecast, and WBGT is recalculated from the value that is shown.
  const currentData = useMemo<WeatherObservation | null>(() => {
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
      return isNum(obs.cloud_cover) || !first ? obs : { ...obs, cloud_cover: first.cloud_cover }
    }

    return (
      observations
        .filter(obs => ageHoursOf(obs) > -0.25 && ageHoursOf(obs) < 3)
        .sort((a, b) => ageHoursOf(a) - ageHoursOf(b))
        .map(withForecastGaps)
        .find(obs => isNum(obs.wbgt)) ?? null
    )
  }, [observations, forecast, lat, lon, assumptions])

  const isUsingObservation = currentData !== null

  // Today's worst AQI from observations (7am-10pm)
  const { worstDailyAqi, worstDailyAqiTime } = useMemo(() => {
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)
    const result = peakAirQuality(
      observations
        .map(o => ({ time: parseApiDate(stampOf(o)), stamp: stampOf(o), aqi: o.air_quality }))
        .filter(i => i.time >= todayStart)
    )
    return { worstDailyAqi: result.peakAqi, worstDailyAqiTime: result.peakAqiTime }
  }, [observations])

  // Today: observed from local midnight to now, forecast for the hours after the NOW hour
  const forecastSummary = useMemo(() => {
    if (forecast.length === 0) return undefined
    const now = new Date()
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)

    const points: SummaryPoint[] = []
    observations.forEach(o => {
      const time = parseApiDate(stampOf(o))
      if (time >= dayStart && time.getTime() <= now.getTime() + 0.25 * HOUR_MS) {
        // The newest one as shown on the Now card, so today's peak is never below it
        const { wbgt } = currentData && stampOf(currentData) === stampOf(o) ? currentData : o
        points.push({ time, wbgt, temperature: o.temperature })
      }
    })

    const todayForecast: WeatherForecast[] = []
    forecast.forEach((f, i) => {
      const time = parseApiDate(stampOf(f))
      if (time < dayStart || time >= dayEnd) return
      todayForecast.push(f)
      // The NOW hour is covered by the observation when one is in use
      if (i === 0 && isUsingObservation) return
      points.push({ time, wbgt: f.wbgt, temperature: f.temperature, forecastIndex: i })
    })

    return buildSummary(points, todayForecast, ranges)
  }, [forecast, observations, ranges, currentData, isUsingObservation])

  const tomorrowSummary = useMemo(() => {
    if (forecast.length === 0) return undefined
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2)

    const hours: WeatherForecast[] = []
    const points: SummaryPoint[] = []
    forecast.forEach((f, i) => {
      const time = parseApiDate(stampOf(f))
      if (time < start || time >= end) return
      hours.push(f)
      points.push({ time, wbgt: f.wbgt, temperature: f.temperature, forecastIndex: i })
    })
    if (hours.length === 0) return undefined

    const summary = buildSummary(points, hours, ranges)
    if (!summary) return undefined

    const { peakAqi, peakAqiTime } = peakAirQuality(
      hours.map(f => ({ time: parseApiDate(stampOf(f)), stamp: stampOf(f), aqi: f.air_quality }))
    )

    // Most extreme weather icon: storm > rain > cloudy > sunny
    const descriptorHas = (f: WeatherForecast, word: string) =>
      (f as any).icon_descriptor?.toLowerCase().includes(word)
    let iconDescriptor = "sunny"
    if (hours.some(f => descriptorHas(f, "storm"))) iconDescriptor = "storm"
    else if (summary.rainChance > 30 || hours.some(f => descriptorHas(f, "rain"))) iconDescriptor = "rain"
    else if (hours.some(f => f.cloud_cover > 70)) iconDescriptor = "cloudy"

    return { ...summary, peakAqi, peakAqiTime, iconDescriptor }
  }, [forecast, ranges])

  // Now card: the observation, or the first forecast hour
  const displayCurrentData = useMemo<WeatherObservation | null>(() => {
    if (currentData) return currentData
    const first = forecast[0]
    if (!first) return null
    return {
      ...first,
      timestamp: stampOf(first),
      weather_source: undefined,
      solar_source: undefined,
      solar_site: undefined,
      station: undefined,
      station_name: undefined,
    }
  }, [currentData, forecast])

  // Hourly strip: the NOW column takes the measured values when an observation is in use,
  // keeping forecast values for fields observations lack (e.g. rain chance)
  const stripData = useMemo<WeatherForecast[]>(() => {
    if (!isUsingObservation || !displayCurrentData || forecast.length === 0) return forecast
    const o = displayCurrentData
    const f = forecast[0]
    const pick = (measured: number | undefined, fallback: number) => (isNum(measured) ? measured : fallback)
    const now: WeatherForecast = {
      ...f,
      wbgt: pick(o.wbgt, f.wbgt),
      temperature: pick(o.temperature, f.temperature),
      humidity: pick(o.humidity, f.humidity),
      dew_point: pick(o.dew_point, f.dew_point),
      wind_speed_ms: pick(o.wind_speed_ms, f.wind_speed_ms),
      solar_radiation: pick(o.solar_radiation, f.solar_radiation),
      cloud_cover: pick(o.cloud_cover, f.cloud_cover),
      uv_index: pick(o.uv_index, f.uv_index),
      air_quality: isNum(o.air_quality) ? o.air_quality : f.air_quality,
    }
    return [now, ...forecast.slice(1)]
  }, [isUsingObservation, displayCurrentData, forecast])

  const hasError = modelError
  const hasValidData = displayCurrentData !== null && isNum(displayCurrentData.wbgt)

  // The measured value is a single number; only a forecast NOW shows the model spread
  const currentWbgtRange = !isUsingObservation && ranges?.wbgt?.length ? ranges.wbgt[0] : null

  return (
    <PageContainer title="Today" description="Current conditions and 48-hour forecast">
      <AssumptionsNotice />

      {hasError && (
        <div className="rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive">
          Failed to load weather data. Please try again later.
        </div>
      )}

      {isLoading && !hasError && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}

      {/* Outside the forecast block so a model can be switched back on if nothing loads */}
      {!isLoading && !hasError && multiModelSetting && (
        <div className="mb-4">
          <ModelToggles selectedModels={selectedModels} onToggle={toggleModel} modelResults={modelResults} />
        </div>
      )}

      {!isLoading && !hasError && hasValidData && displayCurrentData && forecast.length > 0 && (
        <div className="space-y-4">
          <ModelFallbackNotice selectedModels={selectedModels} models={models} />

          <TodayConditions
            data={displayCurrentData}
            forecastSummary={forecastSummary}
            tomorrowSummary={tomorrowSummary}
            wbgtRange={currentWbgtRange}
            multiModelEnabled={multiModelEnabled}
            worstDailyAqi={worstDailyAqi}
            worstDailyAqiTime={worstDailyAqiTime}
          />

          <HourlyStrip
            data={stripData}
            ranges={ranges}
            modelWbgt={modelWbgt}
            multiModelEnabled={multiModelEnabled}
            observedNow={isUsingObservation}
          />
        </div>
      )}

      {!isLoading && !hasError && (!displayCurrentData || forecast.length === 0) && (
        <div className="rounded-lg border border-muted bg-muted/10 p-4 text-muted-foreground">
          No weather data available at this time.
        </div>
      )}
    </PageContainer>
  )
}
