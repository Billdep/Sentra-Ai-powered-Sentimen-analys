/**
 * Crisis History Component
 * Displays persisted crisis data in a filterable table with inline status updates & CSV/PDF exports
 */
"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import type { SentraCrisisHistoryItem } from "@/types/sentra"

interface Props {
  items: SentraCrisisHistoryItem[]
  onTimeRangeChange?: (range: string) => void
  onUpdateCrisis?: (
    id: string,
    status: "Monitoring" | "In Progress" | "Resolved",
    resolution?: string
  ) => Promise<void>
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
      return "bg-green-100 text-green-700 border-green-200"
    case "In Progress":
      return "bg-blue-100 text-blue-700 border-blue-200"
    default:
      return "bg-gray-100 text-gray-700 border-gray-200"
  }
}

const escapeCsv = (val: string) => `"${String(val).replace(/"/g, '""')}"`

export function SentraCrisisHistory({ items, onTimeRangeChange, onUpdateCrisis }: Props) {
  const [severityFilter, setSeverityFilter] = useState<string>("all")
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const filteredItems =
    severityFilter === "all"
      ? items
      : items.filter((item) => item.severity.toLowerCase() === severityFilter.toLowerCase())

  const handleStatusChange = async (
    item: SentraCrisisHistoryItem,
    newStatus: "Monitoring" | "In Progress" | "Resolved"
  ) => {
    if (!onUpdateCrisis) return
    let resolutionNote = item.resolution
    if (newStatus === "Resolved") {
      const prompted = window.prompt(
        `Catatan resolusi untuk "${item.issue}" (opsional):`,
        item.resolution !== "—" ? item.resolution : "Ditangani tim CS & PR"
      )
      if (prompted !== null && prompted.trim()) {
        resolutionNote = prompted.trim()
      }
    }
    setUpdatingId(item.id)
    try {
      await onUpdateCrisis(item.id, newStatus, resolutionNote)
    } finally {
      setUpdatingId(null)
    }
  }

  const handleExportPDF = () => {
    window.print()
  }

  const handleExportCSV = () => {
    const headers = [
      "Issue",
      "Platform",
      "Mentions",
      "Severity",
      "Status",
      "Date",
      "Resolution",
      "Source URL",
    ]
    const rows = filteredItems.map((item) => [
      escapeCsv(item.issue),
      escapeCsv(item.platform),
      item.mentions.toString(),
      escapeCsv(item.severity),
      escapeCsv(item.status),
      escapeCsv(item.date),
      escapeCsv(item.resolution),
      escapeCsv(item.source_url !== "#" ? item.source_url : ""),
    ])

    const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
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
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-gray-900">Crisis History</h2>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-medium">
              {filteredItems.length} isu
            </span>
          </div>
          <div className="flex space-x-2">
            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value)
                onTimeRangeChange?.(e.target.value)
              }}
              className="bg-gray-100 border border-gray-200 rounded-md px-3 py-1.5 text-sm text-gray-700 cursor-pointer"
            >
              <option value="all">All Severities</option>
              <option value="high">High Severity</option>
              <option value="medium">Medium Severity</option>
              <option value="low">Low Severity</option>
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
              {filteredItems.length > 0 ? (
                filteredItems.map((item) => {
                  const isNumericDbId = /^\d+$/.test(item.id)
                  return (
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
                        {onUpdateCrisis && isNumericDbId ? (
                          <select
                            disabled={updatingId === item.id}
                            value={item.status}
                            onChange={(e) =>
                              handleStatusChange(
                                item,
                                e.target.value as "Monitoring" | "In Progress" | "Resolved"
                              )
                            }
                            className={`text-xs px-2 py-1 rounded border font-medium cursor-pointer ${getStatusStyles(
                              item.status
                            )}`}
                          >
                            <option value="Monitoring">Monitoring</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                        ) : (
                          <span
                            className={`text-xs px-2 py-1 rounded font-medium ${getStatusStyles(
                              item.status
                            )}`}
                          >
                            {item.status}
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-sm text-gray-500">{item.date}</td>
                      <td className="py-3 text-sm text-gray-500 max-w-[200px] truncate" title={item.resolution}>
                        {item.resolution}
                      </td>
                      <td className="py-3">
                        {item.source_url && item.source_url !== "#" ? (
                          <a
                            href={item.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-[#B10100] hover:underline font-medium opacity-70 group-hover:opacity-100 transition-opacity"
                          >
                            View Source →
                          </a>
                        ) : (
                          <span className="text-xs text-gray-400 italic">No direct link</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-gray-500">
                    No crisis history matching filter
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
