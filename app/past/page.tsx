"use client"

import { PageContainer } from "@/components/page-container"
import { RecentDataTable } from "@/components/recent-data-table"
import { TrendAnalysis } from "@/components/trend-analysis"
import { AssumptionsNotice } from "@/components/assumptions-notice"
import type { WeatherObservation } from "@/lib/types"
import { Loader2 } from "lucide-react"
import { useActiveLocation } from "@/hooks/use-active-location"
import { useObservations } from "@/hooks/use-observations"
import { formatTime, formatDayLabel, parseApiDate } from "@/lib/utils"

const ROW_COUNT = 16

const obsTime = (o: WeatherObservation) => parseApiDate(o.timestamp || o.localTimestamp)

export default function PastPage() {
  const location = useActiveLocation()

  const { observations, error } = useObservations(location.lat, location.lon)

  const isLoading = !observations
  const hasError = error

  // Newest first (sort a copy; the SWR data must not be mutated)
  const recentData = [...(observations ?? [])]
    .sort((a, b) => obsTime(b).getTime() - obsTime(a).getTime())
    .slice(0, ROW_COUNT)

  let description = "Recent observations"
  if (recentData.length > 0) {
    const newest = obsTime(recentData[0])
    const oldest = obsTime(recentData[recentData.length - 1])
    const crossesMidnight = newest.toDateString() !== oldest.toDateString()
    const label = (d: Date) =>
      crossesMidnight ? `${formatDayLabel(d)} ${formatTime(d)}` : formatTime(d)
    description = `Observations from ${label(oldest)} to ${label(newest)}`
  }

  return (
    <PageContainer title="Past" description={description}>
      <AssumptionsNotice />

      {hasError && (
        <div className="rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive">
          Failed to load recent weather data. Please try again later.
        </div>
      )}

      {isLoading && !hasError && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      )}

      {!isLoading && !hasError && recentData.length > 0 && (
        <div className="space-y-6">
          {/* Data Table - now first */}
          <RecentDataTable data={recentData} />

          {/* Trend Analysis - now second */}
          <TrendAnalysis data={recentData} />
        </div>
      )}

      {!isLoading && !hasError && recentData.length === 0 && (
        <div className="rounded-lg border border-border bg-muted p-8 text-center">
          <p className="text-muted-foreground">No recent data available</p>
        </div>
      )}
    </PageContainer>
  )
}
