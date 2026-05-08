/**
 * SENTRA API Types
 * Type definitions for sentiment analysis API responses
 */

// Meta information about the analysis
export interface SentraMeta {
  brand: string
  platforms: string[]
  since_hours: number
  last_updated: string
  alert_level: "Low" | "Medium" | "High" | "Critical"
}

// Summary statistics
export interface SentraSummary {
  total_comments: number
  positive: number
  neutral: number
  negative: number
  positive_ratio: number
  neutral_ratio: number
  negative_ratio: number
}

// Sentiment distribution bucket
export interface SentraSentimentBucket {
  label: "Positive" | "Neutral" | "Negative"
  count: number
}

// Active crisis feed item
export interface SentraCrisisItem {
  id: string
  title: string
  platform: string
  severity: "Low" | "Medium" | "High"
  status: "Ongoing" | "Resolved" | "Monitoring"
  snippet: string
  source: string
  source_url: string
  relative_time: string
}

// AI-generated summary
export interface SentraAiSummary {
  analysis_markdown: string
  suggested_response: string
}

// Crisis history item
export interface SentraCrisisHistoryItem {
  id: string
  issue: string
  platform: string
  mentions: number
  severity: "Low" | "Medium" | "High"
  status: "Resolved" | "In Progress" | "Monitoring"
  date: string
  resolution: string
  source_url: string
}

// Complete API response
export interface SentraApiResponse {
  meta: SentraMeta
  summary: SentraSummary
  distribution_by_sentiment: SentraSentimentBucket[]
  active_crisis_feed: SentraCrisisItem[]
  ai_summary: SentraAiSummary
  crisis_history: SentraCrisisHistoryItem[]
}

// API request params
export interface SentraAnalyzeRequest {
  brand_name: string
  platforms: { platform: string; url: string }[]
  since_hours?: number
  limit_per_platform?: number
}

// Hook state
export interface UseSentraSentimentState {
  data: SentraApiResponse | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

