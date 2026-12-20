"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "./ui/select"
import { resolveLocationName } from "@/hooks/use-active-location"
import { getLocationPreference } from "@/lib/utils"
import { MapPin, Loader2, Plus, Trash2, Check } from "lucide-react"
import {
  NSW_LOCATIONS,
  getLocationsList,
  getSavedLocations,
  saveLocation,
  removeLocation,
  setActiveLocation,
  clearActiveLocation,
  hasActiveLocation,
  generateLocationId,
  type SavedLocation,
} from "@/lib/locations"

const near = (a: number, b: number) => Math.abs(a - b) < 0.0005

const UNDO_MS = 6000

export function LocationSettings() {
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([])
  const [activeCoords, setActiveCoords] = useState<{ lat: number; lon: number } | null>(null)
  const [activeName, setActiveName] = useState<string | null>(null)
  const [isDefault, setIsDefault] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [coordsError, setCoordsError] = useState<string | null>(null)
  const [removed, setRemoved] = useState<{ location: SavedLocation; wasActive: boolean } | null>(null)

  // For adding new locations
  const [selectedKnownLocation, setSelectedKnownLocation] = useState<string>("")
  const [customCoords, setCustomCoords] = useState("")
  const [customName, setCustomName] = useState("")

  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const knownLocations = getLocationsList()

  const activeLocationId =
    activeCoords && !isDefault
      ? savedLocations.find((loc) => near(loc.lat, activeCoords.lat) && near(loc.lon, activeCoords.lon))?.id ?? null
      : null

  const refresh = useCallback(() => {
    const pref = getLocationPreference()
    setSavedLocations(getSavedLocations())
    setActiveCoords({ lat: pref.lat, lon: pref.lon })
    setActiveName(resolveLocationName(pref))
    setIsDefault(!hasActiveLocation())
  }, [])

  useEffect(() => {
    refresh()
    window.addEventListener("locationPreferenceChanged", refresh)
    window.addEventListener("storage", refresh)
    return () => {
      window.removeEventListener("locationPreferenceChanged", refresh)
      window.removeEventListener("storage", refresh)
      if (successTimer.current) clearTimeout(successTimer.current)
      if (undoTimer.current) clearTimeout(undoTimer.current)
    }
  }, [refresh])

  const handleActivateLocation = (location: SavedLocation) => {
    setActiveLocation(location)
    setShowSuccess(true)
    if (successTimer.current) clearTimeout(successTimer.current)
    successTimer.current = setTimeout(() => setShowSuccess(false), 2000)
  }

  const handleAddKnownLocation = () => {
    if (!selectedKnownLocation) return

    const location = NSW_LOCATIONS[selectedKnownLocation]
    if (!location) return

    const newSaved: SavedLocation = {
      id: generateLocationId(location.name, location.lat, location.lon),
      name: location.name,
      lat: location.lat,
      lon: location.lon,
      isCustom: false,
    }

    const updated = saveLocation(newSaved)
    setSavedLocations(updated)
    setSelectedKnownLocation("")

    // Auto-activate if it's the first location
    if (updated.length === 1) {
      handleActivateLocation(newSaved)
    }
  }

  const handleAddCustomLocation = () => {
    if (!customCoords.trim()) return

    const parts = customCoords.split(",").map((s) => s.trim())
    const lat = Number(parts[0])
    const lon = Number(parts[1])
    if (parts.length !== 2 || parts.some((p) => p === "") || Number.isNaN(lat) || Number.isNaN(lon)) {
      setCoordsError("Enter coordinates as latitude, longitude (for example -33.87, 151.21).")
      return
    }
    if (lat < -90 || lat > 90) {
      setCoordsError("Latitude must be between -90 and 90.")
      return
    }
    if (lon < -180 || lon > 180) {
      setCoordsError("Longitude must be between -180 and 180.")
      return
    }

    const name = customName.trim() || `${lat.toFixed(4)}, ${lon.toFixed(4)}`

    const newSaved: SavedLocation = {
      id: generateLocationId(name, lat, lon),
      name,
      lat,
      lon,
      isCustom: true,
    }

    const updated = saveLocation(newSaved)
    setSavedLocations(updated)
    setCustomCoords("")
    setCustomName("")
    setCoordsError(null)

    // Auto-activate if it's the first location
    if (updated.length === 1) {
      handleActivateLocation(newSaved)
    }
  }

  const handleUseCurrentLocation = () => {
    setGeoError(null)
    if (!("geolocation" in navigator)) {
      setGeoError("Location isn't supported by this browser.")
      return
    }
    setIsLoading(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        const name = "Current Location"

        const newSaved: SavedLocation = {
          id: generateLocationId(name, latitude, longitude),
          name,
          lat: latitude,
          lon: longitude,
          isCustom: true,
        }

        const updated = saveLocation(newSaved)
        setSavedLocations(updated)
        handleActivateLocation(newSaved)
        setIsLoading(false)
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setGeoError("Location permission was denied. Allow location access in your browser settings and try again.")
        } else if (error.code === error.TIMEOUT) {
          setGeoError("Getting your location timed out. Try again.")
        } else {
          setGeoError("Your position is unavailable right now. Try again, or add coordinates manually.")
        }
        setIsLoading(false)
      },
    )
  }

  const handleRemoveLocation = (location: SavedLocation) => {
    const wasActive = location.id === activeLocationId
    const updated = removeLocation(location.id)
    setSavedLocations(updated)

    if (wasActive) {
      if (updated.length > 0) {
        // Activate the first remaining location
        handleActivateLocation(updated[0])
      } else {
        // Nothing left to show: fall back to the default location
        clearActiveLocation()
      }
    }

    setRemoved({ location, wasActive })
    if (undoTimer.current) clearTimeout(undoTimer.current)
    undoTimer.current = setTimeout(() => setRemoved(null), UNDO_MS)
  }

  const handleUndoRemove = () => {
    if (!removed) return
    const updated = saveLocation(removed.location)
    setSavedLocations(updated)
    if (removed.wasActive) {
      handleActivateLocation(removed.location)
    }
    if (undoTimer.current) clearTimeout(undoTimer.current)
    setRemoved(null)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-5 w-5" />
          Location Preferences
        </CardTitle>
        <CardDescription>
          Save multiple locations and switch between them
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Active location */}
        <p className="text-sm font-medium">
          Active: {activeName ?? "..."}
          {activeName && isDefault ? " (default)" : ""}
        </p>

        {/* Saved Locations */}
        {savedLocations.length > 0 && (
          <div className="space-y-2">
            <Label>Saved Locations</Label>
            <div className="space-y-2">
              {savedLocations.map((loc) => (
                <div
                  key={loc.id}
                  className={`flex items-center justify-between p-3 rounded-md border ${
                    activeLocationId === loc.id
                      ? "border-primary bg-primary/5"
                      : "border-border"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {activeLocationId === loc.id && (
                      <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                    )}
                    <div>
                      <div className="font-medium">{loc.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {loc.lat.toFixed(4)}, {loc.lon.toFixed(4)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeLocationId !== loc.id && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleActivateLocation(loc)}
                      >
                        Use
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveLocation(loc)}
                      aria-label={`Remove ${loc.name}`}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div role="status" aria-live="polite" className="empty:hidden space-y-1">
          {showSuccess && (
            <p className="text-sm text-green-700">Location activated!</p>
          )}
          {removed && (
            <p className="flex items-center gap-2 text-sm">
              <span>Removed {removed.location.name} ·</span>
              <Button variant="link" size="sm" className="h-auto p-0" onClick={handleUndoRemove}>
                Undo
              </Button>
            </p>
          )}
        </div>

        {/* Add from Known Locations */}
        <div className="space-y-2">
          <Label htmlFor="nsw-location">Add from NSW Locations</Label>
          <div className="flex gap-2">
            <Select
              value={selectedKnownLocation}
              onValueChange={setSelectedKnownLocation}
            >
              <SelectTrigger id="nsw-location" className="flex-1">
                <SelectValue placeholder="Select a location..." />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Sydney Metro</SelectLabel>
                  {knownLocations
                    .filter((loc) =>
                      ["sydney", "parramatta", "bondi", "manly", "chatswood", "penrith",
                       "liverpool", "campbelltown", "hornsby", "sutherland", "cronulla",
                       "blacktown", "bankstown", "strathfield", "burwood", "ryde",
                       "epping", "castle_hill", "dee_why", "mona_vale", "richmond",
                       "windsor", "olympic_park"].includes(loc.key)
                    )
                    .map((loc) => (
                      <SelectItem key={loc.key} value={loc.key}>
                        {loc.name}
                      </SelectItem>
                    ))}
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>Regional NSW</SelectLabel>
                  {knownLocations
                    .filter((loc) =>
                      ["wollongong", "newcastle", "gosford", "katoomba", "bathurst",
                       "orange", "dubbo", "tamworth", "armidale", "coffs_harbour",
                       "port_macquarie", "byron_bay", "lismore", "tweed_heads",
                       "albury", "wagga_wagga", "broken_hill", "nowra", "batemans_bay",
                       "ulladulla", "moree", "griffith"].includes(loc.key)
                    )
                    .map((loc) => (
                      <SelectItem key={loc.key} value={loc.key}>
                        {loc.name}
                      </SelectItem>
                    ))}
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>ACT</SelectLabel>
                  {knownLocations
                    .filter((loc) => ["canberra", "queanbeyan"].includes(loc.key))
                    .map((loc) => (
                      <SelectItem key={loc.key} value={loc.key}>
                        {loc.name}
                      </SelectItem>
                    ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Button
              onClick={handleAddKnownLocation}
              disabled={!selectedKnownLocation}
              aria-label="Add location"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Add Custom Coordinates */}
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="custom-coords">Add Custom Coordinates</Label>
            <Input
              id="custom-coords"
              placeholder="-33.87, 151.21"
              value={customCoords}
              onChange={(e) => {
                setCustomCoords(e.target.value)
                setCoordsError(null)
              }}
              aria-invalid={coordsError ? true : undefined}
              aria-describedby={coordsError ? "custom-coords-error" : undefined}
            />
            {coordsError && (
              <p id="custom-coords-error" role="alert" className="text-sm text-destructive">
                {coordsError}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="custom-name">Name (optional)</Label>
              <Input
                id="custom-name"
                placeholder="e.g. Home"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
              />
            </div>
            <Button
              onClick={handleAddCustomLocation}
              disabled={!customCoords.trim()}
              aria-label="Add coordinates"
              className="w-full sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              <span className="sm:hidden">Add coordinates</span>
            </Button>
          </div>
        </div>

        {/* Use Current Location */}
        <Button
          variant="outline"
          onClick={handleUseCurrentLocation}
          disabled={isLoading}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Getting location...
            </>
          ) : (
            <>
              <MapPin className="mr-2 h-4 w-4" />
              Use Current GPS Location
            </>
          )}
        </Button>
        {geoError && (
          <p role="alert" className="text-sm text-destructive">
            {geoError}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
