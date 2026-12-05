"use client"

import { Globe, Music2, ShoppingBag } from "lucide-react"
import { cn } from "@/lib/utils"

interface PlatformIconProps {
  platform: string
  className?: string
}

/**
 * Crisp vector platform icons matching the SENTRA Stitch design system (zero raw emojis).
 */
export function PlatformIcon({ platform, className }: PlatformIconProps) {
  const key = platform.toLowerCase().trim()

  if (key.includes("youtube") || key === "yt") {
    return (
      <svg
        className={cn("h-3.5 w-3.5 shrink-0 text-[#DC2626]", className)}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    )
  }

  if (key.includes("instagram") || key === "ig") {
    return (
      <svg
        className={cn("h-3.5 w-3.5 shrink-0 text-slate-900 dark:text-slate-100", className)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    )
  }

  if (key.includes("google") || key.includes("maps") || key === "gmaps") {
    return (
      <svg
        className={cn("h-3.5 w-3.5 shrink-0 text-[#10B981]", className)}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    )
  }

  if (key === "x" || key.includes("twitter")) {
    return (
      <svg
        className={cn("h-3.5 w-3.5 shrink-0 text-slate-900 dark:text-slate-100", className)}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    )
  }

  if (key.includes("tiktok")) {
    return <Music2 className={cn("h-3.5 w-3.5 shrink-0 text-slate-900 dark:text-slate-100", className)} aria-hidden="true" />
  }

  if (key.includes("shopee") || key.includes("tokopedia")) {
    return <ShoppingBag className={cn("h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400", className)} aria-hidden="true" />
  }

  return <Globe className={cn("h-3.5 w-3.5 shrink-0 text-slate-600 dark:text-slate-400", className)} aria-hidden="true" />
}

export function formatPlatformLabel(platform: string): string {
  const key = platform.toLowerCase().trim()
  if (key === "youtube") return "YouTube"
  if (key === "instagram") return "Instagram"
  if (key === "google" || key === "gmaps") return "Google Maps"
  if (key === "twitter" || key === "x") return "X"
  if (key === "tiktok") return "TikTok"
  return platform.charAt(0).toUpperCase() + platform.slice(1)
}
