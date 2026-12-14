import type { ModelName } from "./model-fetcher"

/** Models available in the multi-model ensemble, in display order. */
export const ENSEMBLE_MODELS: { name: ModelName; label: string; color: string }[] = [
  { name: "bom_access", label: "BOM ACCESS", color: "#f97316" },
  { name: "gfs_seamless", label: "GFS", color: "#3b82f6" },
  { name: "ecmwf_ifs", label: "ECMWF", color: "#ef4444" },
]

export const ENSEMBLE_MODEL_NAMES = ENSEMBLE_MODELS.map(m => m.name)
export const SINGLE_MODEL_NAMES: ModelName[] = ["bom_access"]

const MULTI_MODEL_KEY = "wbgt-multimodel-enabled"
const SELECTED_MODELS_KEY = "wbgt-selected-models"

function readJson(key: string): unknown {
  if (typeof window === "undefined") return null
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null")
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage unavailable: the choice still applies until the page is left
  }
}

export function getMultiModelPreference(): boolean {
  return readJson(MULTI_MODEL_KEY) === true
}

export function saveMultiModelPreference(enabled: boolean): void {
  writeJson(MULTI_MODEL_KEY, enabled)
}

/** Models switched on for the ensemble. Never empty: defaults to all of them. */
export function getSelectedModelsPreference(): ModelName[] {
  const saved = readJson(SELECTED_MODELS_KEY)
  const selected = Array.isArray(saved) ? ENSEMBLE_MODEL_NAMES.filter(name => saved.includes(name)) : []
  return selected.length > 0 ? selected : ENSEMBLE_MODEL_NAMES
}

export function saveSelectedModelsPreference(models: ModelName[]): void {
  writeJson(SELECTED_MODELS_KEY, models)
}
