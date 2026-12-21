"use client"

import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import { cn, formatShortDate, formatTime, parseApiDate } from "@/lib/utils"
import {
  getWbgtTextColor,
  getSolarRadiationTextColor,
  getCloudCoverTextColor,
  getDewPointTextColor,
  getUvIndexTextColor,
  getAqiTextColor,
  getWindSpeedTextColor,
  getTemperatureTextColor,
  msToKmh,
  RAIN_TEXT_CLASS,
} from "@/lib/weather-utils"
import type { ModelWbgtSeries } from "@/hooks/use-forecast-series"
import { Cloud, Sun, CloudRain, CloudSun, CloudLightning, Moon, CloudMoon, ChevronRight } from "lucide-react"
import { useId, useState } from "react"

interface HourlyData {
  localTimestamp: string
  temperature: number
  wbgt: number
  solar_radiation: number
  dew_point: number
  rain_chance: number
  wind_speed_ms: number
  cloud_cover: number
  humidity?: number
  uv_index?: number
  air_quality?: number
}

interface MetricRange {
  min: number
  max: number
}

interface HourlyRanges {
  wbgt?: MetricRange[]
  temperature?: MetricRange[]
  humidity?: MetricRange[]
  wind_speed?: MetricRange[]
  rain_chance?: MetricRange[]
  cloud_cover?: MetricRange[]
}

interface HourlyStripProps {
  data: HourlyData[]
  maxHours?: number
  ranges?: HourlyRanges | null
  /** Each model's own WBGT, aligned with data; more than one entry enables the expandable rows */
  modelWbgt?: ModelWbgtSeries[]
  multiModelEnabled?: boolean
  /** Column 0 holds a measured observation rather than a forecast */
  observedNow?: boolean
}

const isNum = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v)

/** Fixed-decimal number, or an en dash when missing */
const show = (v: number | null | undefined, decimals = 0) => (isNum(v) ? v.toFixed(decimals) : "–")

/** "BOM ACCESS" -> "BOM", "ECMWF" -> "ECMWF" */
const shortModelLabel = (series: ModelWbgtSeries) => (series.label || series.model).split(/[\s_]/)[0].toUpperCase()

// Row heights are shared by the label column and the data columns (separate flex columns)
const ROW_SHORT = "h-7"
const ROW_TALL = "h-10"
const HEADER_ROW = "h-10"
const LABEL_COL = "w-16"
const DATA_COL = "w-16"
const DATA_COL_REM = 4

export function HourlyStrip({ data, maxHours = 48, ranges, modelWbgt = [], multiModelEnabled, observedNow }: HourlyStripProps) {
  const displayData = data.slice(0, maxHours)
  const [expanded, setExpanded] = useState(false)
  const modelRowsId = useId()

  const showModelRows = Boolean(multiModelEnabled) && modelWbgt.length > 1
  const modelRowsOpen = showModelRows && expanded

  // Range rows are taller when multimodel is enabled to fit the spread
  const rangeRows = multiModelEnabled ? ["temp", "wbgt", "humidity", "wind", "rain", "cloud"] : []
  const rowHeight = (key: string) => (rangeRows.includes(key) ? ROW_TALL : ROW_SHORT)

  // The NOW column holds one measured value, so it has no model spread
  const hasSpread = (index: number) => Boolean(multiModelEnabled) && !(observedNow && index === 0)

  const formatWithRange = (value: number | undefined, rangeArr: MetricRange[] | undefined, index: number, unit = "", decimals = 0) => {
    const main = isNum(value) ? `${value.toFixed(decimals)}${unit}` : "–"
    const range = hasSpread(index) ? rangeArr?.[index] : undefined
    // Models that agree to the displayed precision have no spread worth showing ("17° (17-17)")
    if (range && isNum(range.min) && isNum(range.max) && range.min.toFixed(decimals) !== range.max.toFixed(decimals)) {
      return (
        <div className="flex flex-col items-center leading-tight">
          <span>{main}</span>
          <span className="text-[11px] font-normal text-gray-600">({range.min.toFixed(decimals)}-{range.max.toFixed(decimals)})</span>
        </div>
      )
    }
    return <span>{main}</span>
  }

  const getWeatherIcon = (hour: HourlyData, hourNum: number) => {
    const isNight = hourNum >= 19 || hourNum < 6
    const iconClass = "h-6 w-6"

    if (hour.rain_chance > 60) return <CloudRain className={`${iconClass} text-blue-500`} />
    if (hour.rain_chance > 30) return <CloudLightning className={`${iconClass} text-gray-500`} />
    if (hour.cloud_cover > 80) {
      return isNight
        ? <CloudMoon className={`${iconClass} text-gray-400`} />
        : <Cloud className={`${iconClass} text-gray-400`} />
    }
    if (hour.cloud_cover > 40) {
      return isNight
        ? <CloudMoon className={`${iconClass} text-gray-400`} />
        : <CloudSun className={`${iconClass} text-yellow-500`} />
    }
    return isNight
      ? <Moon className={`${iconClass} text-indigo-400`} />
      : <Sun className={`${iconClass} text-yellow-500`} />
  }

  // Order: WBGT, Temp, SR, Cloud, DP, RH, Wind, Rain %, UV, AQI
  const rowLabels = [
    { key: "icon", label: "" },
    { key: "wbgt", label: "WBGT" },
    { key: "temp", label: "°C" },
    { key: "sr", label: "SR" },
    { key: "cloud", label: "Cloud" },
    { key: "dp", label: "DP" },
    { key: "humidity", label: "RH%" },
    { key: "wind", label: "km/h" },
    { key: "rain", label: "Rain %" },
    { key: "uv", label: "UV" },
    { key: "aqi", label: "AQI" },
  ]

  // Group hours by date for the date header row
  const dayGroups: { date: string; label: string; count: number }[] = []
  displayData.forEach(hour => {
    const date = parseApiDate(hour.localTimestamp)
    const key = date.toDateString()
    const last = dayGroups[dayGroups.length - 1]
    if (last && last.date === key) {
      last.count++
    } else {
      dayGroups.push({ date: key, label: formatShortDate(date), count: 1 })
    }
  })

  // Opaque, sticky cell for the label column
  const stickyLabel = "sticky left-0 z-10 flex-shrink-0 border-r border-gray-200 bg-gray-50"
  const labelText = "text-[11px] font-medium text-gray-600"

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">Forecast</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <div className="min-w-max">
            {/* Date header row */}
            <div className="flex">
              <div className={cn(stickyLabel, LABEL_COL, "h-6 bg-gray-100")} />
              {dayGroups.map(group => (
                <div
                  key={group.date}
                  className="flex h-6 flex-shrink-0 items-center border-r border-gray-200 bg-gray-100 last:border-r-0"
                  style={{ width: `${group.count * DATA_COL_REM}rem` }}
                >
                  {/* Stays just right of the label column while its day is on screen */}
                  <span className="sticky px-2 text-xs font-semibold whitespace-nowrap text-gray-700" style={{ left: `${DATA_COL_REM}rem` }}>
                    {group.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Row labels on the left, then data columns */}
            <div className="flex">
              {/* Labels column */}
              <div className={cn(stickyLabel, LABEL_COL, "border-gray-100")}>
                <div className={cn(HEADER_ROW, "border-b border-gray-100")} />
                {rowLabels.map(row => (
                  <div key={row.key}>
                    {row.key === "wbgt" && showModelRows ? (
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={modelRowsId}
                        onClick={() => setExpanded(v => !v)}
                        className={cn(
                          rowHeight(row.key),
                          labelText,
                          "flex w-full items-center justify-center gap-0.5 hover:bg-gray-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-600"
                        )}
                      >
                        <ChevronRight className={cn("h-3 w-3 shrink-0 transition-transform", expanded && "rotate-90")} aria-hidden="true" />
                        {row.label}
                      </button>
                    ) : (
                      <div className={cn(rowHeight(row.key), labelText, "flex items-center justify-center")}>{row.label}</div>
                    )}
                    {row.key === "wbgt" && (
                      <div id={modelRowsId}>
                        {modelRowsOpen &&
                          modelWbgt.map(series => (
                            <div key={series.model} className={cn(ROW_SHORT, labelText, "flex items-center justify-center gap-1")}>
                              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: series.color }} aria-hidden="true" />
                              {shortModelLabel(series)}
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Data columns */}
              {displayData.map((hour, index) => {
                const date = parseApiDate(hour.localTimestamp)
                const hourNum = date.getHours()
                const isObservedNow = Boolean(observedNow) && index === 0
                const windKmh = isNum(hour.wind_speed_ms) ? msToKmh(hour.wind_speed_ms) : undefined

                return (
                  <div
                    key={hour.localTimestamp}
                    className={cn(DATA_COL, "flex-shrink-0 border-r border-gray-50 text-center last:border-r-0")}
                  >
                    {/* Hour label */}
                    <div className={cn(HEADER_ROW, "flex flex-col items-center justify-center border-b border-gray-100 bg-gray-50 text-xs font-semibold whitespace-nowrap text-gray-700")}>
                      {index === 0 ? (
                        <>
                          <span className="leading-tight">NOW</span>
                          {isObservedNow && <span className="text-[11px] leading-tight font-normal text-gray-600">Observed</span>}
                        </>
                      ) : (
                        formatTime(date)
                      )}
                    </div>

                    {/* Weather icon */}
                    <div className={cn(ROW_SHORT, "flex items-center justify-center")}>
                      {getWeatherIcon(hour, hourNum)}
                    </div>

                    {/* WBGT (averaged across models, with its spread) */}
                    <div className={cn(rowHeight("wbgt"), "flex items-center justify-center text-sm font-semibold", getWbgtTextColor(hour.wbgt))}>
                      {formatWithRange(hour.wbgt, ranges?.wbgt, index, "°")}
                    </div>

                    {/* Per-model WBGT */}
                    {modelRowsOpen && (
                      <div>
                        {modelWbgt.map(series => {
                          const value = series.values[index]
                          return (
                            <div
                              key={series.model}
                              className={cn(
                                ROW_SHORT,
                                "flex items-center justify-center bg-gray-50 text-xs font-semibold",
                                isNum(value) ? getWbgtTextColor(value) : "text-gray-600"
                              )}
                            >
                              {isNum(value) ? `${Math.round(value)}°` : "–"}
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* Temperature */}
                    <div className={cn(rowHeight("temp"), "flex items-center justify-center text-sm font-semibold", getTemperatureTextColor(hour.temperature))}>
                      {formatWithRange(hour.temperature, ranges?.temperature, index, "°")}
                    </div>

                    {/* Solar Radiation */}
                    <div className={cn(ROW_SHORT, "flex items-center justify-center text-xs", getSolarRadiationTextColor(hour.solar_radiation))}>
                      {show(hour.solar_radiation)}
                    </div>

                    {/* Cloud Cover */}
                    <div className={cn(rowHeight("cloud"), "flex items-center justify-center text-xs", getCloudCoverTextColor(hour.cloud_cover))}>
                      {formatWithRange(hour.cloud_cover, ranges?.cloud_cover, index, "%")}
                    </div>

                    {/* Dew Point */}
                    <div className={cn(ROW_SHORT, "flex items-center justify-center text-xs", getDewPointTextColor(hour.dew_point))}>
                      {isNum(hour.dew_point) ? `${hour.dew_point.toFixed(0)}°` : "–"}
                    </div>

                    {/* Humidity */}
                    <div className={cn(rowHeight("humidity"), "flex items-center justify-center text-xs text-gray-600")}>
                      {formatWithRange(hour.humidity, ranges?.humidity, index, "%")}
                    </div>

                    {/* Wind Speed (km/h) */}
                    <div className={cn(rowHeight("wind"), "flex items-center justify-center text-xs", getWindSpeedTextColor(windKmh ?? 0))}>
                      {formatWithRange(windKmh, ranges?.wind_speed, index)}
                    </div>

                    {/* Rain Chance */}
                    <div className={cn(rowHeight("rain"), "flex items-center justify-center text-xs", RAIN_TEXT_CLASS)}>
                      {formatWithRange(hour.rain_chance, ranges?.rain_chance, index, "%")}
                    </div>

                    {/* UV Index */}
                    <div className={cn(ROW_SHORT, "flex items-center justify-center text-xs", getUvIndexTextColor(hour.uv_index ?? 0))}>
                      {show(hour.uv_index)}
                    </div>

                    {/* Air Quality Index */}
                    <div className={cn(ROW_SHORT, "flex items-center justify-center text-xs", getAqiTextColor(hour.air_quality))}>
                      {show(hour.air_quality)}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
