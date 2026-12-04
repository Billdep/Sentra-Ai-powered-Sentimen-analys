/**
 * useSentraSentiment Hook
 * Custom hook for fetching and managing sentiment analysis data
 */
"use client"

import { useState, useCallback } from "react"
import type {
  SentraApiResponse,
  SentraAnalyzeRequest,
  UseSentraSentimentState,
} from "@/types/sentra"

interface UseSentraSentimentParams {
  brandName: string
  platforms: { platform: string; url: string }[]
  sinceHours?: number
  limitPerPlatform?: number
  brandIndustry?: string
  brandPositioning?: string
  brandValues?: string[]
  apiKey?: string
  model?: string
}

export function useSentraSentiment(
  params: UseSentraSentimentParams
): UseSentraSentimentState {
  const [data, setData] = useState<SentraApiResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    if (!params.brandName || params.platforms.length === 0) {
      setError("Brand name and platforms are required")
      return
    }

    setLoading(true)
    setError(null)

    try {
      const requestBody: SentraAnalyzeRequest = {
        brand_name: params.brandName,
        platforms: params.platforms,
        since_hours: params.sinceHours || 24,
        limit_per_platform: Math.min(params.limitPerPlatform || 12, 20),
        brand_industry: params.brandIndustry,
        brand_positioning: params.brandPositioning,
        brand_values: params.brandValues,
        api_key: params.apiKey,
        model: params.model,
      }

      const response = await fetch("/api/sentiment/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `API error: ${response.status}`)
      }

      const result = await response.json()
      setData(result)
    } catch (err: any) {
      console.error("Sentiment analysis error:", err)
      setError(err.message || "Failed to fetch sentiment data")
    } finally {
      setLoading(false)
    }
  }, [
    params.brandName,
    params.platforms,
    params.sinceHours,
    params.limitPerPlatform,
    params.brandIndustry,
    params.brandPositioning,
    params.brandValues,
    params.apiKey,
    params.model,
  ])

  const refresh = useCallback(async () => {
    await fetchData()
  }, [fetchData])

  return { data, loading, error, refresh }
}

export default useSentraSentiment

