"use client"

import { SlidersHorizontal } from "lucide-react"
import { useWbgtAssumptions } from "@/hooks/use-wbgt-assumptions"
import {
  ASSUMPTION_CONTROLS,
  DEFAULT_ASSUMPTIONS,
  isDefaultAssumptions,
  saveAssumptions,
  type AssumptionControl,
} from "@/lib/wbgt-assumptions"
import { WBGT_SAMPLES, sampleWbgt } from "@/lib/wbgt-samples"
import { getWbgtTextColor, getWbgtZoneDotColor } from "@/lib/weather-utils"
import { cn } from "@/lib/utils"
import { Button } from "./ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"

function WbgtValue({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: getWbgtZoneDotColor(value) }} aria-hidden="true" />
      <span className={cn("font-semibold tabular-nums", getWbgtTextColor(value))}>{value.toFixed(1)}°</span>
    </span>
  )
}

/** "+1.3", "−0.4", or "0.0" when they agree to one decimal */
function formatChange(value: number, standard: number): string {
  const change = Number(value.toFixed(1)) - Number(standard.toFixed(1))
  const size = Math.abs(change).toFixed(1)
  if (size === "0.0") return size
  return `${change > 0 ? "+" : "−"}${size}`
}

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
            <h3 className="text-sm font-semibold">Effect on WBGT</h3>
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
          <table className="mt-1 w-full text-xs lg:text-sm">
            <thead>
              <tr className="text-left text-muted-foreground lg:text-xs">
                <th scope="col" className="pb-1 pr-2 font-medium">Example</th>
                <th scope="col" className="pb-1 pr-2 font-medium">Standard</th>
                <th scope="col" className="pb-1 pr-2 font-medium">Yours</th>
                <th scope="col" className="pb-1 text-right font-medium">Change</th>
              </tr>
            </thead>
            <tbody>
              {WBGT_SAMPLES.map(sample => {
                const standard = sampleWbgt(sample, DEFAULT_ASSUMPTIONS).wbgt
                const yours = sampleWbgt(sample, assumptions).wbgt
                return (
                  <tr key={sample.name} className="border-t align-top">
                    <th scope="row" className="py-1 pr-2 text-left font-normal lg:py-1.5">
                      {sample.name}
                      <span className="hidden text-xs text-muted-foreground lg:block">{sample.summary}</span>
                    </th>
                    <td className="py-1 pr-2 lg:py-1.5"><WbgtValue value={standard} /></td>
                    <td className="py-1 pr-2 lg:py-1.5"><WbgtValue value={yours} /></td>
                    <td className="py-1 text-right tabular-nums lg:py-1.5">{formatChange(yours, standard)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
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
