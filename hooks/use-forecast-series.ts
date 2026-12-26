"use client"

import { useMemo } from "react"
import useSWR from "swr"
import { useForecastModels } from "@/hooks/use-forecast-models"
import { getModelDisplayName, hasOwnSolar, type ModelName, type NormalizedWeatherData } from "@/lib/model-fetcher"
import { ENSEMBLE_MODELS } from "@/lib/model-preferences"
import { useWbgtAssumptions } from "@/hooks/use-wbgt-assumptions"
import { calculateKongWBGT } from "@/lib/kong-wbgt"
import { DEFAULT_ASSUMPTIONS, type WbgtAssumptions } from "@/lib/wbgt-assumptions"
import { fetchAirQuality, getAQIForTimestamp, type AirQualityData } from "@/lib/air-quality"
import { calculateDewPoint, msToKmh } from "@/lib/weather-utils"
import type { WeatherForecast, WeatherModelId } from "@/lib/types"

export interface MetricRange {
  min: number
  max: number
}

/** Spread across the selected models, one entry per forecast hour */
export interface ForecastRanges {
  wbgt: MetricRange[]
  temperature: MetricRange[]
  humidity: MetricRange[]
  dew_point: MetricRange[]
  /** km/h */
  wind_speed: MetricRange[]
  rain_chance: MetricRange[]
  cloud_cover: MetricRange[]
}

/** One model's own WBGT forecast, aligned with `forecast` (null where the model has no value) */
export interface ModelWbgtSeries {
  model: ModelName
  label: string
  color: string
  values: (number | null)[]
}

export interface ForecastSeries {
  /** Hourly forecast from the current hour, up to FORECAST_HOURS */
  forecast: WeatherForecast[]
  /** Model-spread ranges; null unless more than one model is averaged */
  ranges: ForecastRanges | null
  /** Each model's own WBGT (one entry when a single model is used) */
  modelWbgt: ModelWbgtSeries[]
  activeModels: WeatherModelId[]
}

/** Forecast length: 3 days, as far as the BOM worker goes, so every model covers every hour */
export const FORECAST_HOURS = 72
const HOUR_MS = 3_600_000
const hourKey = (t: string) => Math.round(new Date(t).getTime() / HOUR_MS) * HOUR_MS

const isNum = (v: number | null | undefined): v is number => typeof v === "number" && !Number.isNaN(v)

const average = (values: number[]) => {
  const valid = values.filter(isNum)
  return valid.length > 0 ? valid.reduce((a, b) => a + b, 0) / valid.length : NaN
}

const spread = (values: number[], fallback: number): MetricRange => {
  const valid = values.filter(isNum)
  return valid.length > 0 ? { min: Math.min(...valid), max: Math.max(...valid) } : { min: fallback, max: fallback }
}

/** Weather inputs to WBGT for one hour; direct and diffuse are the two parts of solar */
interface WbgtInputs {
  temperature: number
  humidity: number
  windSpeed: number
  solar: number
  direct: number
  diffuse: number
}

const modelMeta = (name: string) => {
  const meta = ENSEMBLE_MODELS.find(m => m.name === name)
  return {
    label: meta?.label ?? getModelDisplayName(name as ModelName),
    color: meta?.color ?? "#6b7280",
  }
}

/**
 * Builds the hourly forecast from the loaded models.
 * Multi-model: input variables are averaged, then WBGT is calculated from the averages;
 * each model's own WBGT is also kept for the per-model rows and the WBGT range.
 */
export function buildForecastSeries(
  models: NormalizedWeatherData[],
  multiModelEnabled: boolean,
  airQuality: AirQualityData | undefined,
  lat: number,
  lon: number,
  assumptions: WbgtAssumptions = DEFAULT_ASSUMPTIONS
): ForecastSeries {
  if (models.length === 0) return { forecast: [], ranges: null, modelWbgt: [], activeModels: [] }

  // Reference times start at the current hour. BOM already starts there; Open-Meteo models
  // include past_days history, so this keeps index 0 ("NOW") correct whichever model leads.
  const currentHourEpoch = Math.floor(Date.now() / HOUR_MS) * HOUR_MS
  const times = models[0].times.filter(t => new Date(t).getTime() >= currentHourEpoch).slice(0, FORECAST_HOURS)

  // Align models by timestamp, not array index: BOM starts at the current hour while
  // Open-Meteo models start at 00:00 UTC of the previous day
  const timeMaps = models.map(model => {
    const map = new Map<number, number>()
    model.times.forEach((t, i) => map.set(hourKey(t), i))
    return map
  })

  const ranges: ForecastRanges = {
    wbgt: [],
    temperature: [],
    humidity: [],
    dew_point: [],
    wind_speed: [],
    rain_chance: [],
    cloud_cover: [],
  }
  const modelWbgt: ModelWbgtSeries[] = models.map(m => ({
    model: m.modelName as ModelName,
    ...modelMeta(m.modelName),
    values: [],
  }))

  const wbgtOf = (w: WbgtInputs, timestamp: Date) =>
    calculateKongWBGT(
      {
        temperature: w.temperature,
        relativeHumidity: w.humidity,
        windSpeed: w.windSpeed,
        solarRadiation: w.solar,
        // Without a split the engine estimates one from sun height
        directRadiation: isNum(w.direct) ? w.direct : undefined,
        diffuseRadiation: isNum(w.diffuse) ? w.diffuse : undefined,
        latitude: lat,
        longitude: lon,
        timestamp,
      },
      assumptions
    ).wbgt

  const inputsAt = (model: NormalizedWeatherData, i: number): WbgtInputs => ({
    temperature: model.temperature[i],
    humidity: model.humidity[i],
    windSpeed: model.windSpeed[i],
    solar: model.solarRadiation[i],
    direct: model.directRadiation[i],
    diffuse: model.diffuseRadiation[i],
  })

  const forecast = times.map((time, idx): WeatherForecast => {
    const key = hourKey(time)
    const timestamp = new Date(time)

    // Each model's own WBGT for this hour
    models.forEach((model, m) => {
      const mi = multiModelEnabled ? timeMaps[m].get(key) : timeMaps[m].get(key) ?? idx
      if (mi === undefined || mi >= model.times.length) {
        modelWbgt[m].values.push(null)
        return
      }
      const wbgt = wbgtOf(inputsAt(model, mi), timestamp)
      modelWbgt[m].values.push(isNum(wbgt) ? wbgt : null)
    })

    const aqi = airQuality ? getAQIForTimestamp(airQuality, time)?.overall : undefined

    if (!multiModelEnabled) {
      const model = models[0]
      const mi = timeMaps[0].get(key) ?? idx
      const inputs = inputsAt(model, mi)
      const { temperature, humidity } = inputs
      return {
        wbgt: wbgtOf(inputs, timestamp),
        temperature,
        humidity,
        timestamp: time,
        localTimestamp: time,
        wind_speed_ms: inputs.windSpeed,
        solar_radiation: inputs.solar,
        direct_radiation: inputs.direct,
        diffuse_radiation: inputs.diffuse,
        uv_index: isNum(model.uvIndex[mi]) ? model.uvIndex[mi] : undefined,
        dew_point: calculateDewPoint(temperature, humidity),
        cloud_cover: model.cloudCover[mi],
        esi: 0,
        apparent_temp: model.apparentTemp[mi],
        rain_chance: model.precipitationProbability[mi] || 0,
        air_quality: aqi,
      } as WeatherForecast
    }

    // MULTI-MODEL: collect each model's inputs for this hour
    const temp: number[] = []
    const humidity: number[] = []
    const wind: number[] = []
    const sunlight: WbgtInputs[] = []
    const uv: number[] = []
    const cloud: number[] = []
    const apparent: number[] = []
    const rain: number[] = []
    const dewPoints: number[] = []
    const borrowedSunlight: Record<string, WbgtInputs> = {}
    let bomCloudCover = NaN

    models.forEach((model, m) => {
      const mi = timeMaps[m].get(key)
      if (mi === undefined || mi >= model.times.length) return
      temp.push(model.temperature[mi])
      humidity.push(model.humidity[mi])
      wind.push(model.windSpeed[mi])
      uv.push(model.uvIndex[mi])
      apparent.push(model.apparentTemp[mi])
      rain.push(model.precipitationProbability[mi])
      dewPoints.push(calculateDewPoint(model.temperature[mi], model.humidity[mi]))
      // Only average solar from models with their own forecast: BOM carries Open-Meteo's
      // default blend and ICON carries ECMWF's
      if (hasOwnSolar(model.modelName)) {
        sunlight.push(inputsAt(model, mi))
      } else {
        borrowedSunlight[model.modelName] = inputsAt(model, mi)
      }
      // BOM's cloud cover is the default blend too
      if (model.modelName !== "bom_access") {
        cloud.push(model.cloudCover[mi])
      } else {
        bomCloudCover = model.cloudCover[mi]
      }
    })

    // Fall back to borrowed solar/cloud when no model-specific value covers this hour (only
    // BOM and ICON selected, or a model run lagging); otherwise solar averages to NaN and
    // takes WBGT with it
    if (!sunlight.some(s => isNum(s.solar))) {
      const borrowed = [borrowedSunlight.icon_seamless, borrowedSunlight.bom_access].find(s => isNum(s?.solar))
      if (borrowed) sunlight.push(borrowed)
    }
    if (!cloud.some(isNum) && isNum(bomCloudCover)) cloud.push(bomCloudCover)

    const avgTemp = average(temp)
    const avgHumidity = average(humidity)
    const avgWind = average(wind)
    const avgSolar = average(sunlight.map(s => s.solar))
    const avgDirect = average(sunlight.map(s => s.direct))
    const avgDiffuse = average(sunlight.map(s => s.diffuse))
    const avgUv = average(uv)
    const avgCloud = average(cloud)
    const avgRain = average(rain)

    const wbgt = wbgtOf(
      {
        temperature: avgTemp,
        humidity: avgHumidity,
        windSpeed: avgWind,
        solar: avgSolar,
        direct: avgDirect,
        diffuse: avgDiffuse,
      },
      timestamp
    )
    const dewPoint = calculateDewPoint(avgTemp, avgHumidity)

    ranges.wbgt.push(spread(modelWbgt.map(s => s.values[idx] ?? NaN), wbgt))
    ranges.temperature.push(spread(temp, avgTemp))
    ranges.humidity.push(spread(humidity, avgHumidity))
    ranges.dew_point.push(spread(dewPoints, dewPoint))
    const windRange = spread(wind, avgWind)
    ranges.wind_speed.push({ min: msToKmh(windRange.min), max: msToKmh(windRange.max) })
    ranges.rain_chance.push(spread(rain, avgRain))
    ranges.cloud_cover.push(spread(cloud, avgCloud))

    return {
      wbgt,
      temperature: avgTemp,
      humidity: avgHumidity,
      timestamp: time,
      localTimestamp: time,
      wind_speed_ms: avgWind,
      solar_radiation: avgSolar,
      direct_radiation: avgDirect,
      diffuse_radiation: avgDiffuse,
      uv_index: isNum(avgUv) ? avgUv : undefined,
      dew_point: dewPoint,
      cloud_cover: avgCloud,
      esi: 0,
      apparent_temp: average(apparent),
      rain_chance: isNum(avgRain) ? avgRain : 0,
      air_quality: aqi,
    } as WeatherForecast
  })

  return {
    forecast,
    ranges: multiModelEnabled ? ranges : null,
    modelWbgt,
    activeModels: models.map(m => m.modelName) as WeatherModelId[],
  }
}

/**
 * Forecast for the Today and Future pages: model state (multi-model setting and per-model
 * toggles) plus the assembled hourly series, with air quality merged in.
 */
export function useForecastSeries(lat: number, lon: number) {
  const modelState = useForecastModels(lat, lon)
  const assumptions = useWbgtAssumptions()

  const { data: airQuality } = useSWR<AirQualityData>(
    ["air-quality-forecast", lat, lon],
    () => fetchAirQuality(lat, lon),
    { refreshInterval: 300000 }
  )

  const series = useMemo(
    () => buildForecastSeries(modelState.models, modelState.multiModelEnabled, airQuality, lat, lon, assumptions),
    [modelState.models, modelState.multiModelEnabled, airQuality, lat, lon, assumptions]
  )

  return { ...modelState, ...series, airQuality }
}
