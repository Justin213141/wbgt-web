"use client"

import { SlidersHorizontal } from "lucide-react"
import { useActiveLocation } from "@/hooks/use-active-location"
import { useWbgtAssumptions } from "@/hooks/use-wbgt-assumptions"
import {
  ASSUMPTION_CONTROLS,
  DEFAULT_ASSUMPTIONS,
  isDefaultAssumptions,
  saveAssumptions,
  type AssumptionControl,
} from "@/lib/wbgt-assumptions"
import { cn } from "@/lib/utils"
import { WbgtEffect } from "./wbgt-effect"
import { Button } from "./ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"

interface OptionGroupProps {
  control: AssumptionControl
  value: number
  onChange: (value: number) => void
}

function OptionGroup({ control, value, onChange }: OptionGroupProps) {
  const descriptionId = `assumption-${control.key}-description`
  return (
    <fieldset aria-describedby={descriptionId}>
      <legend className="text-sm font-semibold">{control.label}</legend>
      <p id={descriptionId} className="mt-1 text-sm text-muted-foreground">
        {control.description}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {control.options.map(option => (
          <label
            key={option.value}
            className={cn(
              "cursor-pointer sm:min-w-28 rounded-lg border px-3 py-2 text-sm transition-colors",
              "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              option.value === value ? "border-primary bg-primary/5" : "hover:bg-muted"
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={`assumption-${control.key}`}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className={cn("block font-medium", option.value === value && "text-primary")}>{option.label}</span>
            <span className="block text-xs text-muted-foreground">
              {option.detail}
              {option.value === DEFAULT_ASSUMPTIONS[control.key] && " (standard)"}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** The four adjustable assumptions, with a live comparison against the standard estimate */
export function AssumptionSettings() {
  const assumptions = useWbgtAssumptions()
  const { name: locationName } = useActiveLocation()
  const isStandard = isDefaultAssumptions(assumptions)

  return (
    <Card id="assumptions" className="scroll-mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          <h2>Assumptions you can change</h2>
        </CardTitle>
        <CardDescription>
          Changes apply to every WBGT on the Today, Past and Future pages, and are saved on this device.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Stays in view while the options scroll, so each choice shows its effect */}
        <div className="sticky top-2 z-10 self-start rounded-lg border bg-card px-3 py-2 shadow-sm lg:order-last lg:p-4">
          <div className="flex min-h-8 items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">
              Effect on WBGT
              {locationName && <span className="ml-1.5 text-xs font-normal text-muted-foreground">{locationName}</span>}
            </h3>
            <Button
              variant="outline"
              size="sm"
              disabled={isStandard}
              aria-label="Reset to standard assumptions"
              onClick={() => saveAssumptions(DEFAULT_ASSUMPTIONS)}
            >
              Reset
            </Button>
          </div>
          <WbgtEffect assumptions={assumptions} />
        </div>

        <div className="space-y-6">
          {ASSUMPTION_CONTROLS.map(control => (
            <OptionGroup
              key={control.key}
              control={control}
              value={assumptions[control.key]}
              onChange={value => saveAssumptions({ ...assumptions, [control.key]: value })}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
