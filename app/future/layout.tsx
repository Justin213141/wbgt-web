import type { Metadata } from "next"
import type React from "react"

export const metadata: Metadata = { title: "Future" }

export default function FutureLayout({ children }: { children: React.ReactNode }) {
  return children
}
