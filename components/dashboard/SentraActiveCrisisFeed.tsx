/**
 * Active Crisis Feed Component (Stitch Styled)
 * Displays real-time negative sentiment alerts for Spike Monitor
 */
"use client"

import { ExternalLink, ShieldAlert } from "lucide-react"
import { PlatformIcon, formatPlatformLabel } from "@/components/dashboard/PlatformIcon"
import type { SentraCrisisItem } from "@/types/sentra"

interface Props {
  items: SentraCrisisItem[]
  onReplyToCrisis?: (crisis: SentraCrisisItem) => void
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

export function SentraActiveCrisisFeed({ items, onReplyToCrisis }: Props) {
  return (
    <article className="flex flex-col gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-[#0F172A] dark:text-[#F8FAFC]">
            Active Crisis Feed
          </h2>
          <span className="rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#991B1B] tabular-nums dark:bg-red-950/60 dark:text-red-300">
            {items.length} Active
          </span>
        </div>
        <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Sorted by severity</span>
      </header>

      <div className="flex max-h-[380px] flex-col gap-3 overflow-y-auto pr-1">
        {items.length > 0 ? (
          items.map((crisis) => {
            const hasLink = Boolean(crisis.source_url && crisis.source_url !== "#")
            return (
              <div
                key={crisis.id}
                className="flex flex-col gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 transition-colors hover:border-[#94A3B8] dark:border-[#1E293B] dark:bg-[#0B0F17] dark:hover:border-slate-600"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC]">
                      {crisis.title}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getSeverityBadge(
                        crisis.severity
                      )}`}
                    >
                      {crisis.severity}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                    <PlatformIcon platform={crisis.platform} />
                    <span>
                      {formatPlatformLabel(crisis.platform)} • {crisis.source} • {crisis.relative_time}
                    </span>
                  </div>
                </div>

                <p className="line-clamp-2 text-sm italic text-[#0F172A] dark:text-[#E2E8F0]">
                  &ldquo;{crisis.snippet}&rdquo;
                </p>

                <div className="flex items-center justify-end gap-3 pt-1">
                  {hasLink && (
                    <a
                      href={crisis.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] transition-colors hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white"
                    >
                      View Source
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  {onReplyToCrisis && (
                    <button
                      type="button"
                      onClick={() => onReplyToCrisis(crisis)}
                      className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#B10100] hover:text-[#B10100] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:border-red-400 dark:hover:text-red-300"
                    >
                      Reply
                    </button>
                  )}
                </div>
              </div>
            )
          })
        ) : (
          <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-[#E2E8F0] py-10 text-center dark:border-[#1E293B]">
            <ShieldAlert className="mb-2 h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
            <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">Tidak ada crisis aktif</p>
          </div>
        )}
      </div>
    </article>
  )
}

export default SentraActiveCrisisFeed
