import { calculateKongWBGT, type WBGTParams, type WBGTResult } from "./kong-wbgt"
import { DEFAULT_ASSUMPTIONS } from "./wbgt-assumptions"

/** Fixed Sydney weather for the worked example on the About page */
export const WORKED_EXAMPLE: { name: string; summary: string; params: WBGTParams } = {
  name: "Calm noon",
  summary: "Clear sky, 32 °C, 45% humidity, 5 km/h wind, 950 W/m² sun",
  params: {
    latitude: -33.87,
    longitude: 151.21,
    temperature: 32,
    relativeHumidity: 45,
    windSpeed: 5 / 3.6,
    solarRadiation: 950,
    directRadiation: 800,
    diffuseRadiation: 150,
    timestamp: new Date("2026-12-23T13:00:00+11:00"),
  },
}

export const WORKED_EXAMPLE_RESULT: WBGTResult = calculateKongWBGT(WORKED_EXAMPLE.params, DEFAULT_ASSUMPTIONS)
