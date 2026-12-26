/**
 * The adjustable assumptions behind the WBGT estimate.
 *
 * Single source of truth: the engine (lib/kong-wbgt.ts), the controls and text on the About
 * page, and the "custom assumptions" notice all read from here.
 */

export interface WbgtAssumptions {
  /** Share of the sunlight that reaches the runner: 1 is full sun, 0 is full shade */
  sunExposure: number
  /** Lowest wind used, m/s, at body height (2 m): the airflow of the runner's own movement */
  minWindSpeed: number
  /** Share of sunlight the ground reflects (albedo, 0-1) */
  groundAlbedo: number
  /** Power-law exponent for scaling 10 m wind down to 2 m: higher means more sheltered */
  windExponent: number
}

export type AssumptionKey = keyof WbgtAssumptions

export const DEFAULT_ASSUMPTIONS: WbgtAssumptions = {
  sunExposure: 1,
  // 2.9 m/s is an easy running pace (5:45/km): moving through still air still makes a breeze
  minWindSpeed: 2.9,
  // Distance-weighted average of the owner's two usual routes: 0.20 on suburban footpaths and
  // 0.155 on riverside shared paths. Estimated Dec 2026 from GPS tracks matched to
  // OpenStreetMap surfaces, weighted by how much of the reflected light at globe height (1.1 m)
  // comes from the path and how much from the grass beside it. Good to about 0.04.
  groundAlbedo: 0.18,
  windExponent: 0.15,
}

export interface AssumptionOption {
  value: number
  label: string
  /** The value in plain units, shown under the label */
  detail: string
}

export interface AssumptionControl {
  key: AssumptionKey
  label: string
  /** Why it matters and why the default is what it is */
  description: string
  options: AssumptionOption[]
}

/** Every option a user can pick. Each default above must appear here. */
export const ASSUMPTION_CONTROLS: AssumptionControl[] = [
  {
    key: "sunExposure",
    label: "Shade",
    description:
      "Weather data describes open ground, so the standard estimate assumes full sun. Pick roughly how much of your route is shaded. The reduction applies to all sunlight, direct and scattered.",
    options: [
      { value: 1, label: "Full sun", detail: "No shade" },
      { value: 0.75, label: "Some shade", detail: "A quarter shaded" },
      { value: 0.5, label: "Half shade", detail: "Half shaded" },
      { value: 0.25, label: "Mostly shade", detail: "Three quarters shaded" },
      { value: 0, label: "Full shade", detail: "No sunlight" },
    ],
  },
  {
    key: "minWindSpeed",
    label: "Minimum wind",
    description:
      "Moving creates its own breeze, so wind is never counted as calmer than your pace. The default is an easy run at 2.9 m/s. It is compared with the wind at body height (2 m), after allowing for shelter.",
    options: [
      { value: 0, label: "Standing still", detail: "No minimum" },
      { value: 1.4, label: "Walking", detail: "5 km/h" },
      { value: 2.9, label: "Easy run", detail: "10 km/h, 5:45/km" },
      { value: 4, label: "Fast run", detail: "14 km/h, 4:10/km" },
    ],
  },
  {
    key: "groundAlbedo",
    label: "Ground surface",
    description:
      "Pale ground reflects more sunlight up at you. The default is the mix on our usual runs. Path values include the grass beside them and are estimates, good to about 4 points either way. Only reflection is modelled: dark surfaces also heat up and radiate, which is not counted, so asphalt can be hotter than shown.",
    options: [
      { value: 0.1, label: "Asphalt road", detail: "Reflects 10%" },
      { value: 0.15, label: "Riverside shared path", detail: "Reflects 15%, e.g. Meadowbank" },
      { value: 0.18, label: "Usual mix", detail: "Reflects 18%" },
      { value: 0.2, label: "Suburban footpaths", detail: "Reflects 20%, e.g. Epping" },
      { value: 0.23, label: "Grass oval", detail: "Reflects 23%" },
    ],
  },
  {
    key: "windExponent",
    label: "Wind shelter",
    description:
      "Wind is reported at 10 m above open ground and is slower at body height, more so among buildings and trees. Shelter slows the weather's wind but not the breeze from your own movement.",
    options: [
      { value: 0.15, label: "Open", detail: "79% of reported wind" },
      { value: 0.28, label: "Suburban", detail: "64% of reported wind" },
      { value: 0.4, label: "Built-up or trees", detail: "53% of reported wind" },
    ],
  },
]

const KEYS = Object.keys(DEFAULT_ASSUMPTIONS) as AssumptionKey[]
const STORAGE_KEY = "wbgt-assumptions"
const CHANGE_EVENT = "wbgtAssumptionsChanged"

/** Keeps only values offered in ASSUMPTION_CONTROLS; anything else falls back to the default */
function sanitise(saved: unknown): WbgtAssumptions {
  const result = { ...DEFAULT_ASSUMPTIONS }
  if (typeof saved !== "object" || saved === null) return result
  for (const { key, options } of ASSUMPTION_CONTROLS) {
    const value = (saved as Record<string, unknown>)[key]
    if (options.some(o => o.value === value)) result[key] = value as number
  }
  return result
}

export function isDefaultAssumptions(a: WbgtAssumptions): boolean {
  return KEYS.every(key => a[key] === DEFAULT_ASSUMPTIONS[key])
}

/** Labels of the options that differ from the default, e.g. ["Half shade", "Grass"] */
export function customAssumptionLabels(a: WbgtAssumptions): string[] {
  return ASSUMPTION_CONTROLS.filter(({ key }) => a[key] !== DEFAULT_ASSUMPTIONS[key]).map(
    ({ key, options, label }) => options.find(o => o.value === a[key])?.label ?? label
  )
}

// The current value is cached so readers get the same object until it changes
let cached: WbgtAssumptions | null = null

export function getAssumptions(): WbgtAssumptions {
  if (typeof window === "undefined") return DEFAULT_ASSUMPTIONS
  if (!cached) {
    try {
      cached = sanitise(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"))
    } catch {
      cached = DEFAULT_ASSUMPTIONS
    }
  }
  return cached
}

export function saveAssumptions(next: WbgtAssumptions): void {
  cached = sanitise(next)
  try {
    if (isDefaultAssumptions(cached)) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(cached))
  } catch {
    // Storage unavailable: the choice still applies until the page is closed
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Calls `onChange` when the assumptions change in this tab or another one */
export function subscribeToAssumptions(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== STORAGE_KEY) return
    cached = null
    onChange()
  }
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onStorage)
  }
}
