"use client"

import { useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table"
import type { WeatherObservation } from "@/lib/types"
import { ArrowUp, ArrowDown, ArrowUpDown, Minus } from "lucide-react"
import {
  getWbgtTextColor,
  getWbgtZoneDotColor,
  getTemperatureTextColor,
  getSolarRadiationTextColor,
  getSolarSourceLabel,
  getWindSpeedTextColor,
  getDewPointTextColor,
  msToKmh,
} from "@/lib/weather-utils"
import { cn, formatTime, formatDayLabel, parseApiDate } from "@/lib/utils"

interface RecentDataTableProps {
  data: WeatherObservation[]
}

type SortKey = "time" | "wbgt" | "temperature" | "humidity" | "dew_point" | "wind_speed_ms" | "solar_radiation"
type TrendKey = "wbgt" | "temperature" | "wind_speed_ms"

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "time", label: "Time" },
  { key: "wbgt", label: "WBGT" },
  { key: "temperature", label: "Temp" },
  { key: "humidity", label: "Humidity" },
  { key: "dew_point", label: "Dew Pt" },
  { key: "wind_speed_ms", label: "Wind" },
  { key: "solar_radiation", label: "Solar Rad" },
]

const rowDate = (o: WeatherObservation) => parseApiDate(o.timestamp || o.localTimestamp)
const rowTime = (o: WeatherObservation) => rowDate(o).getTime()
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v)
const dayKey = (o: WeatherObservation) => rowDate(o).toDateString()
const solarCaption = (o: WeatherObservation) => getSolarSourceLabel(o.solar_source, o.solar_site)

export function RecentDataTable({ data }: RecentDataTableProps) {
  const [sortColumn, setSortColumn] = useState<SortKey | null>(null)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")

  const handleSort = (column: SortKey) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortColumn(column)
      setSortDirection("desc")
    }
  }

  const sortedData = useMemo(() => {
    const rows = [...data]
    if (!sortColumn) return rows
    const dir = sortDirection === "asc" ? 1 : -1
    return rows.sort((a, b) => {
      if (sortColumn === "time") return (rowTime(a) - rowTime(b)) * dir
      const aVal = a[sortColumn]
      const bVal = b[sortColumn]
      // Missing values always sort last
      if (!isNum(aVal) && !isNum(bVal)) return 0
      if (!isNum(aVal)) return 1
      if (!isNum(bVal)) return -1
      return (aVal - bVal) * dir
    })
  }, [data, sortColumn, sortDirection])

  // The chronologically previous observation of each row, whatever the display order
  const previousRow = useMemo(() => {
    const chrono = [...data].sort((a, b) => rowTime(a) - rowTime(b))
    const map = new Map<WeatherObservation, WeatherObservation>()
    chrono.forEach((row, i) => {
      if (i > 0) map.set(row, chrono[i - 1])
    })
    return map
  }, [data])

  const getTrend = (row: WeatherObservation, key: TrendKey) => {
    const prev = previousRow.get(row)
    if (!prev) return null
    const current = row[key]
    const older = prev[key]
    if (!isNum(current) || !isNum(older)) return null
    if (current > older) return "up"
    if (current < older) return "down"
    return "same"
  }

  const renderTrend = (row: WeatherObservation, key: TrendKey, upClass: string, downClass: string) => {
    const trend = getTrend(row, key)
    if (!trend) return null
    if (trend === "up") {
      return (
        <>
          <ArrowUp className={cn("h-3 w-3", upClass)} aria-hidden="true" />
          <span className="sr-only">rising</span>
        </>
      )
    }
    if (trend === "down") {
      return (
        <>
          <ArrowDown className={cn("h-3 w-3", downClass)} aria-hidden="true" />
          <span className="sr-only">falling</span>
        </>
      )
    }
    return (
      <>
        <Minus className="h-3 w-3 text-gray-600" aria-hidden="true" />
        <span className="sr-only">steady</span>
      </>
    )
  }

  const multiDay = useMemo(() => new Set(data.map(dayKey)).size > 1, [data])

  const formatRowTime = (row: WeatherObservation, index: number) => {
    const date = rowDate(row)
    if (isNaN(date.getTime())) return "–"
    const time = formatTime(date)
    if (!multiDay) return time
    // In time order show the day once per day; in any other order every row needs it
    const showDay =
      sortColumn !== null && sortColumn !== "time" ? true : index === 0 || dayKey(sortedData[index - 1]) !== dayKey(row)
    return showDay ? `${formatDayLabel(date)} ${time}` : time
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Detailed Observations</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {COLUMNS.map((col) => {
                  const active = sortColumn === col.key
                  const SortIcon = !active ? ArrowUpDown : sortDirection === "asc" ? ArrowUp : ArrowDown
                  return (
                    <TableHead
                      key={col.key}
                      aria-sort={active ? (sortDirection === "asc" ? "ascending" : "descending") : "none"}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className="inline-flex items-center gap-1 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        {col.label}
                        <SortIcon className={cn("h-3 w-3", !active && "text-muted-foreground")} aria-hidden="true" />
                      </button>
                    </TableHead>
                  )
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.map((row, index) => {
                const caption = solarCaption(row)
                const showCaption = !!caption && (index === 0 || solarCaption(sortedData[index - 1]) !== caption)

                return (
                  <TableRow key={row.timestamp || row.localTimestamp || index}>
                    <TableCell className="font-medium">{formatRowTime(row, index)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {isNum(row.wbgt) ? (
                          <>
                            <span
                              className="inline-block h-3 w-3 rounded-full"
                              style={{ backgroundColor: getWbgtZoneDotColor(row.wbgt) }}
                              aria-hidden="true"
                            />
                            <span className={`font-semibold ${getWbgtTextColor(row.wbgt)}`}>{row.wbgt.toFixed(1)}°C</span>
                            {renderTrend(row, "wbgt", "text-red-700", "text-green-700")}
                          </>
                        ) : (
                          "–"
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {isNum(row.temperature) ? (
                        <div className="flex items-center gap-1">
                          <span className={getTemperatureTextColor(row.temperature)}>{row.temperature.toFixed(1)}°C</span>
                          {renderTrend(row, "temperature", "text-red-700", "text-blue-700")}
                        </div>
                      ) : (
                        "–"
                      )}
                    </TableCell>
                    <TableCell>{isNum(row.humidity) ? `${row.humidity}%` : "–"}</TableCell>
                    <TableCell>
                      {isNum(row.dew_point) ? (
                        <span className={getDewPointTextColor(row.dew_point)}>{row.dew_point.toFixed(1)}°C</span>
                      ) : (
                        "–"
                      )}
                    </TableCell>
                    <TableCell>
                      {isNum(row.wind_speed_ms) ? (
                        <div className="flex items-center gap-1">
                          <span className={getWindSpeedTextColor(msToKmh(row.wind_speed_ms))}>
                            {msToKmh(row.wind_speed_ms).toFixed(1)} km/h
                          </span>
                          {renderTrend(row, "wind_speed_ms", "text-gray-600", "text-gray-600")}
                        </div>
                      ) : (
                        "–"
                      )}
                    </TableCell>
                    <TableCell className={isNum(row.solar_radiation) ? getSolarRadiationTextColor(row.solar_radiation) : undefined}>
                      {isNum(row.solar_radiation) ? `${row.solar_radiation.toFixed(0)} W/m²` : "–"}
                      {showCaption && <div className="text-xs text-muted-foreground">{caption}</div>}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
