"use client"

import { PageContainer } from "@/components/page-container"
import { TimeRangeFinder } from "@/components/time-range-finder"
import { HourlyForecastTable } from "@/components/hourly-forecast-table"
import { ForecastChart } from "@/components/forecast-chart"
import { ModelToggles } from "@/components/model-toggles"
import { AssumptionsNotice } from "@/components/assumptions-notice"
import { ModelFallbackNotice } from "@/components/model-fallback-notice"
import { useActiveLocation } from "@/hooks/use-active-location"
import { useForecastSeries } from "@/hooks/use-forecast-series"
import { Loader2 } from "lucide-react"

export default function FuturePage() {
  const { lat, lon } = useActiveLocation()

  const {
    multiModelSetting,
    selectedModels,
    toggleModel,
    modelResults,
    models: successfulModels,
    forecast,
    ranges,
    error: hasError,
    isLoading,
  } = useForecastSeries(lat, lon)

  // The chart shows every 3rd hour
  const chartData = forecast.filter((_, index) => index % 3 === 0)

  return (
    <PageContainer title="Future" description="48-hour forecast">
      <AssumptionsNotice />

      {hasError && (
        <div className="rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive">
          Failed to load forecast data. Please try again later.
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

      {!isLoading && !hasError && forecast.length > 0 && (
        <div className="space-y-4">
          <ModelFallbackNotice selectedModels={selectedModels} models={successfulModels} />

          <ForecastChart data={chartData} title="48-Hour Forecast" subtitle="3-hourly" />

          <TimeRangeFinder data={forecast} />

          <HourlyForecastTable
            data={forecast}
            title="48-Hour Detailed Forecast"
            intervalHours={3}
            ranges={ranges}
          />
        </div>
      )}

      {!isLoading && !hasError && forecast.length === 0 && (
        <div className="rounded-lg border border-border bg-muted p-8 text-center">
          <p className="text-muted-foreground">No forecast data available</p>
        </div>
      )}
    </PageContainer>
  )
}
