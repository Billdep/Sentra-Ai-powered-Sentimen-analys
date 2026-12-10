/**
 * Crisis History Component (Stitch Row 4)
 * Filterable table with severity pill toggles, inline status updates, and CSV/PDF export
 */
"use client"

import { useState } from "react"
import { Download, ExternalLink, FileSpreadsheet } from "lucide-react"
import { PlatformIcon, formatPlatformLabel } from "@/components/dashboard/PlatformIcon"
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

const getSeverityBadge = (severity: string) => {
  switch (severity) {
    case "High":
      return "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300"
    case "Medium":
      return "bg-[#FFFBEB] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300"
    default:
      return "bg-[#F1F5F9] text-[#38485D] dark:bg-slate-800 dark:text-slate-300"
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
    <section
      aria-label="Crisis history table"
      className="flex flex-col overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white shadow-sm dark:border-[#1E293B] dark:bg-[#111827]"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4 dark:border-[#1E293B]">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-[#0F172A] dark:text-[#F8FAFC]">
            Crisis History
          </h2>

          <div className="inline-flex items-center gap-1" role="group" aria-label="Filter crisis history by severity">
            {(["all", "high", "medium", "low"] as const).map((level) => {
              const active = severityFilter === level
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => {
                    setSeverityFilter(level)
                    onTimeRangeChange?.(level)
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    active
                      ? "bg-[#FEF2F2] text-[#B10100] dark:bg-red-950/70 dark:text-red-300"
                      : "text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white"
                  }`}
                >
                  {level}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            aria-label="Export CSV"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            aria-label="Export PDF"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>PDF</span>
          </button>
        </div>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#1E293B] dark:bg-[#0B0F17]">
            <tr className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
              <th scope="col" className="min-w-[165px] px-4 py-3 font-medium">
                Issue Category
              </th>
              <th scope="col" className="min-w-[120px] px-4 py-3 font-medium">
                Platform
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Mentions
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Severity
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Status
              </th>
              <th scope="col" className="min-w-[105px] px-4 py-3 font-medium">
                Date
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Resolution Note
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Source
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => {
                const isNumericDbId = /^\d+$/.test(item.id)
                const hasLink = Boolean(item.source_url && item.source_url !== "#")
                return (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#0B0F17]"
                  >
                    <td className="px-4 py-3 text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      {item.issue}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-[13px] text-[#0F172A] dark:text-[#E2E8F0]">
                        <PlatformIcon platform={item.platform} />
                        {formatPlatformLabel(item.platform)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A] tabular-nums dark:bg-[#1E293B] dark:text-[#F8FAFC]">
                        {item.mentions}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getSeverityBadge(
                          item.severity
                        )}`}
                      >
                        {item.severity}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {onUpdateCrisis && isNumericDbId ? (
                        <select
                          aria-label={`Status for ${item.issue}`}
                          disabled={updatingId === item.id}
                          value={item.status}
                          onChange={(e) =>
                            handleStatusChange(
                              item,
                              e.target.value as "Monitoring" | "In Progress" | "Resolved"
                            )
                          }
                          className="cursor-pointer rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#B10100] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC]"
                        >
                          <option value="Monitoring">Monitoring</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                      ) : (
                        <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-medium text-[#0F172A] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F8FAFC]">
                          {item.status}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                      {item.date}
                    </td>
                    <td
                      className="max-w-[220px] truncate px-4 py-3 text-[13px] text-[#64748B] dark:text-[#94A3B8]"
                      title={item.resolution}
                    >
                      {item.resolution}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {hasLink ? (
                        <a
                          href={item.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open source for ${item.issue}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#B10100] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-red-300"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">—</span>
                      )}
                    </td>
                  </tr>
                )
              })
            ) : (
              <tr>
                <td colSpan={8} className="py-10 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                  No crisis history matching filter
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default SentraCrisisHistory
