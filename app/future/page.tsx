"use client"

import { PageContainer } from "@/components/page-container"
import { TimeRangeFinder } from "@/components/time-range-finder"
import { HourlyForecastTable } from "@/components/hourly-forecast-table"
import { ForecastChart } from "@/components/forecast-chart"
import { getModelDisplayName, hasOwnSolar, type ModelName } from "@/lib/model-fetcher"
import { useForecastModels } from "@/hooks/use-forecast-models"
import { ModelFallbackNotice } from "@/components/model-fallback-notice"
import { calculateKongWBGT, type WBGTParams } from "@/lib/kong-wbgt"
import type { WeatherForecast, WeatherModelId } from "@/lib/types"
import { Loader2 } from "lucide-react"
import { useState, useMemo, useEffect } from "react"
import { getLocationPreference, type LocationCoordinates } from "@/lib/utils"

export default function FuturePage() {
  // Location preference state
  const [location, setLocation] = useState<LocationCoordinates>(getLocationPreference)

  // Load location preference from localStorage on mount and listen for changes
  useEffect(() => {
    const updateLocation = () => {
      setLocation(getLocationPreference())
    }

    // Listen for storage events (when location changes in settings)
    window.addEventListener('storage', updateLocation)

    // Also listen for custom event when location is updated in the same tab
    window.addEventListener('locationPreferenceChanged', updateLocation)

    return () => {
      window.removeEventListener('storage', updateLocation)
      window.removeEventListener('locationPreferenceChanged', updateLocation)
    }
  }, [])

  // Forecast data, following the multi-model setting and the per-model toggles
  const {
    multiModelSetting,
    selectedModels,
    models: successfulModels,
    multiModelEnabled,
    error: modelError,
    isLoading,
  } = useForecastModels(location.lat, location.lon)

  // Calculate WBGT from multi-model data - extended to 48 hours
  // When multimodel is enabled: average input variables, then calculate WBGT
  const { forecast, activeModels, wbgtRange, rainRange, cloudRange } = useMemo(() => {
    if (successfulModels.length === 0) return { forecast: [] as WeatherForecast[], activeModels: [] as WeatherModelId[], wbgtRange: null, rainRange: null, cloudRange: null }

    const modelIds = successfulModels.map(m => m.modelName) as WeatherModelId[]
    // Reference times start at the current hour (Open-Meteo models include past_days history)
    const refModel = successfulModels[0]
    const currentHourEpoch = Math.floor(Date.now() / 3600000) * 3600000
    const times = refModel.times.filter(t => new Date(t).getTime() >= currentHourEpoch)

    // Extended to 48 hours
    const maxHours = 48
    const limitedTimes = times.slice(0, maxHours)

    // Align models by timestamp, not array index: BOM starts at the current hour while
    // Open-Meteo models start at 00:00 UTC of the previous day
    const modelTimeMaps = successfulModels.map(model => {
      const timeMap = new Map<number, number>()
      model.times.forEach((t, i) => {
        timeMap.set(Math.round(new Date(t).getTime() / 3600000) * 3600000, i)
      })
      return timeMap
    })

    // Arrays to collect range data when multimodel
    const wbgtRangeData: { min: number; max: number }[] = []
    const rainRangeData: { min: number; max: number }[] = []
    const cloudRangeData: { min: number; max: number }[] = []

    const forecastData: WeatherForecast[] = limitedTimes.map((time, idx) => {
      const targetEpoch = Math.round(new Date(time).getTime() / 3600000) * 3600000

      if (multiModelEnabled) {
        // MULTIMODEL: Average input variables, then calculate WBGT
        const tempValues: number[] = []
        const humidityValues: number[] = []
        const windSpeedValues: number[] = []
        const solarRadValues: number[] = []
        const uvIndexValues: number[] = []
        const cloudCoverValues: number[] = []
        const apparentTempValues: number[] = []
        const precipProbValues: number[] = []
        const borrowedSolar: Record<string, number> = {}

        successfulModels.forEach((model, modelIdx) => {
          const mi = modelTimeMaps[modelIdx].get(targetEpoch)
          if (mi !== undefined) {
            tempValues.push(model.temperature[mi])
            humidityValues.push(model.humidity[mi])
            windSpeedValues.push(model.windSpeed[mi])
            uvIndexValues.push(model.uvIndex[mi])
            apparentTempValues.push(model.apparentTemp[mi])
            precipProbValues.push(model.precipitationProbability[mi])
            // Only average solar from models with their own forecast: BOM carries Open-Meteo's
            // default blend and ICON carries ECMWF's
            if (hasOwnSolar(model.modelName)) {
              solarRadValues.push(model.solarRadiation[mi])
            } else {
              borrowedSolar[model.modelName] = model.solarRadiation[mi]
            }
            // BOM's cloud cover is the default blend too
            if (model.modelName !== 'bom_access') {
              cloudCoverValues.push(model.cloudCover[mi])
            }
          }
        })

        // Fall back to borrowed solar when no model-specific value covers this hour (e.g. only
        // BOM and ICON selected), otherwise solar averages to NaN and takes WBGT with it
        if (!solarRadValues.some(v => !isNaN(v))) {
          const borrowed = [borrowedSolar.icon_seamless, borrowedSolar.bom_access].find(v => v !== undefined && !isNaN(v))
          if (borrowed !== undefined) solarRadValues.push(borrowed)
        }

        // Helper to calculate average, filtering out NaN values
        const safeAvg = (arr: number[]) => {
          const valid = arr.filter(v => !isNaN(v) && v !== null && v !== undefined)
          return valid.length > 0 ? valid.reduce((a, b) => a + b, 0) / valid.length : NaN
        }

        // Calculate averages (filtering out NaN values)
        const avgTemp = safeAvg(tempValues)
        const avgHumidity = safeAvg(humidityValues)
        const avgWindSpeed = safeAvg(windSpeedValues)
        const avgSolarRad = safeAvg(solarRadValues)
        const avgUvIndex = safeAvg(uvIndexValues)
        const avgCloudCover = safeAvg(cloudCoverValues)
        const avgApparentTemp = safeAvg(apparentTempValues)
        const avgPrecipProb = safeAvg(precipProbValues)

        // Calculate WBGT from averaged inputs
        const params: WBGTParams = {
          temperature: avgTemp,
          relativeHumidity: avgHumidity,
          windSpeed: avgWindSpeed,
          solarRadiation: avgSolarRad,
          latitude: location.lat,
          longitude: location.lon,
          timestamp: new Date(time),
        }
        const wbgtResult = calculateKongWBGT(params)
        const wbgt = wbgtResult.wbgt

        // Also calculate WBGT for each model to get range
        const modelWbgts: number[] = []
        successfulModels.forEach((model, modelIdx) => {
          const mi = modelTimeMaps[modelIdx].get(targetEpoch)
          if (mi !== undefined) {
            const modelParams: WBGTParams = {
              temperature: model.temperature[mi],
              relativeHumidity: model.humidity[mi],
              windSpeed: model.windSpeed[mi],
              solarRadiation: model.solarRadiation[mi],
              latitude: location.lat,
              longitude: location.lon,
              timestamp: new Date(time),
            }
            const modelResult = calculateKongWBGT(modelParams)
            if (!isNaN(modelResult.wbgt)) {
              modelWbgts.push(modelResult.wbgt)
            }
          }
        })

        // Store range for display
        wbgtRangeData.push({
          min: modelWbgts.length > 0 ? Math.min(...modelWbgts) : wbgt,
          max: modelWbgts.length > 0 ? Math.max(...modelWbgts) : wbgt,
        })

        const validPrecipProb = precipProbValues.filter(v => !isNaN(v))
        rainRangeData.push({
          min: validPrecipProb.length > 0 ? Math.min(...validPrecipProb) : avgPrecipProb,
          max: validPrecipProb.length > 0 ? Math.max(...validPrecipProb) : avgPrecipProb,
        })

        const validCloudCover = cloudCoverValues.filter(v => !isNaN(v))
        cloudRangeData.push({
          min: validCloudCover.length > 0 ? Math.min(...validCloudCover) : avgCloudCover,
          max: validCloudCover.length > 0 ? Math.max(...validCloudCover) : avgCloudCover,
        })

        // Calculate dew point using Magnus formula approximation
        const a = 17.27
        const b = 237.7
        const alpha = (a * avgTemp) / (b + avgTemp) + Math.log(avgHumidity / 100)
        const dewPoint = (b * alpha) / (a - alpha)

        return {
          wbgt,
          temperature: avgTemp,
          humidity: avgHumidity,
          timestamp: time,
          localTimestamp: time,
          wind_speed_ms: avgWindSpeed,
          solar_radiation: avgSolarRad,
          uv_index: isNaN(avgUvIndex) ? undefined : avgUvIndex,
          dew_point: dewPoint,
          cloud_cover: avgCloudCover,
          esi: 0,
          apparent_temp: avgApparentTemp,
          rain_chance: isNaN(avgPrecipProb) ? 0 : avgPrecipProb,
        } as WeatherForecast
      } else {
        // SINGLE MODEL: Use values directly
        const model = successfulModels[0]
        const mi = modelTimeMaps[0].get(targetEpoch) ?? idx
        const params: WBGTParams = {
          temperature: model.temperature[mi],
          relativeHumidity: model.humidity[mi],
          windSpeed: model.windSpeed[mi],
          solarRadiation: model.solarRadiation[mi],
          latitude: location.lat,
          longitude: location.lon,
          timestamp: new Date(time),
        }
        const wbgtResult = calculateKongWBGT(params)

        // Calculate dew point
        const a = 17.27
        const b = 237.7
        const alpha = (a * model.temperature[mi]) / (b + model.temperature[mi]) + Math.log(model.humidity[mi] / 100)
        const dewPoint = (b * alpha) / (a - alpha)

        return {
          wbgt: wbgtResult.wbgt,
          temperature: model.temperature[mi],
          humidity: model.humidity[mi],
          timestamp: time,
          localTimestamp: time,
          wind_speed_ms: model.windSpeed[mi],
          solar_radiation: model.solarRadiation[mi],
          uv_index: isNaN(model.uvIndex[mi]) ? undefined : model.uvIndex[mi],
          dew_point: dewPoint,
          cloud_cover: model.cloudCover[mi],
          esi: 0,
          apparent_temp: model.apparentTemp[mi],
          rain_chance: model.precipitationProbability[mi] || 0,
        } as WeatherForecast
      }
    })

    return {
      forecast: forecastData,
      activeModels: modelIds,
      wbgtRange: multiModelEnabled && wbgtRangeData.length > 0 ? wbgtRangeData : null,
      rainRange: multiModelEnabled && rainRangeData.length > 0 ? rainRangeData : null,
      cloudRange: multiModelEnabled && cloudRangeData.length > 0 ? cloudRangeData : null,
    }
  }, [successfulModels, multiModelEnabled, location.lat, location.lon])

  const hasError = modelError

  // Filter to 3-hour intervals for chart display
  const chartData = forecast.filter((_, index) => index % 3 === 0)

  return (
    <PageContainer title="Future" description="48-hour forecast">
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

      {!isLoading && !hasError && forecast.length > 0 && (
        <div className="space-y-4">
          <ModelFallbackNotice selectedModels={selectedModels} models={successfulModels} />

          {multiModelSetting && (
            <p className="text-sm text-muted-foreground">
              {multiModelEnabled ? "Averaging" : "Using"}{" "}
              {successfulModels.map(m => getModelDisplayName(m.modelName as ModelName)).join(", ")}
            </p>
          )}

          {/* 48-Hour Forecast Chart - 3-hour intervals */}
          <ForecastChart
            data={chartData}
            models={activeModels}
            showUncertainty={false}
          />

          {/* Time Range Finder - compact cards */}
          <TimeRangeFinder data={forecast} />

          {/* Detailed Forecast Table - 3-hour intervals */}
          <HourlyForecastTable
            data={forecast}
            title="48-Hour Detailed Forecast"
            intervalHours={3}
            wbgtRange={wbgtRange}
            rainRange={rainRange}
            cloudRange={cloudRange}
            multiModelEnabled={multiModelEnabled}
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
