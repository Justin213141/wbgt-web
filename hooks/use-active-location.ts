"use client"

import { useEffect, useState } from "react"
import { DEFAULT_LOCATION, getLocationPreference, type LocationCoordinates } from "@/lib/utils"
import { getSavedLocations, NSW_LOCATIONS } from "@/lib/locations"

// The active location is stored as "lat, lon" rounded to 4 decimals
const near = (a: number, b: number) => Math.abs(a - b) < 0.0005

/** Display name for a location: saved name, the default, a known NSW place, or the coordinates */
export function resolveLocationName(loc: LocationCoordinates): string {
  const saved = getSavedLocations().find(s => near(s.lat, loc.lat) && near(s.lon, loc.lon))
  if (saved) return saved.name
  if (near(loc.lat, DEFAULT_LOCATION.lat) && near(loc.lon, DEFAULT_LOCATION.lon)) return DEFAULT_LOCATION.name
  const known = Object.values(NSW_LOCATIONS).find(l => near(l.lat, loc.lat) && near(l.lon, loc.lon))
  if (known) return known.name
  return `${loc.lat.toFixed(2)}, ${loc.lon.toFixed(2)}`
}

/**
 * The active location, kept in step with Settings (same tab and other tabs).
 * `name` is null until mounted, so the pre-rendered page and first client render match.
 */
export function useActiveLocation(): LocationCoordinates & { name: string | null } {
  const [location, setLocation] = useState<LocationCoordinates>(getLocationPreference)
  const [name, setName] = useState<string | null>(null)

  useEffect(() => {
    const update = () => {
      const next = getLocationPreference()
      setLocation(prev => (prev.lat === next.lat && prev.lon === next.lon ? prev : next))
      setName(resolveLocationName(next))
    }
    update()
    window.addEventListener("storage", update)
    window.addEventListener("locationPreferenceChanged", update)
    return () => {
      window.removeEventListener("storage", update)
      window.removeEventListener("locationPreferenceChanged", update)
    }
  }, [])

  return { lat: location.lat, lon: location.lon, name }
}
