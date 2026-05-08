/**
 * Crisis History Component
 * Displays historical crisis data in a table
 */
"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import type { SentraCrisisHistoryItem } from "@/types/sentra"

interface Props {
  items: SentraCrisisHistoryItem[]
  onTimeRangeChange?: (range: string) => void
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

const getStatusStyles = (status: string) => {
  switch (status) {
    case "Resolved":
      return "bg-green-100 text-green-700"
    case "In Progress":
      return "bg-blue-100 text-blue-700"
    default:
      return "bg-gray-100 text-gray-700"
  }
}

export function SentraCrisisHistory({ items, onTimeRangeChange }: Props) {
  const handleExportPDF = () => {
    // Simple print-based PDF export
    window.print()
  }

  const handleExportCSV = () => {
    const headers = ["Issue", "Platform", "Mentions", "Severity", "Status", "Date", "Resolution"]
    const rows = items.map((item) => [
      item.issue,
      item.platform,
      item.mentions.toString(),
      item.severity,
      item.status,
      item.date,
      item.resolution,
    ])

    const csvContent = [headers, ...rows].map((row) => row.join(",")).join("\n")
    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `crisis-history-${new Date().toISOString().split("T")[0]}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <Card className="bg-white shadow-sm border border-gray-200">
      <CardContent className="p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Crisis History</h2>
          <div className="flex space-x-2">
            <select
              className="bg-gray-100 border border-gray-200 rounded-md px-3 py-1.5 text-sm text-gray-700"
              onChange={(e) => onTimeRangeChange?.(e.target.value)}
            >
              <option value="7">Last 7 Days</option>
              <option value="30">Last 30 Days</option>
              <option value="all">All Time</option>
            </select>
            <Button
              variant="outline"
              size="sm"
              className="text-gray-700 border-gray-300"
              onClick={handleExportPDF}
            >
              PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="text-gray-700 border-gray-300"
              onClick={handleExportCSV}
            >
              CSV
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-sm text-gray-500 border-b border-gray-200">
                <th className="pb-3 font-medium">Issue</th>
                <th className="pb-3 font-medium">Platform</th>
                <th className="pb-3 font-medium">Mentions</th>
                <th className="pb-3 font-medium">Severity</th>
                <th className="pb-3 font-medium">Status</th>
                <th className="pb-3 font-medium">Date</th>
                <th className="pb-3 font-medium">Resolution</th>
                <th className="pb-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {items.length > 0 ? (
                items.map((item) => (
                  <tr key={item.id} className="border-b border-gray-100 hover:bg-gray-50 group">
                    <td className="py-3 text-sm text-gray-900 font-medium">{item.issue}</td>
                    <td className="py-3 text-sm text-gray-600">
                      <span className="flex items-center gap-1">
                        {getPlatformIcon(item.platform)} {item.platform}
                      </span>
                    </td>
                    <td className="py-3 text-sm text-gray-600">
                      <span className="bg-gray-100 px-2 py-0.5 rounded text-xs font-medium">
                        {item.mentions} mentions
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`text-xs px-2 py-1 rounded font-medium ${getSeverityStyles(
                          item.severity
                        )}`}
                      >
                        {item.severity}
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`text-xs px-2 py-1 rounded font-medium ${getStatusStyles(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 text-sm text-gray-500">{item.date}</td>
                    <td className="py-3 text-sm text-gray-500 max-w-[200px]">{item.resolution}</td>
                    <td className="py-3">
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[#B10100] hover:underline font-medium opacity-70 group-hover:opacity-100 transition-opacity"
                      >
                        View Source →
                      </a>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-500">
                    No crisis history available
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

export default SentraCrisisHistory

