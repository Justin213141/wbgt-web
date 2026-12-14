import { type ModelName, type NormalizedWeatherData, getModelDisplayName } from "@/lib/model-fetcher"

interface ModelFallbackNoticeProps {
  selectedModels: ModelName[]
  /** Models the displayed forecast is built from */
  models: NormalizedWeatherData[]
}

/** Tells the user when none of the selected models loaded and a substitute is being shown. */
export function ModelFallbackNotice({ selectedModels, models }: ModelFallbackNoticeProps) {
  const shown = models[0]?.modelName as ModelName | undefined
  if (!shown || selectedModels.includes(shown)) return null

  const missing = selectedModels.map(getModelDisplayName)

  return (
    <div className="rounded-lg border border-muted bg-muted/10 px-4 py-2 text-sm text-muted-foreground">
      {missing.join(" and ")} forecast is currently unavailable. Showing the {getModelDisplayName(shown)} forecast instead.
    </div>
  )
}
