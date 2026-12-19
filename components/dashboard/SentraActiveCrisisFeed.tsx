/**
 * Active Crisis Feed Component
 * Displays real-time negative sentiment alerts
 */
"use client"

import { AlertTriangle, ArrowUpRight, CheckCircle2 } from "lucide-react"
import { PlatformIcon, getPlatformMeta } from "@/components/brand/platform-icon"
import { Panel, Pill, EmptyState, severityPill } from "@/components/dashboard/primitives"
import { cn } from "@/lib/utils"
import type { SentraCrisisItem } from "@/types/sentra"

interface Props {
  items: SentraCrisisItem[]
}

export function SentraActiveCrisisFeed({ items }: Props) {
  return (
    <Panel
      title={
        <span className="flex items-center gap-2">
          Active Crisis Feed
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular">
            {items.length}
          </span>
        </span>
      }
      description="Daftar komentar negatif terbaru yang membutuhkan perhatian tim."
      icon={AlertTriangle}
      bodyClassName="p-0"
    >
      <div className="scrollbar-thin max-h-[380px] divide-y divide-slate-100 overflow-y-auto">
        {items.length > 0 ? (
          items.map((crisis) => {
            const hasLink = crisis.source_url && crisis.source_url !== "#"
            const Wrapper = hasLink ? "a" : "div"
            const linkProps = hasLink
              ? { href: crisis.source_url, target: "_blank", rel: "noopener noreferrer" }
              : {}

            return (
              <Wrapper
                key={crisis.id}
                {...linkProps}
                className={cn(
                  "group flex gap-3.5 px-5 py-4 transition-colors sm:px-6",
                  hasLink && "cursor-pointer hover:bg-slate-50/80"
                )}
              >
                <PlatformIcon platform={crisis.platform} badge size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 transition-colors group-hover:text-brand-600">
                      {crisis.title}
                    </h3>
                    <Pill className={severityPill(crisis.severity)} dot>
                      {crisis.severity}
                    </Pill>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    &ldquo;{crisis.snippet}&rdquo;
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="font-medium text-slate-600">
                        {getPlatformMeta(crisis.platform).label}
                      </span>
                      <span>·</span>
                      <span className="truncate">{crisis.source}</span>
                      <span>·</span>
                      <span className="whitespace-nowrap">{crisis.relative_time}</span>
                    </div>
                    {hasLink ? (
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-brand-600 opacity-0 transition-opacity group-hover:opacity-100">
                        Buka sumber <ArrowUpRight className="h-3 w-3" />
                      </span>
                    ) : (
                      <span className="shrink-0 text-[10px] text-slate-400">Tanpa link langsung</span>
                    )}
                  </div>
                </div>
              </Wrapper>
            )
          })
        ) : (
          <EmptyState
            icon={CheckCircle2}
            title="Tidak ada crisis aktif"
            description="Belum ada lonjakan komentar negatif yang terdeteksi saat ini."
          />
        )}
      </div>
    </Panel>
  )
}

export default SentraActiveCrisisFeed
