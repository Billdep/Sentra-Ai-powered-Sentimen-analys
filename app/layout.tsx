import type React from "react"
import type { Metadata, Viewport } from "next"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import "./globals.css"
import { ThemeProvider } from "next-themes"

export const metadata: Metadata = {
  title: "SENTRA by Roxvest — AI-Powered Sentiment & Crisis Detection",
  description:
    "SENTRA monitors digital conversations in real-time, detects sentiment spikes, and guides your team with AI-powered insights.",
}

export const viewport: Viewport = {
  themeColor: "#B10100",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="id" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans">
        {/* App UI is designed for light mode; force it to avoid half-dark components */}
        <ThemeProvider attribute="class" forcedTheme="light" defaultTheme="light" disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
