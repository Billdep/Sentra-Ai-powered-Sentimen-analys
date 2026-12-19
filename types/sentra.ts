/**
 * SENTRA API Types
 * Type definitions for sentiment analysis API responses
 */

export type SentraEngine = "hybrid" | "svm" | "indobert"

// Meta information about the analysis
export interface SentraMeta {
  brand: string
  platforms: string[]
  since_hours: number
  last_updated: string
  alert_level: "Low" | "Medium" | "High" | "Critical"
  engine?: SentraEngine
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

// Scraping status per platform (100% real data transparency)
export interface SentraPlatformStatus {
  platform: string
  url: string
  status: "ok" | "empty" | "error" | "unsupported"
  count: number
  message: string
}

// Per-platform sentiment breakdown
export interface SentraPlatformBreakdown {
  total_comments: number
  positive: number
  neutral: number
  negative: number
  positive_ratio: number
  neutral_ratio: number
  negative_ratio: number
}

// Analyzed comment item for Sentiment Trends / Comments Explorer
export interface SentraAnalyzedComment {
  id: string
  platform: string
  user: string
  text: string
  sentiment: "Positive" | "Neutral" | "Negative"
  confidence: number
  issue_label: string | null
  source_url: string
  relative_time: string
}

// Persisted historical analysis run (SQLite)
export interface SentraAnalysisRun {
  id: number
  brand_name: string
  brand_industry: string
  engine_used: string
  platforms: string[]
  total_comments: number
  positive: number
  neutral: number
  negative: number
  positive_ratio: number
  neutral_ratio: number
  negative_ratio: number
  positive_pct: number
  neutral_pct: number
  negative_pct: number
  alert_level: string
  created_at: string
}

// Alert configuration & logs
export interface SentraAlertConfig {
  brand_name: string
  enabled: boolean
  negative_threshold_pct: number
  webhook_url: string
  email_to: string
  updated_at?: string | null
}

export interface SentraAlertLog {
  id: number
  run_id: number | null
  brand_name: string
  alert_level: string
  negative_pct: number
  channel: string
  status: string
  message: string
  created_at: string
}

// Complete API response
export interface SentraApiResponse {
  run_id?: number
  health_score?: number
  meta: SentraMeta
  summary: SentraSummary
  distribution_by_sentiment: SentraSentimentBucket[]
  active_crisis_feed: SentraCrisisItem[]
  ai_summary: SentraAiSummary
  crisis_history: SentraCrisisHistoryItem[]
  platform_status?: SentraPlatformStatus[]
  platform_breakdown?: Record<string, SentraPlatformBreakdown>
  analyzed_comments?: SentraAnalyzedComment[]
  alert_dispatch?: {
    triggered: boolean
    reason?: string
    negative_pct?: number
    threshold_pct?: number
    deliveries: { channel: string; status: string; message: string }[]
  }
}

// API request params
export interface SentraAnalyzeRequest {
  brand_name: string
  platforms: { platform: string; url: string }[]
  since_hours?: number
  limit_per_platform?: number
  engine?: SentraEngine
  brand_industry?: string
  brand_positioning?: string
  brand_values?: string[]
  api_key?: string
  model?: string
}

// Hook state
export interface UseSentraSentimentState {
  data: SentraApiResponse | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

