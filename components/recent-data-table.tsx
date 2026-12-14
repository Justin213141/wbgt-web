"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table"
import type { WeatherObservation } from "@/lib/types"
import { ArrowUp, ArrowDown, Minus } from "lucide-react"
import {
  getWBGTZone,
  getWbgtTextColor,
  getTemperatureTextColor,
  getSolarRadiationTextColor,
  getSolarSourceLabel,
  getWindSpeedTextColor,
  getDewPointTextColor,
  getUvIndexTextColor,
  getAqiTextColor
} from "@/lib/weather-utils"
import { parseApiDate } from "@/lib/utils"

interface RecentDataTableProps {
  data: WeatherObservation[]
}

export function RecentDataTable({ data }: RecentDataTableProps) {
  const [sortColumn, setSortColumn] = useState<keyof WeatherObservation | null>(null)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc")

  const handleSort = (column: keyof WeatherObservation) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortColumn(column)
      setSortDirection("desc")
    }
  }

  const sortedData = [...data].sort((a, b) => {
    if (!sortColumn) return 0
    const aVal = a[sortColumn]
    const bVal = b[sortColumn]
    if (typeof aVal === "number" && typeof bVal === "number") {
      return sortDirection === "asc" ? aVal - bVal : bVal - aVal
    }
    return 0
  })

  // Compare current row to the OLDER row (higher index) to show trend over time
  // Data is sorted newest-first, so older data is at higher indices
  const getTrend = (index: number, key: keyof WeatherObservation) => {
    // Last row has no older data to compare against
    if (index === data.length - 1) return null
    const current = data[index][key] as number
    const older = data[index + 1][key] as number
    // If current (newer) > older, value increased over time
    if (current > older) return "up"
    if (current < older) return "down"
    return "same"
  }

  const formatTime = (timestamp: string) => {
    if (!timestamp) return 'Invalid Date'

    try {
      const date = parseApiDate(timestamp)

      if (isNaN(date.getTime())) {
        console.error('Invalid date created from timestamp:', timestamp)
        return 'Invalid Date'
      }

      return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
      })
    } catch (error) {
      console.error('Date formatting error:', error, 'Timestamp:', timestamp)
      return 'Invalid Date'
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Detailed Observations</CardTitle>
        <p className="text-sm text-muted-foreground">Click column headers to sort</p>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="cursor-pointer" onClick={() => handleSort("localTimestamp")}>
                  Time
                </TableHead>
                <TableHead className="cursor-pointer" onClick={() => handleSort("wbgt")}>
                  WBGT
                </TableHead>
                <TableHead className="cursor-pointer" onClick={() => handleSort("temperature")}>
                  Temp
                </TableHead>
                <TableHead className="cursor-pointer" onClick={() => handleSort("humidity")}>
                  Humidity
                </TableHead>
                <TableHead className="cursor-pointer" onClick={() => handleSort("dew_point")}>
                  Dew Pt
                </TableHead>
                <TableHead className="cursor-pointer" onClick={() => handleSort("wind_speed_ms")}>
                  Wind
                </TableHead>
                <TableHead className="cursor-pointer" onClick={() => handleSort("solar_radiation")}>
                  Solar Rad
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.map((row, index) => {
                const wbgtValue = row.wbgt ?? 0
                const wbgtZone = getWBGTZone(wbgtValue)
                const originalIndex = data.indexOf(row)

                return (
                  <TableRow key={index}>
                    <TableCell className="font-medium">{formatTime(row.timestamp || row.localTimestamp)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-3 w-3 rounded-full"
                          style={{
                            backgroundColor:
                              wbgtZone.level === 0
                                ? "#22c55e" // Optimal - green
                                : wbgtZone.level === 1
                                  ? "#eab308" // Minor Impact - yellow
                                  : wbgtZone.level === 2
                                    ? "#f97316" // Significant Impact - orange
                                    : wbgtZone.level === 3
                                      ? "#ef4444" // Major Impact - red
                                      : "#991b1b", // Extreme - dark red
                          }}
                        />
                        <span className={`font-semibold ${getWbgtTextColor(wbgtValue)}`}>{wbgtValue.toFixed(1)}°C</span>
                        {getTrend(originalIndex, "wbgt") === "up" && <ArrowUp className="h-3 w-3 text-red-500" />}
                        {getTrend(originalIndex, "wbgt") === "down" && <ArrowDown className="h-3 w-3 text-green-500" />}
                        {getTrend(originalIndex, "wbgt") === "same" && <Minus className="h-3 w-3 text-gray-400" />}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <span className={getTemperatureTextColor(row.temperature ?? 0)}>
                          {(row.temperature ?? 0).toFixed(1)}°C
                        </span>
                        {getTrend(originalIndex, "temperature") === "up" && (
                          <ArrowUp className="h-3 w-3 text-red-500" />
                        )}
                        {getTrend(originalIndex, "temperature") === "down" && (
                          <ArrowDown className="h-3 w-3 text-blue-500" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{row.humidity ?? 0}%</TableCell>
                    <TableCell>
                      <span className={getDewPointTextColor(row.dew_point ?? 0)}>
                        {(row.dew_point ?? 0).toFixed(1)}°C
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <span className={getWindSpeedTextColor((row.wind_speed_ms ?? 0) * 3.6)}>
                          {(row.wind_speed_ms ?? 0).toFixed(1)} m/s
                        </span>
                        {getTrend(originalIndex, "wind_speed_ms") === "up" && (
                          <ArrowUp className="h-3 w-3 text-gray-500" />
                        )}
                        {getTrend(originalIndex, "wind_speed_ms") === "down" && (
                          <ArrowDown className="h-3 w-3 text-gray-500" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className={getSolarRadiationTextColor(row.solar_radiation ?? 0)}>
                      {(row.solar_radiation ?? 0).toFixed(0)} W/m²
                      <div className="text-xs text-muted-foreground">{getSolarSourceLabel(row.solar_source, row.solar_site)}</div>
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