import type React from "react"
import type { Metadata, Viewport } from "next"

import { Navigation } from "@/components/navigation"
import "./globals.css"

import { Inter } from "next/font/google"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: { default: "WBGT Dashboard", template: "%s · WBGT Dashboard" },
  description: "Heat stress (WBGT) monitoring and forecasts for running in NSW",
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} antialiased`}>
        <Navigation />
        {children}
      </body>
    </html>
  )
}
