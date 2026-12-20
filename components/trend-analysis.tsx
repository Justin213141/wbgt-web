"use client"

import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import type { WeatherObservation } from "@/lib/types"
import { TrendingUp, TrendingDown, Minus, Activity } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts"
import { cn, formatTime, parseApiDate } from "@/lib/utils"
import {
  getWbgtTextColor,
  getTemperatureTextColor,
  getWindSpeedTextColor,
  msToKmh,
} from "@/lib/weather-utils"

interface TrendAnalysisProps {
  data: WeatherObservation[]
}

type Direction = "up" | "down" | "steady"

const obsDate = (o: WeatherObservation) => parseApiDate(o.timestamp || o.localTimestamp)

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v)

interface TrendMetric {
  label: string
  unit: string
  /** Unit used for the delta (percentage points for humidity) */
  deltaUnit: string
  /** Delta below this is reported as steady */
  threshold: number
  values: (number | null)[]
  valueClass: (current: number) => string
  /** Icon colours for rising / falling */
  upClass: string
  downClass: string
  color: string
}

export function TrendAnalysis({ data }: TrendAnalysisProps) {
  // Data arrives newest-first; work in chronological order from here on
  const chrono = [...data].sort((a, b) => obsDate(a).getTime() - obsDate(b).getTime())

  const sinceLabel = chrono.length > 0 ? formatTime(obsDate(chrono[0])) : ""

  const metrics: TrendMetric[] = [
    {
      label: "WBGT",
      unit: "°C",
      deltaUnit: "°C",
      threshold: 0.3,
      values: chrono.map((d) => (isNum(d.wbgt) ? d.wbgt : null)),
      valueClass: getWbgtTextColor,
      upClass: "text-red-700",
      downClass: "text-green-700",
      color: "#ef4444",
    },
    {
      label: "Temperature",
      unit: "°C",
      deltaUnit: "°C",
      threshold: 0.3,
      values: chrono.map((d) => (isNum(d.temperature) ? d.temperature : null)),
      valueClass: getTemperatureTextColor,
      upClass: "text-red-700",
      downClass: "text-green-700",
      color: "#f97316",
    },
    {
      label: "Humidity",
      unit: "%",
      deltaUnit: "pts",
      threshold: 2,
      values: chrono.map((d) => (isNum(d.humidity) ? d.humidity : null)),
      valueClass: () => "text-foreground",
      upClass: "text-gray-600",
      downClass: "text-gray-600",
      color: "#3b82f6",
    },
    {
      label: "Wind Speed",
      unit: "km/h",
      deltaUnit: "km/h",
      threshold: 1,
      values: chrono.map((d) => (isNum(d.wind_speed_ms) ? msToKmh(d.wind_speed_ms) : null)),
      valueClass: getWindSpeedTextColor,
      upClass: "text-gray-600",
      downClass: "text-gray-600",
      color: "#06b6d4",
    },
  ]

  const summarise = (m: TrendMetric) => {
    const present = m.values.filter(isNum)
    const current = m.values[m.values.length - 1]
    const first = present[0]
    if (!isNum(current) || present.length < 2) {
      return { current: isNum(current) ? current : null, direction: "steady" as Direction, delta: 0, hasTrend: false }
    }
    const delta = current - first
    const direction: Direction = Math.abs(delta) < m.threshold ? "steady" : delta > 0 ? "up" : "down"
    return { current, direction, delta, hasTrend: true }
  }

  const chartData = chrono.map((item) => ({
    time: formatTime(obsDate(item)),
    wbgt: isNum(item.wbgt) ? item.wbgt : null,
    temperature: isNum(item.temperature) ? item.temperature : null,
    humidity: isNum(item.humidity) ? item.humidity : null,
  }))

  // Whole-number, evenly spaced ticks so labels match their gridline positions
  const axisFor = (key: "wbgt" | "temperature" | "humidity", pad: number) => {
    const vals = chartData.map((d) => d[key]).filter(isNum)
    if (vals.length === 0) return { domain: [0, 1] as [number, number], ticks: [0, 1] }
    const lo = Math.floor(Math.min(...vals) - pad)
    const hi = Math.ceil(Math.max(...vals) + pad)
    const step = Math.max(1, Math.ceil((hi - lo) / 3))
    const ticks = [lo, lo + step, lo + 2 * step, lo + 3 * step]
    return { domain: [lo, lo + 3 * step] as [number, number], ticks }
  }

  const tooltipStyle = {
    backgroundColor: "var(--popover)",
    color: "var(--popover-foreground)",
    border: "1px solid var(--border)",
    borderRadius: "8px",
    fontSize: "12px",
  }

  const charts = [
    { title: "WBGT", key: "wbgt", color: "#ef4444", pad: 1, unit: "°C" },
    { title: "Temperature", key: "temperature", color: "#f97316", pad: 1, unit: "°C" },
    { title: "Humidity", key: "humidity", color: "#3b82f6", pad: 5, unit: "%" },
  ]

  return (
    <div className="space-y-6">
      {/* Trend Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => {
          const { current, direction, delta, hasTrend } = summarise(m)
          const Icon = direction === "up" ? TrendingUp : direction === "down" ? TrendingDown : Minus
          const iconClass =
            direction === "up" ? m.upClass : direction === "down" ? m.downClass : "text-gray-600"
          const word = direction === "up" ? "rising" : direction === "down" ? "falling" : "steady"
          const digits = m.deltaUnit === "pts" ? 0 : 1
          const sign = delta > 0 ? "+" : delta < 0 ? "−" : ""

          return (
            <Card key={m.label}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-muted-foreground">{m.label}</span>
                  {hasTrend && (
                    <>
                      <Icon className={cn("h-5 w-5", iconClass)} aria-hidden="true" />
                      <span className="sr-only">{word}</span>
                    </>
                  )}
                </div>
                <div className={cn("text-3xl font-bold", current === null ? "text-foreground" : m.valueClass(current))}>
                  {current === null ? "–" : current.toFixed(1)}
                  {current !== null && <span className="text-lg ml-1">{m.unit}</span>}
                </div>
                {hasTrend && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {direction === "steady"
                      ? `Steady since ${sinceLabel}`
                      : `${sign}${Math.abs(delta).toFixed(digits)} ${m.deltaUnit} since ${sinceLabel}`}
                  </p>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Trend Charts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Activity className="h-5 w-5" />
            Trends since {sinceLabel}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-8">
            {charts.map((c) => {
              const axis = axisFor(c.key as "wbgt" | "temperature" | "humidity", c.pad)
              return (
              <div key={c.key}>
                <h4 className="text-sm font-semibold mb-3 text-muted-foreground">{c.title}</h4>
                <ResponsiveContainer width="100%" height={120}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="time" stroke="#6b7280" style={{ fontSize: "11px" }} />
                    <YAxis
                      stroke="#6b7280"
                      style={{ fontSize: "11px" }}
                      domain={axis.domain}
                      ticks={axis.ticks}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => (typeof value === "number" ? `${value.toFixed(1)} ${c.unit}` : "–")}
                    />
                    <Line
                      type="monotone"
                      dataKey={c.key}
                      name={c.title}
                      stroke={c.color}
                      strokeWidth={3}
                      dot={{ fill: c.color, r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
