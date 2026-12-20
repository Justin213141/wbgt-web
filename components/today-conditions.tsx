"use client"

import { Card } from "./ui/card"
import {
  getWBGTZone,
  getWBGTZoneColor,
  getWbgtTextColor,
  getTemperatureTextColor,
  getSolarRadiationTextColor,
  getWeatherSourceShortLabel,
  getSolarSourceShortLabel,
  getDewPointTextColor,
  getUvIndexTextColor,
  getUvCategory,
  getAqiTextColor,
  getWindSpeedTextColor,
  msToKmh,
  RAIN_TEXT_CLASS,
} from "@/lib/weather-utils"
import { formatTime, getTimeZoneAbbr, parseApiDate } from "@/lib/utils"
import { Cloud, Sun, CloudRain, CloudSun, CloudLightning, CloudSnow, Wind, Thermometer } from "lucide-react"

// Round to nearest 5 for cleaner display
const roundToNearest5 = (n: number) => Math.round(n / 5) * 5

const isNum = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v)

/** Fixed-decimal number, or an en dash when the value is missing */
const fmt = (v: number | null | undefined, decimals = 0) => (isNum(v) ? v.toFixed(decimals) : "–")

interface DaySummary {
  minTemp: number
  maxTemp: number
  minTempRange?: { min: number; max: number }
  maxTempRange?: { min: number; max: number }
  maxWbgt: number
  maxWbgtTimeWindow?: string  // e.g., "1:00 PM – 3:00 PM"
  rainChance: number
  rainTimeWindow?: string  // hours within 10% of peak rain
  peakAqi?: number
  peakAqiTime?: string
  iconDescriptor?: string  // BOM icon descriptor for weather icon
}

interface TodayConditionsProps {
  data: {
    wbgt: number
    temperature: number
    humidity: number
    wind_speed_ms: number
    solar_radiation: number
    cloud_cover: number
    dew_point: number
    uv_index?: number
    air_quality?: number
    timestamp?: string
    localTimestamp?: string
    weather_source?: string
    solar_source?: string
    solar_site?: string
    station?: string
    station_name?: string
  }
  forecastSummary?: DaySummary
  tomorrowSummary?: DaySummary
  wbgtRange?: { min: number; max: number } | null
  multiModelEnabled?: boolean
  worstDailyAqi?: number
  worstDailyAqiTime?: string
}

// Australian Air Quality Index categories (NEPM standards)
const getAqCategory = (aqi: number) => {
  if (aqi <= 33) return "Very Good"
  if (aqi <= 66) return "Good"
  if (aqi <= 99) return "Fair"
  if (aqi <= 149) return "Poor"
  return "Very Poor"
}

// Weather icon from BOM icon descriptor (for forecasts)
const getWeatherIconFromDescriptor = (descriptor?: string, size: string = "h-12 w-12") => {
  if (!descriptor) return <Sun className={`${size} text-yellow-500`} />
  const d = descriptor.toLowerCase()
  if (d.includes("storm") || d.includes("thunder")) return <CloudLightning className={`${size} text-purple-500`} />
  if (d.includes("rain") || d.includes("shower")) return <CloudRain className={`${size} text-blue-500`} />
  if (d.includes("snow") || d.includes("hail") || d.includes("frost")) return <CloudSnow className={`${size} text-blue-300`} />
  if (d.includes("wind") || d.includes("dust")) return <Wind className={`${size} text-gray-500`} />
  if (d.includes("overcast") || d.includes("cloudy")) return <Cloud className={`${size} text-gray-400`} />
  if (d.includes("partly") || d.includes("cloud")) return <CloudSun className={`${size} text-yellow-500`} />
  if (d.includes("hot") || d.includes("heat")) return <Thermometer className={`${size} text-red-500`} />
  return <Sun className={`${size} text-yellow-500`} />
}

/** Min or max temperature badge with the multi-model spread underneath when there is one */
function TempBadge({
  label,
  value,
  range,
  showRange,
}: {
  label: string
  value: number
  range?: { min: number; max: number }
  showRange?: boolean
}) {
  return (
    <div className="text-center">
      <span
        className={`inline-block rounded border border-gray-200 bg-muted px-2 py-1 text-sm font-medium ${getTemperatureTextColor(value)}`}
        aria-label={`${label} ${fmt(value)} degrees`}
      >
        {fmt(value)}°
      </span>
      {showRange && range && (
        <div className="mt-0.5 text-[11px] text-gray-600">
          ({fmt(range.min)}-{fmt(range.max)})
        </div>
      )}
    </div>
  )
}

/** Rain and peak-AQI rows; renders nothing (no rule, no gap) when neither applies */
function SecondaryMetrics({
  rainChance,
  rainTimeWindow,
  aqi,
  aqiTime,
  className,
}: {
  rainChance?: number
  rainTimeWindow?: string
  aqi?: number
  aqiTime?: string
  className: string
}) {
  const showRain = isNum(rainChance) && rainChance > 25
  const showAqi = isNum(aqi) && aqi > 66
  if (!showRain && !showAqi) return null

  return (
    <div className={className}>
      {showRain && (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CloudRain className="h-4 w-4 text-blue-500" />
            <span className="text-sm text-gray-600">Rain</span>
          </div>
          <span className={`text-sm font-medium ${RAIN_TEXT_CLASS}`}>
            {roundToNearest5(rainChance)}%{rainTimeWindow && ` · ${rainTimeWindow}`}
          </span>
        </div>
      )}
      {showAqi && (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-gray-500" />
            <span className="text-sm text-gray-600">Peak AQI</span>
          </div>
          <span className={`text-sm font-medium ${getAqiTextColor(aqi)}`}>
            {Math.round(aqi)} {getAqCategory(aqi)}
            {aqiTime && ` · ${aqiTime}`}
          </span>
        </div>
      )}
    </div>
  )
}

export function TodayConditions({ data, forecastSummary, tomorrowSummary, wbgtRange, multiModelEnabled, worstDailyAqi, worstDailyAqiTime }: TodayConditionsProps) {
  const zone = getWBGTZone(data.wbgt)
  const zoneColors = getWBGTZoneColor(zone)
  const zoneText = { color: zoneColors.text }

  const timestamp = data.timestamp || data.localTimestamp
  const updatedAt = timestamp ? parseApiDate(timestamp) : null

  const weatherSource = getWeatherSourceShortLabel(data.weather_source, data.station_name || data.station)
  const solarSource = getSolarSourceShortLabel(data.solar_source, data.solar_site)
  const sourceLine = weatherSource === "Forecast" && solarSource === "Forecast" ? "Forecast" : `${weatherSource} – ${solarSource}`

  const windKmh = isNum(data.wind_speed_ms) ? msToKmh(data.wind_speed_ms) : undefined

  // Weather icon based on cloud cover (for current conditions)
  const getWeatherIcon = () => {
    if (data.cloud_cover > 80) return <Cloud className="h-12 w-12 text-gray-500" />
    if (data.cloud_cover > 40) return <CloudSun className="h-12 w-12 text-yellow-500" />
    return <Sun className="h-12 w-12 text-yellow-500" />
  }

  // Format WBGT with range if multimodel is enabled
  const formatWbgt = () => {
    const mainValue = fmt(data.wbgt, 1)
    if (multiModelEnabled && wbgtRange) {
      return (
        <span>
          {mainValue}°
          <span className="ml-1 text-2xl">
            ({fmt(wbgtRange.min, 1)}-{fmt(wbgtRange.max, 1)})
          </span>
        </span>
      )
    }
    return <span>{mainValue}°</span>
  }

  const labelClass = "text-[11px] uppercase tracking-wide text-gray-600"

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="grid gap-0 md:grid-cols-2">
        {/* Left: Current Conditions */}
        <div className="p-6" style={{ backgroundColor: zoneColors.bg }}>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <span className="text-lg font-semibold" style={zoneText}>
              Now
            </span>
            <div className="min-w-0 text-right text-xs" style={zoneText}>
              {updatedAt && <div>UPDATED {formatTime(updatedAt)} {getTimeZoneAbbr(updatedAt)}</div>}
              <div className="mt-0.5 break-words">SOURCE: {sourceLine}</div>
            </div>
          </div>

          {/* WBGT Hero */}
          <div className="mb-4">
            <div className="text-6xl font-bold tracking-tight" style={zoneText}>
              {formatWbgt()}
            </div>
            <div className="text-lg font-semibold" style={zoneText}>
              {zone.label}
            </div>
            <div className="text-sm font-medium" style={zoneText}>
              {/* wbgtRange is only passed when the card shows the averaged forecast, not an observation */}
              WBGT{multiModelEnabled && wbgtRange && <span className="ml-1 text-xs">(multi-model forecast)</span>}
            </div>
            <div className="mt-1 flex items-center gap-2" style={zoneText}>
              <span>→</span>
              <span className="text-lg font-semibold">{fmt(data.temperature, 1)}°C</span>
              <span className="text-sm">Temp</span>
            </div>
          </div>

          {/* Metrics Grid: on a white surface so the metric colours keep their contrast */}
          <div className="grid grid-cols-2 gap-4 rounded-lg bg-white p-4">
            <div>
              <div className={labelClass}>Humidity</div>
              <div className="text-lg font-semibold text-gray-800">{fmt(data.humidity)}{isNum(data.humidity) && "%"}</div>
            </div>
            <div>
              <div className={labelClass}>Dew Point</div>
              <div className={`text-lg font-semibold ${isNum(data.dew_point) ? getDewPointTextColor(data.dew_point) : "text-gray-800"}`}>
                {fmt(data.dew_point, 1)}{isNum(data.dew_point) && "°C"}
              </div>
            </div>
            <div>
              <div className={labelClass}>Wind</div>
              <div className={`text-lg font-semibold ${windKmh !== undefined ? getWindSpeedTextColor(windKmh) : "text-gray-800"}`}>
                {fmt(windKmh)}{windKmh !== undefined && " km/h"}
              </div>
            </div>
            <div>
              <div className={labelClass}>Cloud Cover</div>
              <div className="text-lg font-semibold text-gray-800">{fmt(data.cloud_cover)}{isNum(data.cloud_cover) && "%"}</div>
            </div>
            <div>
              <div className={labelClass}>Solar Radiation</div>
              <div className={`text-lg font-semibold ${isNum(data.solar_radiation) ? getSolarRadiationTextColor(data.solar_radiation) : "text-gray-800"}`}>
                {fmt(data.solar_radiation)}{isNum(data.solar_radiation) && " W/m²"}
              </div>
            </div>
            <div>
              <div className={labelClass}>UV</div>
              <div className={`text-lg font-semibold ${isNum(data.uv_index) ? getUvIndexTextColor(data.uv_index) : "text-gray-800"}`}>
                {isNum(data.uv_index) ? `${Math.round(data.uv_index)} ${getUvCategory(data.uv_index)}` : "–"}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Today Summary */}
        <div className="border-l border-gray-100 bg-white p-6">
          <div className="mb-4 flex items-start justify-between">
            <div className="flex items-center gap-3">
              {forecastSummary?.iconDescriptor ? getWeatherIconFromDescriptor(forecastSummary.iconDescriptor) : getWeatherIcon()}
              <div>
                <div className="text-lg font-semibold text-gray-800">Today</div>
                {forecastSummary && (
                  <div className="text-sm text-gray-600">{getWBGTZone(forecastSummary.maxWbgt).label}</div>
                )}
              </div>
            </div>
            {forecastSummary && (
              <div className="flex gap-2">
                <TempBadge label="Minimum" value={forecastSummary.minTemp} range={forecastSummary.minTempRange} showRange={multiModelEnabled} />
                <TempBadge label="Maximum" value={forecastSummary.maxTemp} range={forecastSummary.maxTempRange} showRange={multiModelEnabled} />
              </div>
            )}
          </div>

          {forecastSummary && (
            <div className="mb-4">
              <p className="text-sm text-gray-600">
                Peak WBGT <span className={`font-semibold ${getWbgtTextColor(forecastSummary.maxWbgt)}`}>{fmt(forecastSummary.maxWbgt)}°</span>
                {forecastSummary.maxWbgtTimeWindow && <span> · {forecastSummary.maxWbgtTimeWindow}</span>}
              </p>
              <p className="mt-1 text-xs text-gray-600">Observed to now, forecast after</p>
            </div>
          )}

          <SecondaryMetrics
            rainChance={forecastSummary?.rainChance}
            rainTimeWindow={forecastSummary?.rainTimeWindow}
            aqi={worstDailyAqi}
            aqiTime={worstDailyAqiTime}
            className="space-y-3 border-t border-gray-100 pt-4"
          />

          {/* Tomorrow Section */}
          {tomorrowSummary && (
            <div className="mt-4 border-t border-gray-200 pt-4">
              <div className="mb-3 flex items-start justify-between">
                <div className="flex items-center gap-3">
                  {getWeatherIconFromDescriptor(tomorrowSummary.iconDescriptor, "h-10 w-10")}
                  <div>
                    <div className="text-lg font-semibold text-gray-800">Tomorrow</div>
                    <div className="text-sm text-gray-600">
                      Peak WBGT <span className={`font-semibold ${getWbgtTextColor(tomorrowSummary.maxWbgt)}`}>{fmt(tomorrowSummary.maxWbgt)}°</span>
                      {tomorrowSummary.maxWbgtTimeWindow && <span> · {tomorrowSummary.maxWbgtTimeWindow}</span>}
                    </div>
                    <div className="mt-0.5 text-xs text-gray-600">Forecast</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <TempBadge label="Minimum" value={tomorrowSummary.minTemp} range={tomorrowSummary.minTempRange} showRange={multiModelEnabled} />
                  <TempBadge label="Maximum" value={tomorrowSummary.maxTemp} range={tomorrowSummary.maxTempRange} showRange={multiModelEnabled} />
                </div>
              </div>
              <SecondaryMetrics
                rainChance={tomorrowSummary.rainChance}
                rainTimeWindow={tomorrowSummary.rainTimeWindow}
                aqi={tomorrowSummary.peakAqi}
                aqiTime={tomorrowSummary.peakAqiTime}
                className="space-y-2"
              />
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
