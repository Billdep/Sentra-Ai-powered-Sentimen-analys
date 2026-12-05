/**
 * Sentiment Distribution Component (Stitch Bento Row 1 + Row 2)
 * Displays 4 KPI Bento Cards + 5:7 Asymmetric Sentiment Donut & Active Crisis Feed
 */
"use client"

import React, { useState } from "react"
import { ExternalLink, MessageSquare, ShieldAlert } from "lucide-react"
import { PlatformIcon, formatPlatformLabel } from "@/components/dashboard/PlatformIcon"
import type {
  SentraSummary,
  SentraMeta,
  SentraSentimentBucket,
  SentraCrisisItem,
  SentraPlatformBreakdown,
} from "@/types/sentra"

interface Props {
  summary: SentraSummary
  meta: SentraMeta
  distribution: SentraSentimentBucket[]
  crisisFeed?: SentraCrisisItem[]
  platformBreakdown?: Record<string, SentraPlatformBreakdown>
  negativeDelta?: number | null
  onReplyToCrisis?: (crisis: SentraCrisisItem) => void
}

const getSeverityBadgeClasses = (severity: string) => {
  switch (severity) {
    case "High":
      return "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300"
    case "Medium":
      return "bg-[#FFFBEB] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300"
    default:
      return "bg-[#F1F5F9] text-[#38485D] dark:bg-slate-800 dark:text-slate-300"
  }
}

export function SentraSentimentDistribution({
  summary,
  meta,
  crisisFeed = [],
  platformBreakdown,
  negativeDelta = null,
  onReplyToCrisis,
}: Props) {
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null)
  const [activeSegment, setActiveSegment] = useState<string | null>(null)
  const [selectedPlatform, setSelectedPlatform] = useState<string>("all")

  const activeSummary =
    selectedPlatform !== "all" && platformBreakdown?.[selectedPlatform.toLowerCase()]
      ? platformBreakdown[selectedPlatform.toLowerCase()]
      : selectedPlatform !== "all"
      ? {
          total_comments: 0,
          positive: 0,
          neutral: 0,
          negative: 0,
          positive_ratio: 0,
          neutral_ratio: 0,
          negative_ratio: 0,
        }
      : summary

  const filteredCrisisFeed =
    selectedPlatform === "all"
      ? crisisFeed
      : crisisFeed.filter((c) => c.platform.toLowerCase() === selectedPlatform.toLowerCase())

  const positivePercent = Math.round(activeSummary.positive_ratio * 100)
  const neutralPercent = Math.round(activeSummary.neutral_ratio * 100)
  const negativePercent = Math.round(activeSummary.negative_ratio * 100)

  // Compute Business Health Score (0-100) from real sentiment ratios
  const healthScore =
    activeSummary.total_comments > 0
      ? Math.round(
          Math.max(0, Math.min(100, 50 + (activeSummary.positive_ratio - activeSummary.negative_ratio) * 50))
        )
      : 0

  const healthGaugeCircumference = 106.8
  const healthGaugeOffset = healthGaugeCircumference * (1 - healthScore / 100)

  const healthStatus =
    healthScore >= 70
      ? {
          label: negativeDelta !== null && negativeDelta < 0 ? `+${Math.abs(negativeDelta)} Improving` : "Healthy",
          badgeClass: "bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300",
          ringClass: "text-[#10B981]",
        }
      : healthScore >= 45
      ? {
          label: "Watch closely",
          badgeClass: "bg-[#FFFBEB] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300",
          ringClass: "text-[#F59E0B]",
        }
      : {
          label: "Needs action",
          badgeClass: "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300",
          ringClass: "text-[#DC2626]",
        }

  const alertBadge =
    meta.alert_level === "Critical" || meta.alert_level === "High"
      ? {
          label: "Action",
          badgeClass: "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300",
        }
      : meta.alert_level === "Medium"
      ? {
          label: "Watch",
          badgeClass: "bg-[#FFFBEB] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300",
        }
      : {
          label: "Stable",
          badgeClass: "bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300",
        }

  // Thin-ring donut geometry (r=64, circumference = 2 * pi * 64 = 402.12)
  const circumference = 2 * Math.PI * 64
  const totalCount = activeSummary.total_comments
  const posLen = totalCount > 0 ? (activeSummary.positive / totalCount) * circumference : 0
  const neuLen = totalCount > 0 ? (activeSummary.neutral / totalCount) * circumference : 0
  const negLen = totalCount > 0 ? (activeSummary.negative / totalCount) * circumference : 0

  const segments = [
    {
      label: "Positive",
      count: activeSummary.positive,
      percent: positivePercent,
      length: posLen,
      offset: 0,
      strokeClass: "text-[#10B981]",
      dotClass: "bg-[#10B981]",
    },
    {
      label: "Neutral",
      count: activeSummary.neutral,
      percent: neutralPercent,
      length: neuLen,
      offset: -posLen,
      strokeClass: "text-[#64748B]",
      dotClass: "bg-[#64748B]",
    },
    {
      label: "Negative",
      count: activeSummary.negative,
      percent: negativePercent,
      length: negLen,
      offset: -(posLen + neuLen),
      strokeClass: "text-[#DC2626]",
      dotClass: "bg-[#DC2626]",
    },
  ]

  const highlightedSegment = hoveredSegment
    ? segments.find((s) => s.label === hoveredSegment)
    : activeSegment
    ? segments.find((s) => s.label === activeSegment)
    : null

  return (
    <div className="flex flex-col gap-5">
      {/* Row 1: 4 KPI Bento Cards */}
      <section aria-label="Key performance indicators" className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Business Health Score */}
        <article className="flex h-full flex-col justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">Business Health Score</h2>
            <svg className="h-8 w-8 shrink-0 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
              <circle
                cx="22"
                cy="22"
                r="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                className="text-[#F1F5F9] dark:text-[#1E293B]"
              />
              <circle
                cx="22"
                cy="22"
                r="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeDasharray={healthGaugeCircumference}
                strokeDashoffset={healthGaugeOffset}
                strokeLinecap="round"
                className={healthStatus.ringClass}
              />
            </svg>
          </header>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[36px] font-bold leading-[42px] tracking-[-0.03em] text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                {healthScore}
              </span>
              <span className="text-sm text-[#64748B] tabular-nums dark:text-[#94A3B8]">/ 100</span>
            </div>
            <div>
              <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${healthStatus.badgeClass}`}>
                {healthStatus.label}
              </span>
            </div>
          </div>
        </article>

        {/* KPI 2: Total Mentions */}
        <article className="flex h-full flex-col justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">Total Mentions</h2>
            <MessageSquare className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8]" aria-hidden="true" />
          </header>
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-[36px] font-bold leading-[42px] tracking-[-0.03em] text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                {activeSummary.total_comments.toLocaleString()}
              </span>
              <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {selectedPlatform === "all"
                  ? `Across ${meta.platforms.length} active platform${meta.platforms.length === 1 ? "" : "s"}`
                  : `Filtered: ${formatPlatformLabel(selectedPlatform)}`}
              </span>
            </div>
            <svg className="h-8 w-16 shrink-0 text-[#64748B] dark:text-[#94A3B8]" viewBox="0 0 80 36" fill="none" aria-hidden="true">
              <path
                d="M2 28 L15 24 L28 26 L41 16 L54 19 L67 10 L78 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="78" cy="6" r="2.5" className="fill-[#B10100] dark:fill-red-400" />
            </svg>
          </div>
        </article>

        {/* KPI 3: Positive Sentiment */}
        <article className="flex h-full flex-col justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">Positive Sentiment</h2>
          </header>
          <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[36px] font-bold leading-[42px] tracking-[-0.03em] text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                {positivePercent}%
              </span>
              <span className="text-xs font-medium text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                {activeSummary.positive} comments
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E293B]">
              <div
                className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                style={{ width: `${positivePercent}%` }}
              />
            </div>
          </div>
        </article>

        {/* KPI 4: Alert Level */}
        <article className="flex h-full flex-col justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">Alert Level</h2>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${alertBadge.badgeClass}`}>
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              {alertBadge.label}
            </span>
          </header>
          <div className="flex flex-col gap-1">
            <span className="text-[36px] font-bold leading-[42px] tracking-[-0.03em] text-[#0F172A] dark:text-[#F8FAFC]">
              {meta.alert_level}
            </span>
            <span className="text-[13px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
              {negativePercent}% Negative
              {negativeDelta !== null && (
                <> ({negativeDelta > 0 ? `+${negativeDelta}%` : `${negativeDelta}%`} vs last run)</>
              )}
            </span>
          </div>
        </article>
      </section>

      {/* Row 2: 5:7 Asymmetric Bento (Sentiment Distribution + Active Crisis Feed) */}
      <section aria-label="Sentiment breakdown and active crisis feed" className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Left Card (5 cols): Sentiment Distribution */}
        <article className="flex flex-col justify-between gap-5 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827] lg:col-span-5">
          <header className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold tracking-[-0.01em] text-[#0F172A] dark:text-[#F8FAFC]">
              Sentiment Distribution
            </h2>
            <select
              aria-label="Filter sentiment by platform"
              value={selectedPlatform}
              onChange={(e) => {
                setSelectedPlatform(e.target.value)
                setActiveSegment(null)
              }}
              className="cursor-pointer rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-1 text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#B10100] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F8FAFC]"
            >
              <option value="all">All Platforms</option>
              {meta.platforms.map((p) => (
                <option key={p} value={p.toLowerCase()}>
                  {formatPlatformLabel(p)}
                </option>
              ))}
            </select>
          </header>

          {/* Thin-ring Interactive SVG Donut */}
          <div className="flex items-center justify-center py-2">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <svg
                className="h-44 w-44 -rotate-90"
                viewBox="0 0 160 160"
                role="img"
                aria-label={`Sentiment distribution: ${positivePercent}% positive, ${neutralPercent}% neutral, ${negativePercent}% negative`}
              >
                {totalCount === 0 ? (
                  <circle
                    cx="80"
                    cy="80"
                    r="64"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="14"
                    className="text-[#E2E8F0] dark:text-[#1E293B]"
                  />
                ) : (
                  segments.map((seg) => {
                    if (seg.count === 0) return null
                    const isFocused = hoveredSegment === seg.label || activeSegment === seg.label
                    return (
                      <circle
                        key={seg.label}
                        cx="80"
                        cy="80"
                        r="64"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={isFocused ? 17 : 14}
                        strokeDasharray={`${seg.length} ${circumference}`}
                        strokeDashoffset={seg.offset}
                        className={`${seg.strokeClass} cursor-pointer transition-all duration-200`}
                        onMouseEnter={() => setHoveredSegment(seg.label)}
                        onMouseLeave={() => setHoveredSegment(null)}
                        onClick={() => setActiveSegment(activeSegment === seg.label ? null : seg.label)}
                      />
                    )
                  })
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                {highlightedSegment ? (
                  <>
                    <span className="text-2xl font-bold text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                      {highlightedSegment.percent}%
                    </span>
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      {highlightedSegment.label}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-2xl font-bold text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                      {activeSummary.total_comments}
                    </span>
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Total</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Legend Rows */}
          <div className="flex flex-col gap-1.5">
            {segments.map((seg) => {
              const isFocused = hoveredSegment === seg.label || activeSegment === seg.label
              return (
                <button
                  key={seg.label}
                  type="button"
                  onMouseEnter={() => setHoveredSegment(seg.label)}
                  onMouseLeave={() => setHoveredSegment(null)}
                  onClick={() => setActiveSegment(activeSegment === seg.label ? null : seg.label)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-left transition-colors ${
                    isFocused
                      ? "bg-[#F1F5F9] dark:bg-[#1E293B]"
                      : "hover:bg-[#F8FAFC] dark:hover:bg-[#0B0F17]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${seg.dotClass}`} />
                    <span className="text-[13px] font-medium text-[#0F172A] dark:text-[#F8FAFC]">{seg.label}</span>
                  </span>
                  <span className="flex items-center gap-4 tabular-nums">
                    <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">{seg.count}</span>
                    <span className="w-10 text-right text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      {seg.percent}%
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </article>

        {/* Right Card (7 cols): Active Crisis Feed */}
        <article className="flex flex-col gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827] lg:col-span-7">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-semibold tracking-[-0.01em] text-[#0F172A] dark:text-[#F8FAFC]">
                Active Crisis Feed
              </h2>
              <span className="rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#991B1B] tabular-nums dark:bg-red-950/60 dark:text-red-300">
                {filteredCrisisFeed.length} Priority
              </span>
            </div>
            <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Sorted by severity</span>
          </header>

          <div className="flex max-h-[340px] flex-col gap-3 overflow-y-auto pr-1">
            {filteredCrisisFeed.length > 0 ? (
              filteredCrisisFeed.slice(0, 6).map((crisis) => {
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
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getSeverityBadgeClasses(
                            crisis.severity
                          )}`}
                        >
                          {crisis.severity}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                        <PlatformIcon platform={crisis.platform} />
                        <span>
                          {crisis.source} • {crisis.relative_time}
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
              <div className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-[#E2E8F0] py-12 text-center dark:border-[#1E293B]">
                <ShieldAlert className="mb-2 h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
                <p className="text-sm font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Tidak ada crisis aktif pada filter ini.
                </p>
              </div>
            )}
          </div>
        </article>
      </section>
    </div>
  )
}

export default SentraSentimentDistribution
