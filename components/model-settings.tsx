"use client"

import { useEffect, useState } from "react"
import { Layers } from "lucide-react"
import { getMultiModelPreference, saveMultiModelPreference } from "@/lib/model-preferences"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Label } from "./ui/label"
import { Switch } from "./ui/switch"

export function ModelSettings() {
  const [multiModelEnabled, setMultiModelEnabled] = useState(false)

  // Read after mount so the pre-rendered page and first client render match
  useEffect(() => {
    setMultiModelEnabled(getMultiModelPreference())
  }, [])

  const handleChange = (enabled: boolean) => {
    setMultiModelEnabled(enabled)
    saveMultiModelPreference(enabled)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Layers className="h-5 w-5" />
          Forecast Models
        </CardTitle>
        <CardDescription>Choose what the Today and Future forecasts are based on</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="multimodel-toggle">Multi-model ensemble</Label>
            <p className="text-sm text-muted-foreground">
              {multiModelEnabled
                ? "Averaging BOM ACCESS, GFS, ECMWF and ICON. Turn individual models on or off on the Today page."
                : "Using BOM ACCESS only"}
            </p>
          </div>
          <Switch id="multimodel-toggle" checked={multiModelEnabled} onCheckedChange={handleChange} />
        </div>
      </CardContent>
    </Card>
  )
}
