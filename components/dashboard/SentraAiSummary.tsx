/**
 * AI Summary Component
 * Displays AI-generated analysis and editable suggested response with export actions.
 */
"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Panel, Pill } from "@/components/dashboard/primitives"
import { Download, Copy, Check, Sparkles, FileText, MessageSquareQuote } from "lucide-react"
import type { SentraAiSummary as SentraAiSummaryType } from "@/types/sentra"

interface Props {
  aiSummary: SentraAiSummaryType
  onGetPrRecommendation?: () => void
}

export function SentraAiSummary({ aiSummary, onGetPrRecommendation }: Props) {
  const [copied, setCopied] = useState(false)
  const [response, setResponse] = useState(aiSummary.suggested_response)

  useEffect(() => {
    setResponse(aiSummary.suggested_response)
  }, [aiSummary.suggested_response])

  const handleCopyResponse = async () => {
    try {
      await navigator.clipboard.writeText(response)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error("Failed to copy:", err)
    }
  }

  const handleDownloadReport = () => {
    const reportContent = `SENTRA Sentiment Analysis Report
Generated: ${new Date().toLocaleString()}

=== AI ANALYSIS ===
${aiSummary.analysis_markdown}

=== SUGGESTED RESPONSE ===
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
      const isBullet = line.startsWith("• ") || line.startsWith("- ")
      const isNumbered = /^\d+\.\s/.test(line)
      const content = isBullet ? line.substring(2) : isNumbered ? line.replace(/^\d+\.\s/, "") : line

      const parts = content.split(/(\*\*.+?\*\*)/g)
      const formattedContent = parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={idx} className="font-semibold text-slate-900">
              {part.slice(2, -2)}
            </strong>
          )
        }
        return <span key={idx}>{part}</span>
      })

      if (isBullet) {
        return (
          <li key={i} className="ml-4 list-disc text-slate-700">
            {formattedContent}
          </li>
        )
      }

      if (isNumbered) {
        return (
          <li key={i} className="ml-4 list-decimal text-slate-700">
            {formattedContent}
          </li>
        )
      }

      return (
        <span key={i} className="block min-h-[1.25rem] text-slate-700">
          {formattedContent}
        </span>
      )
    })
  }

  return (
    <Panel
      title={
        <span className="flex flex-wrap items-center gap-2">
          AI Executive Summary
          <Pill className="bg-brand-50 text-brand-700 ring-brand-200">Hybrid AI (SVM + LLM)</Pill>
        </span>
      }
      description="Ringkasan otomatis isu utama dan draf tanggapan resmi siap pakai."
      icon={Sparkles}
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            className="h-8 rounded-lg text-xs"
            onClick={handleDownloadReport}
          >
            <Download className="h-3.5 w-3.5" />
            Export .TXT
          </Button>
          {onGetPrRecommendation && (
            <Button
              size="sm"
              className="h-8 rounded-lg bg-brand-600 text-xs text-white hover:bg-brand-700"
              onClick={onGetPrRecommendation}
            >
              <Sparkles className="h-3.5 w-3.5" />
              PR Strategy
            </Button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Analysis */}
        <div className="flex flex-col">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <FileText className="h-3.5 w-3.5 text-brand-600" />
            Ringkasan Analisis
          </div>
          <div className="scrollbar-thin h-64 overflow-y-auto rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <div className="space-y-1 text-sm leading-relaxed text-slate-700">
              {renderMarkdown(aiSummary.analysis_markdown)}
            </div>
          </div>
        </div>

        {/* Suggested Response */}
        <div className="flex flex-col">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <MessageSquareQuote className="h-3.5 w-3.5 text-brand-600" />
              Suggested Response
            </span>
            <button
              type="button"
              onClick={handleCopyResponse}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Tersalin" : "Salin"}
            </button>
          </div>
          <textarea
            aria-label="Suggested Response"
            className="scrollbar-thin h-64 w-full resize-none rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            value={response}
            onChange={(e) => setResponse(e.target.value)}
          />
        </div>
      </div>
    </Panel>
  )
}

export default SentraAiSummary
