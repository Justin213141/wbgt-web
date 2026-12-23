import { calculateKongWBGT, type WBGTParams, type WBGTResult } from "./kong-wbgt"
import type { WbgtAssumptions } from "./wbgt-assumptions"

export interface WbgtSample {
  name: string
  /** Plain-language summary of the inputs */
  summary: string
  params: WBGTParams
}

const SYDNEY = { latitude: -33.87, longitude: 151.21 }

/** Fixed Sydney weather used on the About page to show what the assumptions change */
export const WBGT_SAMPLES: WbgtSample[] = [
  {
    name: "Calm noon",
    summary: "Clear sky, 32 °C, 45% humidity, 5 km/h wind, 950 W/m² sun",
    params: {
      ...SYDNEY,
      temperature: 32,
      relativeHumidity: 45,
      windSpeed: 5 / 3.6,
      solarRadiation: 950,
      directRadiation: 800,
      diffuseRadiation: 150,
      timestamp: new Date("2026-12-23T13:00:00+11:00"),
    },
  },
  {
    name: "Windy afternoon",
    summary: "Clear sky, 30 °C, 50% humidity, 25 km/h wind, 700 W/m² sun",
    params: {
      ...SYDNEY,
      temperature: 30,
      relativeHumidity: 50,
      windSpeed: 25 / 3.6,
      solarRadiation: 700,
      directRadiation: 560,
      diffuseRadiation: 140,
      timestamp: new Date("2026-12-23T16:00:00+11:00"),
    },
  },
  {
    name: "Humid morning",
    summary: "22 °C, 85% humidity, 4 km/h wind, 250 W/m² sun",
    params: {
      ...SYDNEY,
      temperature: 22,
      relativeHumidity: 85,
      windSpeed: 4 / 3.6,
      solarRadiation: 250,
      directRadiation: 150,
      diffuseRadiation: 100,
      timestamp: new Date("2026-12-23T07:00:00+11:00"),
    },
  },
]

export const sampleWbgt = (sample: WbgtSample, assumptions: WbgtAssumptions): WBGTResult =>
  calculateKongWBGT(sample.params, assumptions)
