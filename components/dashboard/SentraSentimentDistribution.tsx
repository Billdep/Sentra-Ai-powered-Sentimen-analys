/**
 * Sentiment Distribution Component
 * Displays sentiment stats cards and interactive donut chart with active crisis feed
 */
"use client"

import React, { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { MessageCircle, AlertTriangle } from "lucide-react"
import type { SentraSummary, SentraMeta, SentraSentimentBucket, SentraCrisisItem } from "@/types/sentra"

interface Props {
  summary: SentraSummary
  meta: SentraMeta
  distribution: SentraSentimentBucket[]
  crisisFeed?: SentraCrisisItem[]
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

export function SentraSentimentDistribution({ summary, meta, distribution, crisisFeed = [] }: Props) {
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null)
  const [activeSegment, setActiveSegment] = useState<string | null>(null)

  const positivePercent = Math.round(summary.positive_ratio * 100)
  const negativePercent = Math.round(summary.negative_ratio * 100)
  const neutralPercent = Math.round(summary.neutral_ratio * 100)

  const getAlertColor = (level: string) => {
    switch (level) {
      case "Critical":
        return { bg: "bg-red-100", text: "text-red-600", icon: "text-red-600" }
      case "High":
        return { bg: "bg-red-100", text: "text-red-600", icon: "text-red-600" }
      case "Medium":
        return { bg: "bg-yellow-100", text: "text-yellow-600", icon: "text-yellow-600" }
      default:
        return { bg: "bg-green-100", text: "text-green-600", icon: "text-green-600" }
    }
  }

  const alertColors = getAlertColor(meta.alert_level)

  // Segment data with colors
  const segments = [
    { 
      label: "Positive", 
      count: summary.positive, 
      color: "rgba(34, 197, 94, 0.8)", 
      hoverColor: "rgba(34, 197, 94, 1)",
      percent: positivePercent,
      emoji: "😊"
    },
    { 
      label: "Neutral", 
      count: summary.neutral, 
      color: "rgba(148, 163, 184, 0.65)", 
      hoverColor: "rgba(148, 163, 184, 1)",
      percent: neutralPercent,
      emoji: "😐"
    },
    { 
      label: "Negative", 
      count: summary.negative, 
      color: "rgba(239, 68, 68, 0.8)", 
      hoverColor: "rgba(239, 68, 68, 1)",
      percent: negativePercent,
      emoji: "😞"
    },
  ]

  // Get current display data (hovered or active segment)
  const displaySegment = hoveredSegment 
    ? segments.find(s => s.label === hoveredSegment) 
    : activeSegment 
    ? segments.find(s => s.label === activeSegment)
    : null

  // Calculate donut chart arcs with interactivity
  const createDonutSegments = () => {
    let cumulativePercent = 0
    const paths: React.JSX.Element[] = []
    const size = 200
    const center = size / 2
    const baseOuterRadius = 80
    const innerRadius = 50

    segments.forEach((segment) => {
      if (segment.percent === 0) return

      const isHovered = hoveredSegment === segment.label
      const isActive = activeSegment === segment.label
      const outerRadius = isHovered || isActive ? baseOuterRadius + 8 : baseOuterRadius

      const startAngle = (cumulativePercent / 100) * 360
      const endAngle = ((cumulativePercent + segment.percent) / 100) * 360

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

      const largeArc = segment.percent > 50 ? 1 : 0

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
          className="cursor-pointer transition-all duration-300 ease-out"
          style={{ 
            filter: isHovered || isActive 
              ? "drop-shadow(0 4px 12px rgba(0,0,0,0.2))" 
              : "drop-shadow(0 2px 4px rgba(0,0,0,0.08))",
            transformOrigin: "center"
          }}
          onMouseEnter={() => setHoveredSegment(segment.label)}
          onMouseLeave={() => setHoveredSegment(null)}
          onClick={() => setActiveSegment(activeSegment === segment.label ? null : segment.label)}
        />
      )

      cumulativePercent += segment.percent
    })

    return paths
  }

  return (
    <>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        {/* Total Mentions */}
        <Card className="bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
          <CardContent className="p-5">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-gray-500 text-sm font-medium">Total Mentions</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {summary.total_comments.toLocaleString()}
                </h3>
                <p className="text-gray-400 text-xs mt-1">Dari {meta.platforms.length} platform</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-full">
                <MessageCircle className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Positive */}
        <Card className="bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
          <CardContent className="p-5">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-gray-500 text-sm font-medium">Positive</p>
                <h3 className="text-2xl font-bold text-green-600 mt-1">{positivePercent}%</h3>
                <p className="text-green-500 text-xs mt-1">{summary.positive} komentar</p>
              </div>
              <div className="bg-green-100 p-3 rounded-full">
                <span className="text-xl">😊</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Negative */}
        <Card className="bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
          <CardContent className="p-5">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-gray-500 text-sm font-medium">Negative</p>
                <h3 className="text-2xl font-bold text-red-600 mt-1">{negativePercent}%</h3>
                <p className="text-red-500 text-xs mt-1">{summary.negative} komentar</p>
              </div>
              <div className="bg-red-100 p-3 rounded-full">
                <span className="text-xl">😞</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Alert Level */}
        <Card className="bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
          <CardContent className="p-5">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-gray-500 text-sm font-medium">Alert Level</p>
                <h3 className={`text-2xl font-bold mt-1 ${alertColors.text}`}>{meta.alert_level}</h3>
                <p className={`text-xs mt-1 ${alertColors.text}`}>
                  {meta.alert_level === "Low"
                    ? "Sentimen baik"
                    : meta.alert_level === "Medium"
                    ? "Monitor terus"
                    : "Perlu tindakan!"}
                </p>
              </div>
              <div className={`p-3 rounded-full ${alertColors.bg}`}>
                <AlertTriangle className={`h-5 w-5 ${alertColors.icon}`} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Donut Chart + Active Crisis Feed Row */}
      <Card className="bg-white shadow-sm border border-gray-200 mb-6">
        <CardContent className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Donut Chart Section */}
            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Sentiment Distribution</h2>
                <select className="bg-gray-100 border border-gray-200 rounded-md px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer">
                  <option>All Platforms</option>
                  {meta.platforms.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-center gap-8">
                {/* Interactive Donut Chart */}
                <div className="relative">
                  <svg width="200" height="200" viewBox="0 0 200 200" className="overflow-visible">
                    {createDonutSegments()}
                  </svg>
                  {/* Center text - dynamic based on hover/active */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    {displaySegment ? (
                      <>
                        <span className="text-2xl mb-1">{displaySegment.emoji}</span>
                        <span className="text-2xl font-bold text-gray-800">{displaySegment.percent}%</span>
                        <span className="text-xs text-gray-500">{displaySegment.label}</span>
                      </>
                    ) : (
                      <>
                        <span className="text-3xl font-bold text-gray-800">{summary.total_comments}</span>
                        <span className="text-xs text-gray-500 uppercase tracking-wide">Total</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Interactive Legend */}
                <div className="space-y-3">
                  {segments.map((segment) => {
                    const isActive = hoveredSegment === segment.label || activeSegment === segment.label
                    return (
                      <div 
                        key={segment.label} 
                        className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all duration-200 ${
                          isActive ? "bg-gray-100 scale-105" : "hover:bg-gray-50"
                        }`}
                        onMouseEnter={() => setHoveredSegment(segment.label)}
                        onMouseLeave={() => setHoveredSegment(null)}
                        onClick={() => setActiveSegment(activeSegment === segment.label ? null : segment.label)}
                      >
                        <div
                          className={`w-3 h-3 rounded-sm transition-transform duration-200 ${isActive ? "scale-125" : ""}`}
                          style={{ backgroundColor: isActive ? segment.hoverColor : segment.color }}
                        />
                        <div>
                          <p className={`text-sm font-semibold transition-colors ${isActive ? "text-gray-900" : "text-gray-700"}`}>
                            {segment.label}
                          </p>
                          <p className="text-xs text-gray-500">
                            {segment.count} <span className="text-gray-400">({segment.percent}%)</span>
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
              
              {/* Hint text */}
              <p className="text-center text-xs text-gray-400 mt-4">
                Klik segment untuk melihat detail
              </p>
            </div>

            {/* Active Crisis Feed Section */}
            <div className="border-l border-gray-200 pl-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Active Crisis Feed</h2>
              <div className="space-y-3 max-h-[280px] overflow-y-auto pr-2 scrollbar-thin">
                {crisisFeed.length > 0 ? (
                  crisisFeed.slice(0, 5).map((crisis) => (
                    <a
                      key={crisis.id}
                      href={crisis.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block p-3 rounded-lg border border-gray-100 hover:bg-gray-50 hover:border-[#B10100]/30 hover:shadow-sm cursor-pointer transition-all duration-200 group"
                    >
                      <div className="flex justify-between items-start mb-1">
                        <h3 className="font-medium text-sm text-gray-900 group-hover:text-[#B10100] transition-colors">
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
                      <p className="text-xs text-gray-500 mb-2 line-clamp-1">&quot;{crisis.snippet}&quot;</p>
                      <div className="flex items-center text-xs text-gray-400">
                        <span className="mr-1">{getPlatformIcon(crisis.platform)}</span>
                        <span>{crisis.platform}</span>
                        <span className="mx-2">•</span>
                        <span>{crisis.source}</span>
                        <span className="mx-2">•</span>
                        <span>{crisis.relative_time}</span>
                      </div>
                    </a>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                    <p className="text-sm">Tidak ada crisis aktif</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  )
}

export default SentraSentimentDistribution
