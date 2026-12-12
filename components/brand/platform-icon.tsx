import { Globe, Instagram, MapPin, Music2, ShoppingBag, ShoppingCart, Youtube } from "lucide-react"
import { cn } from "@/lib/utils"

function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.32l4.37 5.78L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.09 14.43Z" />
    </svg>
  )
}

const PLATFORM_META: Record<
  string,
  { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  youtube: { label: "YouTube", icon: Youtube, tone: "bg-red-50 text-red-600 ring-red-100" },
  instagram: { label: "Instagram", icon: Instagram, tone: "bg-pink-50 text-pink-600 ring-pink-100" },
  twitter: { label: "X (Twitter)", icon: XLogo, tone: "bg-slate-100 text-slate-900 ring-slate-200" },
  x: { label: "X", icon: XLogo, tone: "bg-slate-100 text-slate-900 ring-slate-200" },
  google: { label: "Google Maps", icon: MapPin, tone: "bg-blue-50 text-blue-600 ring-blue-100" },
  tiktok: { label: "TikTok", icon: Music2, tone: "bg-slate-100 text-slate-900 ring-slate-200" },
  shopee: { label: "Shopee", icon: ShoppingCart, tone: "bg-orange-50 text-orange-600 ring-orange-100" },
  tokopedia: { label: "Tokopedia", icon: ShoppingBag, tone: "bg-emerald-50 text-emerald-600 ring-emerald-100" },
  website: { label: "Website", icon: Globe, tone: "bg-slate-100 text-slate-600 ring-slate-200" },
}

export function getPlatformMeta(platform: string) {
  const key = (platform || "").toLowerCase()
  return (
    PLATFORM_META[key] ?? {
      label: platform ? platform.charAt(0).toUpperCase() + platform.slice(1) : "Unknown",
      icon: Globe,
      tone: "bg-slate-100 text-slate-600 ring-slate-200",
    }
  )
}

interface PlatformIconProps {
  platform: string
  className?: string
  /** Render inside a tinted rounded badge */
  badge?: boolean
  size?: "xs" | "sm" | "md"
}

export function PlatformIcon({ platform, className, badge = false, size = "sm" }: PlatformIconProps) {
  const meta = getPlatformMeta(platform)
  const Icon = meta.icon
  const iconSize = size === "xs" ? "h-3 w-3" : size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"

  if (!badge) return <Icon className={cn(iconSize, "shrink-0", className)} />

  const box = size === "xs" ? "h-5 w-5 rounded-md" : size === "sm" ? "h-7 w-7 rounded-lg" : "h-9 w-9 rounded-xl"
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center ring-1 ring-inset", box, meta.tone, className)}>
      <Icon className={iconSize} />
    </span>
  )
}

export default PlatformIcon
