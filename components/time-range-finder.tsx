"use client"

import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import type { WeatherForecast } from "@/lib/types"
import { CheckCircle, XCircle } from "lucide-react"
import { formatDayLabel, formatTimeRange, parseApiDate } from "@/lib/utils"
import { WBGT_ZONES, getWBGTZone, getWBGTZoneColor, msToKmh } from "@/lib/weather-utils"

interface TimeRangeFinderProps {
  data: WeatherForecast[]
}

interface ScoredHour {
  hour: WeatherForecast
  index: number
  score: number
}

interface TimeWindow {
  start: Date
  end: Date
  wbgt: number[]
  temp: number[]
  solar: number[]
  rain: number[]
  wind: number[]
  wbgtMax: number
  score: number
}

const MAX_WINDOWS = 2
/** WBGT zone level from which an hour is listed under "Times to Avoid" (23 °C) */
const AVOID_LEVEL = 2

const isNum = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v)

function scoreHour(hour: WeatherForecast): number {
  let score = 100

  // Primary scoring based on WBGT performance zones
  if (hour.wbgt < 20) score += 30
  else if (hour.wbgt < 23) score += 15
  else if (hour.wbgt < 26) score -= 10
  else if (hour.wbgt < 29) score -= 25
  else score -= 40

  if (hour.temperature < 15) score += 5
  else if (hour.temperature > 25) score -= 5

  const uv = hour.uv_index ?? 0
  if (uv > 8) score -= 10
  else if (uv > 6) score -= 5
  else if (uv > 3) score -= 2

  if (hour.rain_chance > 50) score -= 15
  else if (hour.rain_chance > 30) score -= 5

  return Math.max(0, score)
}

/**
 * Builds up to two windows of up to two consecutive hours from the candidates, best-first
 * by `order`, skipping hours in `blocked`. Returns them chronologically, with the hours used.
 */
function buildWindows(
  candidates: ScoredHour[],
  order: "best" | "worst",
  blocked: Set<number> = new Set()
): { windows: TimeWindow[]; used: Set<number> } {
  const available = candidates.filter(c => !blocked.has(c.index))
  const byIndex = new Map(available.map(c => [c.index, c]))
  const sorted = [...available].sort((a, b) => (order === "best" ? b.score - a.score : a.score - b.score))

  const used = new Set<number>()
  const windows: TimeWindow[] = []

  for (const candidate of sorted) {
    if (windows.length >= MAX_WINDOWS) break
    if (used.has(candidate.index)) continue

    const members = [candidate]
    const next = byIndex.get(candidate.index + 1)
    const prev = byIndex.get(candidate.index - 1)
    if (next && !used.has(next.index)) members.push(next)
    else if (prev && !used.has(prev.index)) members.unshift(prev)
    members.forEach(m => used.add(m.index))

    const hours = members.map(m => m.hour)
    const start = parseApiDate(hours[0].localTimestamp)
    const end = parseApiDate(hours[hours.length - 1].localTimestamp)
    end.setHours(end.getHours() + 1) // End is exclusive

    const wbgt = hours.map(h => h.wbgt).filter(isNum)
    windows.push({
      start,
      end,
      wbgt,
      temp: hours.map(h => h.temperature).filter(isNum),
      solar: hours.map(h => h.solar_radiation).filter(isNum),
      rain: hours.map(h => h.rain_chance).filter(isNum),
      wind: hours.map(h => msToKmh(h.wind_speed_ms)).filter(isNum),
      wbgtMax: wbgt.length > 0 ? Math.max(...wbgt) : NaN,
      score: members.reduce((sum, m) => sum + m.score, 0) / members.length,
    })
  }

  windows.sort((a, b) => a.start.getTime() - b.start.getTime())
  return { windows, used }
}

/** "24" for a flat range, "22-24" otherwise; "–" when there is no data */
function formatRange(values: number[], suffix: string): string {
  if (values.length === 0) return "–"
  const lo = Math.round(Math.min(...values))
  const hi = Math.round(Math.max(...values))
  return lo === hi ? `${lo}${suffix}` : `${lo}-${hi}${suffix}`
}

function RangeCard({ window, isBest }: { window: TimeWindow; isBest: boolean }) {
  const zone = getWBGTZone(window.wbgtMax)
  const zoneColors = getWBGTZoneColor(zone)
  const colors = isBest
    ? { bg: "bg-green-50", border: "border-green-200", text: "text-green-800" }
    : { bg: "bg-red-50", border: "border-red-200", text: "text-red-800" }

  return (
    <div className={`rounded-lg border ${colors.border} ${colors.bg} p-3`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className={`font-semibold ${colors.text}`}>
          {formatDayLabel(window.start)} {formatTimeRange(window.start, window.end)}
        </div>
        {isNum(window.wbgtMax) && (
          <span
            className="rounded-full px-2 py-0.5 text-xs font-medium"
            style={{ backgroundColor: zoneColors.bg, color: zoneColors.text }}
          >
            {zone.label}
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <div className="text-gray-600">
          WBGT <span className="font-medium text-gray-900">{formatRange(window.wbgt, "°")}</span>
        </div>
        <div className="text-gray-600">
          Temp <span className="font-medium text-gray-900">{formatRange(window.temp, "°")}</span>
        </div>
        <div className="text-gray-600">
          Solar <span className="font-medium text-gray-900">{formatRange(window.solar, " W/m²")}</span>
        </div>
        <div className="text-gray-600">
          Rain <span className="font-medium text-gray-900">{formatRange(window.rain, "%")}</span>
        </div>
        <div className="col-span-2 text-gray-600">
          Wind <span className="font-medium text-gray-900">{formatRange(window.wind, " km/h")}</span>
        </div>
      </div>
    </div>
  )
}

export function TimeRangeFinder({ data }: TimeRangeFinderProps) {
  const hours: ScoredHour[] = data.map((hour, index) => ({ hour, index, score: scoreHour(hour) }))

  // Best times: daytime hours only (6 AM to 10 PM)
  const daytime = hours.filter(({ hour }) => {
    const h = parseApiDate(hour.localTimestamp).getHours()
    return h >= 6 && h < 22 && isNum(hour.wbgt)
  })
  const best = buildWindows(daytime, "best")

  // Times to avoid: only hours from AVOID_LEVEL up, and never an hour already recommended
  const hot = hours.filter(({ hour }) => isNum(hour.wbgt) && getWBGTZone(hour.wbgt).level >= AVOID_LEVEL)
  const avoid = buildWindows(hot, "worst", best.used)

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Best Times */}
      <Card className="border-green-200">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base text-green-800">
            <CheckCircle className="h-4 w-4" />
            Best Times
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {best.windows.length > 0 ? (
            best.windows.map(w => <RangeCard key={w.start.getTime()} window={w} isBest />)
          ) : (
            <p className="text-sm text-muted-foreground">No suitable times found</p>
          )}
        </CardContent>
      </Card>

      {/* Times to Avoid */}
      <Card className="border-red-200">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base text-red-800">
            <XCircle className="h-4 w-4" />
            Times to Avoid
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {avoid.windows.length > 0 ? (
            avoid.windows.map(w => <RangeCard key={w.start.getTime()} window={w} isBest={false} />)
          ) : (
            <p className="text-sm text-muted-foreground">No hours at {WBGT_ZONES[AVOID_LEVEL].min}° WBGT or above in the next {data.length} hours</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
