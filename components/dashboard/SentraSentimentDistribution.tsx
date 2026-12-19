/**
 * Sentiment Distribution Component
 * Displays sentiment KPI cards, interactive donut chart, and active crisis feed
 * with live per-platform filtering.
 */
"use client"

import React, { useState } from "react"
import {
  MessageSquare,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  PieChart,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
} from "lucide-react"
import { PlatformIcon, getPlatformMeta } from "@/components/brand/platform-icon"
import { StatCard, Panel, Pill, EmptyState, severityPill } from "@/components/dashboard/primitives"
import { cn } from "@/lib/utils"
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
  healthScore?: number | null
}

export function SentraSentimentDistribution({
  summary,
  meta,
  crisisFeed = [],
  platformBreakdown,
  healthScore: healthScoreProp,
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
  const negativePercent = Math.round(activeSummary.negative_ratio * 100)
  const neutralPercent = Math.round(activeSummary.neutral_ratio * 100)

  // Compute Business Health Score (0-100), matching ai/database.py compute_health_score
  const healthScore =
    selectedPlatform === "all" && typeof healthScoreProp === "number"
      ? healthScoreProp
      : activeSummary.total_comments > 0
      ? Math.round(
          Math.max(
            0,
            Math.min(
              100,
              activeSummary.positive_ratio * 100 +
                activeSummary.neutral_ratio * 65 -
                activeSummary.negative_ratio * 80
            )
          )
        )
      : 0

  const healthGaugeCircumference = 106.8
  const healthGaugeOffset = healthGaugeCircumference * (1 - healthScore / 100)

  const healthStatus =
    healthScore >= 70
      ? {
          label: "Sehat",
          badgeClass: "bg-emerald-50 text-emerald-700",
          ringClass: "text-emerald-500",
        }
      : healthScore >= 45
      ? {
          label: "Perlu Pantauan",
          badgeClass: "bg-amber-50 text-amber-700",
          ringClass: "text-amber-500",
        }
      : {
          label: "Perlu Tindakan",
          badgeClass: "bg-red-50 text-red-700",
          ringClass: "text-red-600",
        }

  const alertTone =
    meta.alert_level === "Low" ? "emerald" : meta.alert_level === "Medium" ? "amber" : "red"

  const alertTextColor =
    meta.alert_level === "Low"
      ? "text-emerald-600"
      : meta.alert_level === "Medium"
      ? "text-amber-600"
      : "text-red-600"

  const alertCaption =
    meta.alert_level === "Low"
      ? "Sentimen terkendali"
      : meta.alert_level === "Medium"
      ? "Perlu pemantauan berkala"
      : "Perlu tindakan segera"

  const segments = [
    {
      label: "Positive",
      count: activeSummary.positive,
      color: "#10b981",
      hoverColor: "#059669",
      dotClass: "bg-emerald-500",
      textClass: "text-emerald-600",
      percent: positivePercent,
    },
    {
      label: "Neutral",
      count: activeSummary.neutral,
      color: "#94a3b8",
      hoverColor: "#64748b",
      dotClass: "bg-slate-400",
      textClass: "text-slate-600",
      percent: neutralPercent,
    },
    {
      label: "Negative",
      count: activeSummary.negative,
      color: "#dc2626",
      hoverColor: "#b91c1c",
      dotClass: "bg-red-600",
      textClass: "text-red-600",
      percent: negativePercent,
    },
  ]

  const displaySegment = hoveredSegment
    ? segments.find((s) => s.label === hoveredSegment)
    : activeSegment
    ? segments.find((s) => s.label === activeSegment)
    : null

  const createDonutSegments = () => {
    const totalCount = activeSummary.total_comments
    if (totalCount === 0) {
      return [
        <circle
          key="empty"
          cx="100"
          cy="100"
          r="68"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="22"
        />,
      ]
    }

    let cumulativePercent = 0
    const paths: React.JSX.Element[] = []
    const size = 200
    const center = size / 2
    const baseOuterRadius = 82
    const innerRadius = 56

    segments.forEach((segment) => {
      if (segment.count === 0) return

      const rawPct = (segment.count / totalCount) * 100
      const isHovered = hoveredSegment === segment.label
      const isActive = activeSegment === segment.label
      const outerRadius = isHovered || isActive ? baseOuterRadius + 6 : baseOuterRadius

      if (rawPct >= 99.9) {
        paths.push(
          <circle
            key={segment.label}
            cx={center}
            cy={center}
            r={(outerRadius + innerRadius) / 2}
            fill="none"
            stroke={isHovered || isActive ? segment.hoverColor : segment.color}
            strokeWidth={outerRadius - innerRadius}
            className="cursor-pointer transition-all duration-200 ease-out"
            onMouseEnter={() => setHoveredSegment(segment.label)}
            onMouseLeave={() => setHoveredSegment(null)}
            onClick={() => setActiveSegment(activeSegment === segment.label ? null : segment.label)}
          />
        )
        return
      }

      const startAngle = (cumulativePercent / 100) * 360
      const endAngle = ((cumulativePercent + rawPct) / 100) * 360
      const startRad = ((startAngle - 90) * Math.PI) / 180
      const endRad = ((endAngle - 90) * Math.PI) / 180

      const x1Outer = center + outerRadius * Math.cos(startRad)
      const y1Outer = center + outerRadius * Math.sin(startRad)
      const x2Outer = center + outerRadius * Math.cos(endRad)
      const y2Outer = center + outerRadius * Math.sin(endRad)

      const x1Inner = center + innerRadius * Math.cos(endRad)
      const y1Inner = center + innerRadius * Math.sin(endRad)
      const x2Inner = center + innerRadius * Math.cos(startRad)
      const y2Inner = center + innerRadius * Math.sin(startRad)

      const largeArc = rawPct > 50 ? 1 : 0

      const pathD = `
        M ${x1Outer} ${y1Outer}
        A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${x2Outer} ${y2Outer}
        L ${x1Inner} ${y1Inner}
        A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x2Inner} ${y2Inner}
        Z
      `

      paths.push(
        <path
          key={segment.label}
          d={pathD}
          fill={isHovered || isActive ? segment.hoverColor : segment.color}
          stroke="#ffffff"
          strokeWidth={1.5}
          className="cursor-pointer transition-all duration-200 ease-out"
          style={{
            opacity:
              (hoveredSegment || activeSegment) && !isHovered && !isActive ? 0.55 : 1,
          }}
          onMouseEnter={() => setHoveredSegment(segment.label)}
          onMouseLeave={() => setHoveredSegment(null)}
          onClick={() => setActiveSegment(activeSegment === segment.label ? null : segment.label)}
        />
      )

      cumulativePercent += rawPct
    })

    return paths
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {/* KPI 1: Business Health Score */}
        <div className="panel flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13px] font-medium text-slate-500">Business Health</p>
            <svg className="h-8 w-8 shrink-0 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
              <circle cx="22" cy="22" r="17" fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-100" />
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
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[28px] font-semibold leading-none tracking-tight text-slate-900 tabular">
              {healthScore}
            </span>
            <span className="text-xs font-medium text-slate-400 tabular">/ 100</span>
          </div>
          <div className="mt-2">
            <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", healthStatus.badgeClass)}>
              {healthStatus.label}
            </span>
          </div>
        </div>

        <StatCard
          label="Total Mentions"
          value={activeSummary.total_comments.toLocaleString("id-ID")}
          icon={MessageSquare}
          tone="blue"
          hint={
            selectedPlatform === "all"
              ? `Dari ${meta.platforms.length} platform terhubung`
              : `Filter: ${getPlatformMeta(selectedPlatform).label}`
          }
        />

        <StatCard
          label="Positive"
          value={<span className="text-emerald-600">{positivePercent}%</span>}
          icon={TrendingUp}
          tone="emerald"
          hint={`${activeSummary.positive.toLocaleString("id-ID")} komentar positif`}
        >
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${positivePercent}%` }} />
          </div>
        </StatCard>

        <StatCard
          label="Negative"
          value={<span className="text-red-600">{negativePercent}%</span>}
          icon={TrendingDown}
          tone="red"
          hint={`${activeSummary.negative.toLocaleString("id-ID")} komentar negatif`}
        >
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-red-500 transition-all" style={{ width: `${negativePercent}%` }} />
          </div>
        </StatCard>

        <StatCard
          label="Alert Level"
          value={<span className={alertTextColor}>{meta.alert_level}</span>}
          icon={ShieldAlert}
          tone={alertTone}
          hint={alertCaption}
        />
      </div>

      {/* Distribution + Active Crisis Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Donut Chart */}
        <Panel
          className="lg:col-span-5"
          title="Sentiment Distribution"
          description="Proporsi sentimen komentar nyata"
          icon={PieChart}
          actions={
            <select
              aria-label="Filter platform"
              value={selectedPlatform}
              onChange={(e) => {
                setSelectedPlatform(e.target.value)
                setActiveSegment(null)
              }}
              className="select-base h-8 text-xs"
            >
              <option value="all">Semua platform</option>
              {Array.from(new Set(meta.platforms.map((p) => p.toLowerCase()))).map((p) => (
                <option key={p} value={p}>
                  {getPlatformMeta(p).label}
                </option>
              ))}
            </select>
          }
        >
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-around">
            <div className="relative shrink-0">
              <svg width="200" height="200" viewBox="0 0 200 200" className="overflow-visible">
                {createDonutSegments()}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                {displaySegment ? (
                  <>
                    <span className={cn("text-3xl font-bold tracking-tight tabular", displaySegment.textClass)}>
                      {displaySegment.percent}%
                    </span>
                    <span className="mt-0.5 text-xs font-medium text-slate-500">{displaySegment.label}</span>
                    <span className="text-[11px] text-slate-400 tabular">{displaySegment.count} komen</span>
                  </>
                ) : (
                  <>
                    <span className="text-3xl font-bold tracking-tight text-slate-900 tabular">
                      {activeSummary.total_comments}
                    </span>
                    <span className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Total
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="w-full space-y-2 sm:w-44">
              {segments.map((segment) => {
                const isActive = hoveredSegment === segment.label || activeSegment === segment.label
                return (
                  <button
                    key={segment.label}
                    type="button"
                    className={cn(
                      "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all",
                      isActive
                        ? "border-slate-300 bg-slate-50 shadow-sm"
                        : "border-transparent hover:border-slate-200 hover:bg-slate-50/60"
                    )}
                    onMouseEnter={() => setHoveredSegment(segment.label)}
                    onMouseLeave={() => setHoveredSegment(null)}
                    onClick={() => setActiveSegment(activeSegment === segment.label ? null : segment.label)}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={cn("h-2.5 w-2.5 rounded-full", segment.dotClass)} />
                      <div>
                        <p className="text-xs font-semibold text-slate-800">{segment.label}</p>
                        <p className="text-[11px] text-slate-400 tabular">{segment.count} komen</p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-slate-900 tabular">{segment.percent}%</span>
                  </button>
                )
              })}
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-slate-400">
            Klik segmen atau ubah filter platform untuk melihat detail
          </p>
        </Panel>

        {/* Active Crisis Feed */}
        <Panel
          className="lg:col-span-7"
          title={
            <span className="flex items-center gap-2">
              Active Crisis Feed
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular">
                {filteredCrisisFeed.length}
              </span>
            </span>
          }
          description="Komentar negatif prioritas yang berpotensi memicu krisis"
          icon={AlertTriangle}
          actions={
            selectedPlatform !== "all" && (
              <Pill className="bg-brand-50 text-brand-700 ring-brand-200">
                {getPlatformMeta(selectedPlatform).label}
              </Pill>
            )
          }
          bodyClassName="p-0"
        >
          <div className="scrollbar-thin max-h-[300px] divide-y divide-slate-100 overflow-y-auto">
            {filteredCrisisFeed.length > 0 ? (
              filteredCrisisFeed.slice(0, 6).map((crisis) => {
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
                      "group flex gap-3.5 px-5 py-3.5 transition-colors sm:px-6",
                      hasLink && "cursor-pointer hover:bg-slate-50/80"
                    )}
                  >
                    <PlatformIcon platform={crisis.platform} badge size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate text-sm font-semibold text-slate-900 transition-colors group-hover:text-brand-600">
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
                            Buka <ArrowUpRight className="h-3 w-3" />
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] text-slate-400">Tanpa link</span>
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
                description="Semua sentimen pada filter saat ini berada dalam kondisi aman."
              />
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}

export default SentraSentimentDistribution
