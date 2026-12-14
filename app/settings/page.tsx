"use client"

import { PageContainer } from "@/components/page-container"
import { LocationSettings } from "@/components/location-settings"
import { ModelSettings } from "@/components/model-settings"
import { DisplaySettings } from "@/components/display-settings"

export default function SettingsPage() {
  return (
    <PageContainer title="Settings" description="Location, forecast models and display options">
      <div className="space-y-6">
        <LocationSettings />
        <ModelSettings />
        <DisplaySettings />
      </div>
    </PageContainer>
  )
}
