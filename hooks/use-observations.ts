"use client"

import { useMemo } from "react"
import useSWR from "swr"
import { useWbgtAssumptions } from "@/hooks/use-wbgt-assumptions"
import { calculateObservationWbgt, fetchObservations } from "@/lib/api"
import type { WeatherObservation } from "@/lib/types"

/**
 * Recent observations with WBGT calculated under the current assumptions (Today and Past
 * pages). `observations` is undefined until the first load finishes.
 */
export function useObservations(lat: number, lon: number) {
  const assumptions = useWbgtAssumptions()

  const { data, error } = useSWR(["observations", lat, lon], () => fetchObservations(lat, lon), {
    refreshInterval: 60000,
  })

  const observations = useMemo(
    () =>
      data?.map(o => ({ ...o, wbgt: calculateObservationWbgt(o, lat, lon, assumptions) }) as WeatherObservation),
    [data, lat, lon, assumptions]
  )

  return { observations, assumptions, error }
}
