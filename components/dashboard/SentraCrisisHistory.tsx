/**
 * Crisis History Component
 * Displays persisted crisis data in a filterable table with inline status updates & CSV/PDF exports
 */
"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { History, Download, Printer, ExternalLink } from "lucide-react"
import { PlatformIcon, getPlatformMeta } from "@/components/brand/platform-icon"
import {
  Panel,
  DataTable,
  Pill,
  EmptyState,
  severityPill,
  statusPill,
} from "@/components/dashboard/primitives"
import { cn } from "@/lib/utils"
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
    <Panel
      title={
        <span className="flex items-center gap-2">
          Crisis History
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular">
            {filteredItems.length} isu
          </span>
        </span>
      }
      description="Klaster krisis tersimpan beserta status penanganannya."
      icon={History}
      actions={
        <>
          <select
            aria-label="Filter severity"
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value)
              onTimeRangeChange?.(e.target.value)
            }}
            className="select-base h-8 text-xs"
          >
            <option value="all">Semua severity</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs" onClick={handleExportPDF}>
            <Printer className="h-3.5 w-3.5" />
            PDF
          </Button>
          <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs" onClick={handleExportCSV}>
            <Download className="h-3.5 w-3.5" />
            CSV
          </Button>
        </>
      }
      bodyClassName="p-0"
    >
      {filteredItems.length > 0 ? (
        <DataTable head={["Issue", "Platform", "Mentions", "Severity", "Status", "Date", "Resolution", "Source"]}>
          {filteredItems.map((item) => {
            const isNumericDbId = /^\d+$/.test(item.id)
            return (
              <tr key={item.id} className="group hover:bg-slate-50/70">
                <td className="font-medium text-slate-900">{item.issue}</td>
                <td>
                  <span className="inline-flex items-center gap-2 text-slate-600">
                    <PlatformIcon platform={item.platform} badge size="xs" />
                    {getPlatformMeta(item.platform).label}
                  </span>
                </td>
                <td>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 tabular">
                    {item.mentions}
                  </span>
                </td>
                <td>
                  <Pill className={severityPill(item.severity)} dot>
                    {item.severity}
                  </Pill>
                </td>
                <td>
                  {onUpdateCrisis && isNumericDbId ? (
                    <select
                      aria-label={`Status untuk ${item.issue}`}
                      disabled={updatingId === item.id}
                      value={item.status}
                      onChange={(e) =>
                        handleStatusChange(item, e.target.value as "Monitoring" | "In Progress" | "Resolved")
                      }
                      className={cn(
                        "cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset focus:outline-none disabled:opacity-60",
                        statusPill(item.status)
                      )}
                    >
                      <option value="Monitoring">Monitoring</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  ) : (
                    <Pill className={statusPill(item.status)} dot>
                      {item.status}
                    </Pill>
                  )}
                </td>
                <td className="whitespace-nowrap text-xs text-slate-500 tabular">{item.date}</td>
                <td className="max-w-[200px] truncate text-xs text-slate-500" title={item.resolution}>
                  {item.resolution}
                </td>
                <td>
                  {item.source_url && item.source_url !== "#" ? (
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                    >
                      Buka <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            )
          })}
        </DataTable>
      ) : (
        <EmptyState
          icon={History}
          title="Tidak ada riwayat krisis"
          description="Belum ada isu yang sesuai dengan filter severity saat ini."
        />
      )}
    </Panel>
  )
}

export default SentraCrisisHistory
