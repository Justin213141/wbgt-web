"use client"

import { TriangleAlert } from "lucide-react"
import type { ModelFetchResult, ModelName } from "@/lib/model-fetcher"
import { ENSEMBLE_MODELS } from "@/lib/model-preferences"
import { cn } from "@/lib/utils"

interface ModelTogglesProps {
  selectedModels: ModelName[]
  onToggle: (name: ModelName) => void
  modelResults: ModelFetchResult[] | undefined
}

/** Switches individual forecast models in and out of the multi-model average. */
export function ModelToggles({ selectedModels, onToggle, modelResults }: ModelTogglesProps) {
  return (
    <div role="group" aria-label="Forecast models" className="flex flex-wrap items-center gap-2">
      {ENSEMBLE_MODELS.map(({ name, label, color }) => {
        const isOn = selectedModels.includes(name)
        const isLastOn = isOn && selectedModels.length === 1
        const results = modelResults?.filter(r => r.modelName === name) ?? []
        const isUnavailable = results.length > 0 && results.every(r => r.status === "error")

        return (
          <button
            key={name}
            type="button"
            aria-pressed={isOn}
            aria-disabled={isLastOn}
            title={isLastOn ? "At least one model must stay on" : undefined}
            onClick={() => onToggle(name)}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isOn ? "border-foreground/30 bg-muted font-medium" : "border-dashed text-muted-foreground",
              isLastOn ? "cursor-not-allowed" : "cursor-pointer hover:bg-muted/60"
            )}
          >
            <span
              className="h-2 w-2 rounded-full border"
              style={{ borderColor: color, backgroundColor: isOn ? color : "transparent" }}
            />
            {label}
            {isUnavailable && (
              <>
                <TriangleAlert className="h-3.5 w-3.5 text-red-500" aria-hidden="true" />
                <span className="sr-only">(unavailable)</span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}
