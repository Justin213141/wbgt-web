import type { Metadata } from "next"
import type React from "react"

export const metadata: Metadata = { title: "Past" }

export default function PastLayout({ children }: { children: React.ReactNode }) {
  return children
}
