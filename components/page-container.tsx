"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { MapPin } from "lucide-react"
import { useActiveLocation } from "@/hooks/use-active-location"

interface PageContainerProps {
  children: ReactNode
  title: string
  description?: string
  /** Shown after the location, e.g. "2:00 PM AEDT" */
  updatedAt?: string
}

export function PageContainer({ children, title, description, updatedAt }: PageContainerProps) {
  const { name } = useActiveLocation()

  return (
    <div className="min-h-screen bg-background pb-20 lg:pb-8 lg:pl-64">
      <div className="mx-auto max-w-7xl p-4 md:p-6 lg:p-8">
        <header className="mb-4 md:mb-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h1 className="text-balance text-2xl font-bold tracking-tight text-foreground md:text-4xl">{title}</h1>
            <p className="flex min-h-5 items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <Link
                href="/settings"
                className="font-medium text-foreground underline-offset-4 hover:underline"
                aria-label={name ? `Location: ${name}. Change in Settings` : "Change location in Settings"}
              >
                {name ?? "\u00a0"}
              </Link>
              {updatedAt && <span>· Updated {updatedAt}</span>}
            </p>
          </div>
          {description && <p className="mt-1 text-pretty text-sm text-muted-foreground md:text-base">{description}</p>}
        </header>
        {children}
      </div>
    </div>
  )
}
