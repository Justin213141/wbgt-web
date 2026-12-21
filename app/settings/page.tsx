"use client"

import { PageContainer } from "@/components/page-container"
import { LocationSettings } from "@/components/location-settings"
import { ModelSettings } from "@/components/model-settings"

export default function SettingsPage() {
  return (
    <PageContainer title="Settings" description="Location and forecast models">
      <div className="space-y-6">
        <LocationSettings />
        <ModelSettings />
      </div>
    </PageContainer>
  )
}
