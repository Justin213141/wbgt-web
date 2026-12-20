"use client"

import { useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import { Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea, ComposedChart } from "recharts"
import { cn, formatDayLabel, formatDayTime, formatTime, parseApiDate } from "@/lib/utils"
import { WBGT_ZONES, msToKmh } from "@/lib/weather-utils"
import { useIsMobile } from "@/hooks/use-mobile"

interface ForecastData {
  localTimestamp: string
  wbgt: number
  temperature: number
  humidity: number
  solar_radiation: number
  wind_speed_ms: number
  rain_chance: number
  uv_index?: number
  air_quality?: number
}

interface ForecastChartProps {
  data: ForecastData[]
  title?: string
  /** Small hint beside the title, e.g. "3-hourly" */
  subtitle?: string
}

type MetricKey =
  | "wbgt"
  | "temperature"
  | "humidity"
  | "rain_chance"
  | "solar_radiation"
  | "wind_kmh"
  | "uv_index"
  | "air_quality"

interface Metric {
  key: MetricKey
  label: string
  color: string
  unit: string
  yAxisId: string
  decimals: number
  strokeWidth: number
  dotRadius: number
}

// WBGT and temperature sit over the zone bands (reds/oranges), so they use colours that
// stay distinct from every band
const METRICS: Metric[] = [
  { key: "wbgt", label: "WBGT", color: "#111827", unit: "°C", yAxisId: "temp", decimals: 1, strokeWidth: 3, dotRadius: 4 },
  { key: "temperature", label: "Temperature", color: "#be185d", unit: "°C", yAxisId: "temp", decimals: 1, strokeWidth: 2, dotRadius: 3 },
  { key: "humidity", label: "Humidity", color: "#3b82f6", unit: "%", yAxisId: "percent", decimals: 0, strokeWidth: 2, dotRadius: 3 },
  { key: "rain_chance", label: "Rain chance", color: "#8b5cf6", unit: "%", yAxisId: "percent", decimals: 0, strokeWidth: 2, dotRadius: 3 },
  { key: "solar_radiation", label: "Solar", color: "#ca8a04", unit: "W/m²", yAxisId: "solar", decimals: 0, strokeWidth: 2, dotRadius: 3 },
  { key: "wind_kmh", label: "Wind", color: "#6b7280", unit: "km/h", yAxisId: "wind", decimals: 0, strokeWidth: 2, dotRadius: 3 },
  { key: "uv_index", label: "UV", color: "#d97706", unit: "", yAxisId: "uv", decimals: 1, strokeWidth: 2, dotRadius: 3 },
  { key: "air_quality", label: "AQI", color: "#059669", unit: "", yAxisId: "aqi", decimals: 0, strokeWidth: 2, dotRadius: 3 },
]

const finite = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null

export function ForecastChart({ data, title = "Forecast", subtitle }: ForecastChartProps) {
  const isMobile = useIsMobile()
  const [visible, setVisible] = useState<Record<MetricKey, boolean>>({
    wbgt: true,
    temperature: true,
    humidity: false,
    rain_chance: false,
    solar_radiation: false,
    wind_kmh: false,
    uv_index: false,
    air_quality: false,
  })

  const toggle = (key: MetricKey) => setVisible((prev) => ({ ...prev, [key]: !prev[key] }))

  // Missing values stay null so the lines show gaps instead of zeros
  const chartData = data.map((item) => ({
    ts: item.localTimestamp,
    wbgt: finite(item.wbgt),
    temperature: finite(item.temperature),
    humidity: finite(item.humidity),
    rain_chance: finite(item.rain_chance),
    solar_radiation: finite(item.solar_radiation),
    wind_kmh: finite(item.wind_speed_ms) === null ? null : msToKmh(item.wind_speed_ms),
    uv_index: finite(item.uv_index),
    air_quality: finite(item.air_quality),
  }))

  // Temperature axis covers 15-35 °C, widened when the data goes outside it
  const [tempMin, tempMax] = useMemo(() => {
    const values = chartData.flatMap((d) => [d.wbgt, d.temperature]).filter((v): v is number => v !== null)
    if (values.length === 0) return [15, 35]
    return [Math.min(15, Math.floor(Math.min(...values))), Math.max(35, Math.ceil(Math.max(...values)))]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  // X ticks: every 6 hours (12 on mobile). The day goes under the first tick of each day.
  const { ticks, dayStarts } = useMemo(() => {
    const step = isMobile ? 4 : 2
    const picked = data.filter((_, i) => i % step === 0).map((d) => d.localTimestamp)
    const starts = new Set<string>()
    let lastDay = ""
    picked.forEach((ts) => {
      const day = parseApiDate(ts).toDateString()
      if (day !== lastDay) starts.add(ts)
      lastDay = day
    })
    return { ticks: picked, dayStarts: starts }
  }, [data, isMobile])

  const percentVisible = visible.humidity || visible.rain_chance

  const renderTick = ({ x, y, payload }: { x: number; y: number; payload: { value: string } }) => (
    <g transform={`translate(${x},${y})`}>
      <text textAnchor="middle" dy={12} fontSize={11} fill="var(--muted-foreground)">
        {formatTime(payload.value)}
      </text>
      {dayStarts.has(payload.value) && (
        <text textAnchor="middle" dy={25} fontSize={11} fontWeight={600} fill="var(--foreground)">
          {formatDayLabel(payload.value)}
        </text>
      )}
    </g>
  )

  const tickStyle = { fontSize: 11, fill: "var(--muted-foreground)" }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-baseline gap-2 text-lg">
          {title}
          {subtitle && <span className="text-xs font-normal text-muted-foreground">{subtitle}</span>}
        </CardTitle>
        <div role="group" aria-label="Chart series" className="-mx-6 mt-3 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {METRICS.map((metric) => {
            const isOn = visible[metric.key]
            return (
              <button
                key={metric.key}
                type="button"
                aria-pressed={isOn}
                onClick={() => toggle(metric.key)}
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isOn ? "border-foreground/30 bg-muted font-medium" : "border-dashed text-muted-foreground hover:bg-muted/60"
                )}
              >
                <span
                  className="h-2 w-2 rounded-full border"
                  style={{ borderColor: metric.color, backgroundColor: isOn ? metric.color : "transparent" }}
                />
                {metric.label}
              </button>
            )
          })}
        </div>
      </CardHeader>
      <CardContent className="px-2 sm:px-6">
        {percentVisible && (
          <div className="mb-2 text-center text-[11px] text-muted-foreground">Left axis °C · right axis %</div>
        )}
        <ResponsiveContainer width="100%" height={isMobile ? 280 : 360}>
          <ComposedChart
            data={chartData}
            margin={isMobile ? { top: 8, right: 8, left: 0, bottom: 0 } : { top: 8, right: 16, left: 4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="ts"
              ticks={ticks}
              interval={0}
              tick={renderTick}
              height={36}
              stroke="var(--border)"
              tickLine={false}
            />

            {/* Left Y-Axis - Temperature */}
            <YAxis
              yAxisId="temp"
              width={34}
              domain={[tempMin, tempMax]}
              tick={tickStyle}
              tickFormatter={(v: number) => `${v}°`}
              stroke="var(--border)"
              tickLine={false}
            />

            {/* Right Y-Axis - Percentage; hidden unless humidity or rain is plotted */}
            <YAxis
              yAxisId="percent"
              orientation="right"
              hide={!percentVisible}
              width={38}
              domain={[0, 100]}
              tick={tickStyle}
              tickFormatter={(v: number) => `${v}%`}
              stroke="var(--border)"
              tickLine={false}
            />

            {/* Hidden axes: these series are read from the tooltip */}
            <YAxis yAxisId="solar" orientation="right" hide domain={[0, 1200]} />
            <YAxis yAxisId="wind" orientation="right" hide domain={[0, 60]} />
            <YAxis yAxisId="uv" orientation="right" hide domain={[0, 12]} />
            <YAxis yAxisId="aqi" orientation="right" hide domain={[0, 200]} />

            {/* WBGT zone bands (Medium Risk and above) */}
            {WBGT_ZONES.filter((zone) => zone.level >= 1).map((zone) => (
              <ReferenceArea
                key={zone.level}
                yAxisId="temp"
                y1={zone.min}
                y2={Number.isFinite(zone.max) ? zone.max : tempMax}
                fill={zone.color}
                fillOpacity={0.12}
                ifOverflow="hidden"
                label={{
                  value: zone.label.replace(" Risk", ""),
                  position: "insideTopLeft",
                  fontSize: 11,
                  fill: zone.text,
                }}
              />
            ))}

            <Tooltip
              contentStyle={{
                backgroundColor: "var(--popover)",
                color: "var(--popover-foreground)",
                border: "1px solid var(--border)",
                borderRadius: "8px",
                padding: "8px 12px",
                fontSize: "12px",
              }}
              labelStyle={{ color: "var(--popover-foreground)", fontWeight: 600 }}
              itemStyle={{ color: "var(--popover-foreground)" }}
              labelFormatter={(label) => formatDayTime(String(label))}
              formatter={(value, name) => {
                const metric = METRICS.find((m) => m.label === name)
                if (typeof value !== "number" || !metric) return ["–", String(name)]
                const unit = metric.unit ? ` ${metric.unit}` : ""
                return [`${value.toFixed(metric.decimals)}${unit}`, metric.label]
              }}
              filterNull
            />

            {METRICS.filter((m) => visible[m.key]).map((m) => (
              <Line
                key={m.key}
                yAxisId={m.yAxisId}
                type="monotone"
                dataKey={m.key}
                name={m.label}
                stroke={m.color}
                strokeWidth={m.strokeWidth}
                dot={{ fill: m.color, r: m.dotRadius, stroke: "var(--background)", strokeWidth: 1 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}
