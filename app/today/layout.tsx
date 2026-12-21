import type { Metadata } from "next"
import type React from "react"

export const metadata: Metadata = { title: "Today" }

export default function TodayLayout({ children }: { children: React.ReactNode }) {
  return children
}
