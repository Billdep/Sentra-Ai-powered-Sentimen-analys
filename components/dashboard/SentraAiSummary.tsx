/**
 * AI Summary Component
 * Displays AI-generated analysis and suggested response
 */
"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Download, Copy, Check, Flag } from "lucide-react"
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
    // Create a simple text report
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

  // Safe markdown rendering without dangerouslySetInnerHTML to prevent XSS
  const renderMarkdown = (text: string) => {
    return text.split("\n").map((line, i) => {
      const isBullet = line.startsWith("• ") || line.startsWith("- ")
      const isNumbered = /^\d+\.\s/.test(line)
      const content = isBullet ? line.substring(2) : isNumbered ? line.replace(/^\d+\.\s/, "") : line

      // Parse bold **text** safely into React elements
      const parts = content.split(/(\*\*.+?\*\*)/g)

      const formattedContent = parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={idx} className="font-semibold text-gray-900">
              {part.slice(2, -2)}
            </strong>
          )
        }
        return <span key={idx}>{part}</span>
      })

      if (isBullet) {
        return (
          <li key={i} className="ml-4 list-disc text-gray-700">
            {formattedContent}
          </li>
        )
      }

      if (isNumbered) {
        return (
          <li key={i} className="ml-4 list-decimal text-gray-700">
            {formattedContent}
          </li>
        )
      }

      return (
        <span key={i} className="block text-gray-700 min-h-[1.25rem]">
          {formattedContent}
        </span>
      )
    })
  }

  return (
    <Card className="bg-white shadow-sm border border-gray-200">
      <CardContent className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-2xl">🤖</span>
          <h2 className="text-lg font-semibold text-gray-900">AI Summary</h2>
          <span className="bg-[#B10100]/10 text-[#B10100] text-xs px-2 py-1 rounded font-medium">
            Hybrid AI (SVM + LLM)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Analysis */}
          <div>
            <h3 className="font-medium text-[#B10100] mb-3">📊 Ringkasan Analisis</h3>
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 max-h-64 overflow-y-auto">
              <div className="text-sm text-gray-700 leading-relaxed">
                {renderMarkdown(aiSummary.analysis_markdown)}
              </div>
            </div>
          </div>

          {/* Suggested Response */}
          <div>
            <h3 className="font-medium text-[#B10100] mb-3">💬 Suggested Response</h3>
            <textarea
              className="w-full border border-gray-200 rounded-lg p-4 h-64 focus:outline-none focus:ring-2 focus:ring-[#B10100] focus:border-[#B10100] text-sm text-gray-700 bg-white resize-none"
              value={response}
              onChange={(e) => setResponse(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mt-6">
          <Button
            className="bg-[#B10100] hover:bg-[#910100] text-white"
            onClick={handleDownloadReport}
          >
            <Download className="h-4 w-4 mr-2" />
            Download Report
          </Button>
          <Button
            variant="outline"
            className="border-[#B10100] text-[#B10100] hover:bg-[#B10100]/5"
            onClick={handleCopyResponse}
          >
            {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
            {copied ? "Copied!" : "Copy Response"}
          </Button>
          {onGetPrRecommendation && (
            <Button
              variant="outline"
              className="border-gray-300 text-gray-700 hover:bg-gray-100"
              onClick={onGetPrRecommendation}
            >
              <Flag className="h-4 w-4 mr-2" />
              Get PR Recommendation
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default SentraAiSummary

