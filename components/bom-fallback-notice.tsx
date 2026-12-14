import {
  type ModelFetchResult,
  type ModelName,
  getModelDisplayName,
  getSuccessfulModels,
  isBomUnavailable,
} from "@/lib/model-fetcher"

interface BomFallbackNoticeProps {
  modelResults: ModelFetchResult[] | undefined
  multiModelEnabled: boolean
}

/**
 * Tells the user when single-model mode is showing a substitute model because the
 * BOM forecast failed. In multimodel mode the model selector already shows BOM's status.
 */
export function BomFallbackNotice({ modelResults, multiModelEnabled }: BomFallbackNoticeProps) {
  if (multiModelEnabled || !modelResults || !isBomUnavailable(modelResults)) return null

  const substitute = getSuccessfulModels(modelResults)[0]
  if (!substitute) return null

  return (
    <div className="rounded-lg border border-muted bg-muted/10 px-4 py-2 text-sm text-muted-foreground">
      BOM forecast is currently unavailable. Showing the {getModelDisplayName(substitute.modelName as ModelName)} forecast instead.
    </div>
  )
}
