"use client"

import Link from "next/link"
import { useWbgtAssumptions } from "@/hooks/use-wbgt-assumptions"
import { customAssumptionLabels } from "@/lib/wbgt-assumptions"

/** Says when WBGT is calculated with changed assumptions, so it is not read as the standard estimate */
export function AssumptionsNotice() {
  const custom = customAssumptionLabels(useWbgtAssumptions())
  if (custom.length === 0) return null

  return (
    <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
      WBGT uses your custom assumptions: {custom.join(", ")}.{" "}
      <Link href="/about#assumptions" className="font-medium underline underline-offset-4">
        Change or reset
      </Link>
    </p>
  )
}
