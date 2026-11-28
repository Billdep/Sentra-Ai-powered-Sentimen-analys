/**
 * Active Crisis Feed Component
 * Displays real-time negative sentiment alerts
 */
"use client"

import { Card, CardContent } from "@/components/ui/card"
import { AlertTriangle } from "lucide-react"
import type { SentraCrisisItem } from "@/types/sentra"

interface Props {
  items: SentraCrisisItem[]
}

const getPlatformIcon = (platform: string): string => {
  const icons: Record<string, string> = {
    twitter: "𝕏",
    instagram: "📷",
    tiktok: "🎵",
    google: "⭐",
    shopee: "🛒",
    tokopedia: "🛍️",
    youtube: "▶️",
    website: "🌐",
  }
  return icons[platform.toLowerCase()] || "📱"
}

const getSeverityStyles = (severity: string) => {
  switch (severity) {
    case "High":
      return "bg-red-100 text-red-700"
    case "Medium":
      return "bg-yellow-100 text-yellow-700"
    default:
      return "bg-green-100 text-green-700"
  }
}

export function SentraActiveCrisisFeed({ items }: Props) {
  return (
    <Card className="bg-white shadow-sm border border-gray-200">
      <CardContent className="p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Active Crisis Feed</h2>
        <div className="space-y-3 max-h-[320px] overflow-y-auto">
          {items.length > 0 ? (
            items.map((crisis) => {
              const hasLink = crisis.source_url && crisis.source_url !== "#"
              const CardWrapper = hasLink ? "a" : "div"
              const linkProps = hasLink
                ? { href: crisis.source_url, target: "_blank", rel: "noopener noreferrer" }
                : {}

              return (
                <CardWrapper
                  key={crisis.id}
                  {...linkProps}
                  className={`block p-3 rounded-lg border border-gray-100 ${
                    hasLink ? "hover:bg-gray-50 hover:border-[#B10100]/30 cursor-pointer" : ""
                  } transition-all group`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-medium text-sm text-gray-900 group-hover:text-[#B10100]">
                      {crisis.title}
                    </h3>
                    <span
                      className={`text-xs px-2 py-0.5 rounded font-medium ${getSeverityStyles(
                        crisis.severity
                      )}`}
                    >
                      {crisis.severity}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2 line-clamp-2">&quot;{crisis.snippet}&quot;</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center text-xs text-gray-400">
                      <span className="mr-1">{getPlatformIcon(crisis.platform)}</span>
                      <span>{crisis.platform}</span>
                      <span className="mx-2">•</span>
                      <span>{crisis.source}</span>
                      <span className="mx-2">•</span>
                      <span>{crisis.relative_time}</span>
                    </div>
                    {hasLink ? (
                      <span className="text-xs text-[#B10100] opacity-0 group-hover:opacity-100 transition-opacity font-medium">
                        View Source →
                      </span>
                    ) : (
                      <span className="text-xs text-gray-300">
                        No direct link
                      </span>
                    )}
                  </div>
                </CardWrapper>
              )
            })
          ) : (
            <div className="text-center py-8 text-gray-500">
              <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-gray-300" />
              <p className="text-sm">Tidak ada crisis aktif</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default SentraActiveCrisisFeed

