"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { fetchModelsWithBomFallback, resolveSelectedModels, type ModelName } from "@/lib/model-fetcher"
import {
  ENSEMBLE_MODEL_NAMES,
  SINGLE_MODEL_NAMES,
  getMultiModelPreference,
  getSelectedModelsPreference,
  saveSelectedModelsPreference,
} from "@/lib/model-preferences"

/**
 * Forecast model data for the Today and Future pages, following the multi-model setting
 * (Settings page) and the per-model toggles (Today page).
 *
 * In multi-model mode every ensemble model is fetched and the toggles only filter the
 * results, so switching a model on or off needs no network request.
 */
export function useForecastModels(lat: number, lon: number) {
  const [multiModelSetting] = useState(getMultiModelPreference)
  const [ensembleSelection, setEnsembleSelection] = useState(getSelectedModelsPreference)

  const fetchedModels = multiModelSetting ? ENSEMBLE_MODEL_NAMES : SINGLE_MODEL_NAMES
  const selectedModels = multiModelSetting ? ensembleSelection : SINGLE_MODEL_NAMES

  const { data: modelResults, error, isLoading } = useSWR(
    ["model-forecast", fetchedModels, lat, lon],
    () => fetchModelsWithBomFallback(lat, lon, fetchedModels),
    {
      refreshInterval: 300000, // 5 minutes
      revalidateOnFocus: false,
    }
  )

  const models = useMemo(
    () => (modelResults ? resolveSelectedModels(modelResults, selectedModels) : []),
    [modelResults, selectedModels]
  )

  const toggleModel = (name: ModelName) => {
    const next = ENSEMBLE_MODEL_NAMES.filter(n => (n === name) !== ensembleSelection.includes(n))
    if (next.length === 0) return // At least one model has to stay on
    setEnsembleSelection(next)
    saveSelectedModelsPreference(next)
  }

  return {
    /** The multi-model setting; per-model toggles only apply when it is on */
    multiModelSetting,
    selectedModels,
    toggleModel,
    modelResults,
    /** Models the forecast is built from */
    models,
    /** True when more than one model is being averaged, so ranges are available */
    multiModelEnabled: models.length > 1,
    error,
    isLoading: isLoading || (!modelResults && !error),
  }
}
