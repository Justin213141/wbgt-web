export interface WBGTZone {
  level: number
  label: string
  description: string
}

export interface WBGTZoneDefinition extends WBGTZone {
  /** Lower bound (inclusive), °C */
  min: number
  /** Upper bound (exclusive), °C */
  max: number
  /** Indicator colour for dots, chart bands and borders */
  color: string
  /** Panel background behind the zone's own text */
  bg: string
  /** Text colour on the zone's panel background */
  text: string
  /** Text colour class for WBGT values on a white background (all meet WCAG AA 4.5:1) */
  textClass: string
}

/**
 * The single source of truth for performance-based WBGT zones (°C): labels, colours,
 * table dots and chart bands all read from this list. The boundaries come from the owner's
 * own running experience, not from a published standard.
 */
export const WBGT_ZONES: WBGTZoneDefinition[] = [
  {
    level: 0,
    min: -Infinity,
    max: 20,
    label: "Cool",
    description: "Optimal performance conditions",
    color: "#22c55e",
    bg: "#dcfce7",
    text: "#166534",
    textClass: "text-gray-700",
  },
  {
    level: 1,
    min: 20,
    max: 23,
    label: "Warm",
    description: "Minor performance impact",
    color: "#eab308",
    bg: "#fef9c3",
    text: "#854d0e",
    textClass: "text-yellow-700",
  },
  {
    level: 2,
    min: 23,
    max: 26,
    label: "Low Risk",
    description: "Significant performance detriment",
    color: "#f97316",
    bg: "#fed7aa",
    text: "#9a3412",
    textClass: "text-orange-700",
  },
  {
    level: 3,
    min: 26,
    max: 29,
    label: "Medium Risk",
    description: "Major performance detriment",
    color: "#ef4444",
    bg: "#fecaca",
    text: "#991b1b",
    textClass: "text-red-700",
  },
  {
    level: 4,
    min: 29,
    max: Infinity,
    label: "High Risk",
    description: "Severe performance detriment",
    color: "#7e22ce",
    bg: "#e9d5ff",
    text: "#581c87",
    textClass: "text-purple-700",
  },
]

function zoneDefinition(wbgtCelsius: number): WBGTZoneDefinition {
  if (Number.isNaN(wbgtCelsius)) return WBGT_ZONES[0]
  return WBGT_ZONES.find(z => wbgtCelsius < z.max) ?? WBGT_ZONES[WBGT_ZONES.length - 1]
}

export function getWBGTZone(wbgtCelsius: number): WBGTZone {
  const { level, label, description } = zoneDefinition(wbgtCelsius)
  return { level, label, description }
}

export function getWBGTZoneColor(zone: WBGTZone) {
  const def = WBGT_ZONES[zone.level] ?? WBGT_ZONES[WBGT_ZONES.length - 1]
  return { bg: def.bg, text: def.text, border: def.color }
}

/** Indicator colour (dots, bands, borders) for a WBGT value */
export function getWbgtZoneDotColor(wbgt: number): string {
  return zoneDefinition(wbgt).color
}

// ============================================
// Shared Color Utility Functions
// Every class here meets WCAG AA (4.5:1) on a white background.
// ============================================

/** Text color class for a WBGT value, from the zone it falls in */
export function getWbgtTextColor(wbgt: number): string {
  return zoneDefinition(wbgt).textClass
}

/**
 * Text color class for Solar Radiation
 * Fades from gray (100) to dark red (1000+)
 */
export function getSolarRadiationTextColor(sr: number): string {
  if (sr < 100) return "text-gray-500"
  if (sr < 300) return "text-gray-600"
  if (sr < 500) return "text-yellow-700"
  if (sr < 700) return "text-orange-700"
  if (sr < 900) return "text-red-700"
  return "text-red-900"
}

/** Says whether a solar value was measured or forecast (Past table and per-value captions). */
export function getSolarSourceLabel(source?: string, site?: string): string {
  switch (source) {
    case "nsw_air_quality":
      return site ? `Sensor: ${site}` : "Ground sensor"
    case "satellite_seamless":
    case "satellite_best_match":
      return "Satellite"
    default:
      // openmeteo_forecast, openmeteo_archive, or forecast values substituted in
      return "Forecast"
  }
}

/** Weather part of the Now card's SOURCE line: "BOM <station>", "Open-Meteo" or "Forecast" */
export function getWeatherSourceShortLabel(source?: string, stationName?: string): string {
  switch (source) {
    case "bom":
      return stationName ? `BOM ${stationName}` : "BOM"
    case "openmeteo_forecast":
    case "openmeteo_archive":
      return "Open-Meteo"
    default:
      return "Forecast"
  }
}

/** Solar part of the Now card's SOURCE line: "AQ <site>", "Satellite" or "Forecast" */
export function getSolarSourceShortLabel(source?: string, site?: string): string {
  switch (source) {
    case "nsw_air_quality":
      return site ? `AQ ${site}` : "AQ sensor"
    case "satellite_seamless":
    case "satellite_best_match":
      return "Satellite"
    default:
      return "Forecast"
  }
}

/**
 * Text color class for Dew Point
 * <13: green (comfortable), 13-18: yellow, 18-20: orange, 20-23: red, >23: purple (oppressive)
 */
export function getDewPointTextColor(dp: number): string {
  if (dp < 13) return "text-green-700"
  if (dp < 18) return "text-yellow-700"
  if (dp < 20) return "text-orange-700"
  if (dp < 23) return "text-red-700"
  return "text-purple-700"
}

/**
 * Text color class for UV Index
 * <3: gray (low), 3-6: yellow (moderate), 6-8: orange (high), 8-10: red (very high), >10: purple (extreme)
 */
export function getUvIndexTextColor(uv: number): string {
  if (uv < 3) return "text-gray-600"
  if (uv < 6) return "text-yellow-700"
  if (uv < 8) return "text-orange-700"
  if (uv < 10) return "text-red-700"
  return "text-purple-700"
}

/** UV Index category (ARPANSA/WHO scale) */
export function getUvCategory(uv: number): string {
  if (uv <= 2) return "Low"
  if (uv <= 5) return "Moderate"
  if (uv <= 7) return "High"
  if (uv <= 10) return "Very High"
  return "Extreme"
}

/**
 * Text color class for Australian AQI (NEPM standards)
 * Very Good (0-33): green, Good (34-66): blue, Fair (67-99): yellow, Poor (100-149): orange, Very Poor (150+): red
 */
export function getAqiTextColor(aqi: number | undefined | null): string {
  if (aqi === undefined || aqi === null) return "text-gray-500"
  if (aqi <= 33) return "text-green-700"
  if (aqi <= 66) return "text-blue-700"
  if (aqi <= 99) return "text-yellow-700"
  if (aqi <= 149) return "text-orange-700"
  return "text-red-700"
}

/**
 * Text color class for Wind Speed (km/h)
 * <10: gray (calm), 10-20: green (light), 20-30: yellow (moderate), 30-40: orange (fresh), >40: red (strong)
 */
export function getWindSpeedTextColor(windKmh: number): string {
  if (windKmh < 10) return "text-gray-600"
  if (windKmh < 20) return "text-green-700"
  if (windKmh < 30) return "text-yellow-700"
  if (windKmh < 40) return "text-orange-700"
  return "text-red-700"
}

/**
 * Text color class for Temperature
 * <15: blue (cold), 15-20: green (cool), 20-25: yellow (mild), 25-30: orange (warm), >30: red (hot)
 */
export function getTemperatureTextColor(temp: number): string {
  if (temp < 15) return "text-blue-700"
  if (temp < 20) return "text-green-700"
  if (temp < 25) return "text-yellow-700"
  if (temp < 30) return "text-orange-700"
  if (temp < 35) return "text-orange-800"
  return "text-red-700"
}

/**
 * Text color class for Cloud Cover (percentage)
 * 0-20: blue (clear), 20-40: cyan (mostly clear), 40-60: gray (partly cloudy), 60-80: gray-dark (mostly cloudy), >80: slate (overcast)
 */
export function getCloudCoverTextColor(cloud: number): string {
  if (cloud < 20) return "text-blue-700"
  if (cloud < 40) return "text-cyan-700"
  if (cloud < 60) return "text-gray-600"
  if (cloud < 80) return "text-gray-700"
  return "text-slate-800"
}

/** Rain chance text colour */
export const RAIN_TEXT_CLASS = "text-blue-700"

/** m/s to km/h; all wind speeds are displayed in km/h */
export function msToKmh(ms: number): number {
  return ms * 3.6
}

/** Dew point (°C) by the Magnus approximation; NaN when the inputs are unusable */
export function calculateDewPoint(temperature: number, relativeHumidity: number): number {
  if (Number.isNaN(temperature) || Number.isNaN(relativeHumidity) || relativeHumidity <= 0) return NaN
  const a = 17.27
  const b = 237.7
  const alpha = (a * temperature) / (b + temperature) + Math.log(relativeHumidity / 100)
  return (b * alpha) / (a - alpha)
}
