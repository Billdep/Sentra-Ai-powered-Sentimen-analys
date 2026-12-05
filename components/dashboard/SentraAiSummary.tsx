/**
 * AI Executive Summary & PR Assistant Card (Stitch Row 3)
 * Displays structured AI analysis and tone-switchable Suggested Customer Response
 */
"use client"

import { useState, useEffect } from "react"
import { Check, Copy, Download, Sparkles } from "lucide-react"
import type { SentraAiSummary as SentraAiSummaryType } from "@/types/sentra"

interface Props {
  aiSummary: SentraAiSummaryType
  onGetPrRecommendation?: () => void
}

type ToneKey = "empathetic" | "formal" | "friendly"

function buildToneVariant(baseResponse: string, tone: ToneKey): string {
  const clean = baseResponse.trim()
  if (!clean) return ""
  if (tone === "empathetic") return clean
  if (tone === "formal") {
    return `Yth. Pelanggan yang terhormat, kami menyampaikan permohonan maaf atas ketidaknyamanan yang dialami. ${clean.replace(
      /^(halo|hai|hi)[^,.!]*[,.!]\s*/i,
      ""
    )}`
  }
  return `Hai Kak! Makasih banyak ya sudah kasih masukan ke kami. ${clean.replace(
    /^(halo|hai|hi|yth\.?)[^,.!]*[,.!]\s*/i,
    ""
  )}`
}

export function SentraAiSummary({ aiSummary, onGetPrRecommendation }: Props) {
  const [copied, setCopied] = useState(false)
  const [activeTone, setActiveTone] = useState<ToneKey>("empathetic")
  const [response, setResponse] = useState(aiSummary.suggested_response)

  useEffect(() => {
    setActiveTone("empathetic")
    setResponse(aiSummary.suggested_response)
  }, [aiSummary.suggested_response])

  const handleToneChange = (tone: ToneKey) => {
    setActiveTone(tone)
    setResponse(buildToneVariant(aiSummary.suggested_response, tone))
  }

  const handleCopyResponse = async () => {
    try {
      await navigator.clipboard.writeText(response)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch (err) {
      console.error("Failed to copy:", err)
    }
  }

  const handleDownloadReport = () => {
    const reportContent = `SENTRA Sentiment Analysis Report
Generated: ${new Date().toLocaleString()}

=== AI EXECUTIVE SUMMARY ===
${aiSummary.analysis_markdown}

=== SUGGESTED CUSTOMER RESPONSE (${activeTone.toUpperCase()}) ===
${response}
`
    const blob = new Blob([reportContent], { type: "text/plain" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `sentra-report-${new Date().toISOString().split("T")[0]}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const renderMarkdown = (text: string) => {
    return text.split("\n").map((line, i) => {
      const trimmed = line.trim()
      if (!trimmed) return <div key={i} className="h-2" />

      const isBullet = trimmed.startsWith("• ") || trimmed.startsWith("- ") || trimmed.startsWith("* ")
      const isNumbered = /^\d+\.\s/.test(trimmed)
      const isHeading = trimmed.startsWith("#")
      const content = isHeading
        ? trimmed.replace(/^#+\s*/, "")
        : isBullet
        ? trimmed.substring(2)
        : isNumbered
        ? trimmed.replace(/^\d+\.\s/, "")
        : trimmed

      const parts = content.split(/(\*\*.+?\*\*)/g)
      const formatted = parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={idx} className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              {part.slice(2, -2)}
            </strong>
          )
        }
        return <span key={idx}>{part}</span>
      })

      if (isHeading) {
        return (
          <p
            key={i}
            className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]"
          >
            {formatted}
          </p>
        )
      }

      if (isBullet || isNumbered) {
        return (
          <div key={i} className="relative pl-4 text-sm leading-relaxed text-[#0F172A] dark:text-[#E2E8F0]">
            <span className="absolute left-0 top-2 h-1.5 w-1.5 rounded-full bg-[#B10100] dark:bg-red-400" />
            {formatted}
          </div>
        )
      }

      return (
        <p key={i} className="text-sm leading-relaxed text-[#0F172A] dark:text-[#E2E8F0]">
          {formatted}
        </p>
      )
    })
  }

  return (
    <article className="flex flex-col gap-5 rounded-[14px] border border-[#E2E8F0] border-l-4 border-l-[#B10100] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:border-l-[#E23121] dark:bg-[#111827]">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4 dark:border-[#1E293B]">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B10100] dark:bg-red-950/60 dark:text-red-300">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold tracking-[-0.01em] text-[#0F172A] dark:text-[#F8FAFC]">
            AI Executive Summary
          </h2>
          <span className="rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-medium text-[#B10100] dark:bg-red-950/60 dark:text-red-300">
            Hybrid AI (SVM + LLM)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyResponse}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[13px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-[#1E293B]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#64748B] dark:text-[#94A3B8]" aria-hidden="true" />
            )}
            <span>{copied ? "Copied" : "Copy Response"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[13px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-[#1E293B]"
          >
            <Download className="h-3.5 w-3.5 text-[#64748B] dark:text-[#94A3B8]" aria-hidden="true" />
            <span>Export Report</span>
          </button>

          {onGetPrRecommendation && (
            <button
              type="button"
              onClick={onGetPrRecommendation}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B10100] px-4 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#510100] dark:bg-[#C81E1E] dark:hover:bg-[#A81616]"
            >
              <span>Full PR Strategy</span>
            </button>
          )}
        </div>
      </header>

      {/* 2-Column Split Inside */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Executive Summary Analysis */}
        <div className="flex flex-col gap-2.5 lg:col-span-6">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
            Analysis &amp; Root Causes
          </span>
          <div className="max-h-56 space-y-2 overflow-y-auto rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0B0F17]">
            {renderMarkdown(aiSummary.analysis_markdown)}
          </div>
        </div>

        {/* Right: Editable Suggested Customer Response + Tone Pills */}
        <div className="flex flex-col gap-2.5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="sentra-pr-response-box"
              className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
            >
              Suggested Customer Response
            </label>
            <div
              className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F1F5F9] p-1 dark:border-[#334155] dark:bg-[#1E293B]"
              role="group"
              aria-label="Response tone"
            >
              {(["empathetic", "formal", "friendly"] as const).map((tone) => {
                const isActive = activeTone === tone
                return (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => handleToneChange(tone)}
                    className={`rounded-full px-3 py-0.5 text-xs font-medium capitalize transition-colors ${
                      isActive
                        ? "bg-[#FEF2F2] text-[#B10100] dark:bg-red-950/80 dark:text-red-300"
                        : "text-[#38485D] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white"
                    }`}
                  >
                    {tone}
                  </button>
                )
              })}
            </div>
          </div>

          <textarea
            id="sentra-pr-response-box"
            rows={5}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            className="h-full min-h-[150px] w-full resize-none rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-sm leading-relaxed text-[#0F172A] focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
          />
        </div>
      </div>
    </article>
  )
}

export default SentraAiSummary
