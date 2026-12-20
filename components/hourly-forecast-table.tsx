"use client"

import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import type { WeatherForecast } from "@/lib/types"
import {
  RAIN_TEXT_CLASS,
  getWbgtTextColor,
  getWbgtZoneDotColor,
  getTemperatureTextColor,
  getSolarRadiationTextColor,
  getDewPointTextColor,
  getUvIndexTextColor,
  getWindSpeedTextColor,
  getCloudCoverTextColor,
  msToKmh,
} from "@/lib/weather-utils"
import { cn, formatShortDate, formatTime, parseApiDate } from "@/lib/utils"
import type { ForecastRanges, MetricRange } from "@/hooks/use-forecast-series"

interface HourlyForecastTableProps {
  data: WeatherForecast[]
  title?: string
  /** Show every Nth hour of `data` */
  intervalHours?: number
  /** Per-hour model spread, aligned with `data` (the hook's `ranges`); null for a single model */
  ranges?: ForecastRanges | null
}

const isNum = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v)

/** Whole number, or "–" when missing */
const fmt = (v: number | null | undefined) => (isNum(v) ? v.toFixed(0) : "–")

/** Value with the model spread beneath it in muted 11px text when there is one */
function Value({ value, range }: { value: number | null | undefined; range?: MetricRange }) {
  const showRange = isNum(value) && range && isNum(range.min) && isNum(range.max) && fmt(range.min) !== fmt(range.max)
  return (
    <>
      {fmt(value)}
      {showRange && (
        <span className="ml-1 text-[11px] font-normal text-muted-foreground">
          ({fmt(range.min)}-{fmt(range.max)})
        </span>
      )}
    </>
  )
}

const HEADERS = ["WBGT °C", "Temp °C", "Humidity %", "Dew pt °C", "Wind km/h", "Solar W/m²", "Cloud %", "UV", "Rain %"]

export function HourlyForecastTable({ data, title = "Detailed Forecast", intervalHours = 1, ranges }: HourlyForecastTableProps) {
  // Keep each row's index in the full hourly series so its range stays aligned
  const rows = data
    .map((hour, hourIndex) => ({ hour, hourIndex }))
    .filter(({ hourIndex }) => hourIndex % intervalHours === 0)

  let lastDay = ""

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="sticky left-0 z-10 min-w-[88px] bg-muted p-2 text-left text-xs font-medium">Time</th>
                {HEADERS.map(header => (
                  <th key={header} className="whitespace-nowrap bg-muted p-2 text-left text-xs font-medium">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ hour, hourIndex }, rowIndex) => {
                const wbgt = hour.wbgt
                const windKmh = msToKmh(hour.wind_speed_ms)

                const day = parseApiDate(hour.localTimestamp).toDateString()
                const dayChanged = day !== lastDay
                const isDayBoundary = dayChanged && rowIndex > 0
                lastDay = day

                return (
                  <tr
                    key={hourIndex}
                    className={cn("border-b border-border/50 hover:bg-muted/30", isDayBoundary && "border-t-2 border-t-gray-300")}
                  >
                    <td className="sticky left-0 z-10 min-w-[88px] whitespace-nowrap bg-background p-2">
                      {dayChanged && (
                        <div className="text-[11px] text-muted-foreground">{formatShortDate(hour.localTimestamp)}</div>
                      )}
                      <div className="text-xs font-medium">{formatTime(hour.localTimestamp)}</div>
                    </td>
                    <td className="p-2">
                      <div className="flex items-center gap-1">
                        {isNum(wbgt) && (
                          <span
                            className="inline-block h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: getWbgtZoneDotColor(wbgt) }}
                          />
                        )}
                        <span className={cn("whitespace-nowrap text-xs font-medium", isNum(wbgt) && getWbgtTextColor(wbgt))}>
                          <Value value={wbgt} range={ranges?.wbgt[hourIndex]} />
                        </span>
                      </div>
                    </td>
                    <td className={cn("p-2 text-xs", isNum(hour.temperature) && getTemperatureTextColor(hour.temperature))}>
                      {fmt(hour.temperature)}
                    </td>
                    <td className="p-2 text-xs">{fmt(hour.humidity)}</td>
                    <td className={cn("p-2 text-xs", isNum(hour.dew_point) && getDewPointTextColor(hour.dew_point))}>
                      {fmt(hour.dew_point)}
                    </td>
                    <td className={cn("p-2 text-xs", isNum(windKmh) && getWindSpeedTextColor(windKmh))}>{fmt(windKmh)}</td>
                    <td className={cn("p-2 text-xs", isNum(hour.solar_radiation) && getSolarRadiationTextColor(hour.solar_radiation))}>
                      {fmt(hour.solar_radiation)}
                    </td>
                    <td className={cn("whitespace-nowrap p-2 text-xs", isNum(hour.cloud_cover) && getCloudCoverTextColor(hour.cloud_cover))}>
                      <Value value={hour.cloud_cover} range={ranges?.cloud_cover[hourIndex]} />
                    </td>
                    <td className={cn("p-2 text-xs", isNum(hour.uv_index) && getUvIndexTextColor(hour.uv_index))}>
                      {fmt(hour.uv_index)}
                    </td>
                    <td className={cn("whitespace-nowrap p-2 text-xs", RAIN_TEXT_CLASS)}>
                      <Value value={hour.rain_chance} range={ranges?.rain_chance[hourIndex]} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
