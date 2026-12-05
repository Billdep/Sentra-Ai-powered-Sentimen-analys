"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  Activity,
  ArrowRight,
  Bell,
  CheckSquare,
  ChevronDown,
  Cpu,
  ExternalLink,
  FileText,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  SentraSentimentDistribution,
  SentraAiSummary,
  SentraCrisisHistory,
  SentraActiveCrisisFeed,
  SentraAskAiWorkspace,
  PlatformIcon,
  formatPlatformLabel,
} from "@/components/dashboard"
import type {
  SentraApiResponse,
  SentraEngine,
  SentraAnalysisRun,
  SentraAlertConfig,
  SentraAlertLog,
  SentraCrisisItem,
} from "@/types/sentra"

interface BrandData {
  name: string
  industry: string
  positioning: string
  values: string[]
  platforms: { platform: string; url: string }[]
}

const SUPPORTED_PLATFORMS = [
  { id: "youtube", name: "YouTube", placeholder: "https://youtube.com/watch?v=... atau @channel" },
  { id: "google", name: "Google Maps", placeholder: "https://maps.app.goo.gl/... atau nama lokasi" },
  { id: "instagram", name: "Instagram", placeholder: "https://instagram.com/p/SHORTCODE/" },
  { id: "twitter", name: "X (Twitter)", placeholder: "@username atau https://x.com/username" },
]

const ENGINE_OPTIONS: { id: SentraEngine; label: string; shortLabel: string; desc: string }[] = [
  { id: "hybrid", label: "Hybrid (SVM + LLM)", shortLabel: "Hybrid SVM+LLM", desc: "Cepat + verifikasi LLM pada komentar ambigu" },
  { id: "indobert", label: "IndoBERT (Transformer)", shortLabel: "IndoBERT", desc: "Deep Learning Bahasa Indonesia (fine-tuned)" },
  { id: "svm", label: "Local SVM (TF-IDF)", shortLabel: "Local SVM", desc: "Ultra cepat lokal tanpa panggilan LLM klasifikasi" },
]

const INDUSTRY_OPTIONS = [
  "E-commerce / Retail",
  "Food & Beverage",
  "Fashion & Beauty",
  "Technology",
  "Healthcare",
  "Finance",
  "Education",
  "Travel & Hospitality",
  "Entertainment",
  "Automotive",
  "Real Estate",
  "Other",
]

function getInitials(name?: string): string {
  if (!name) return "SN"
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export default function Dashboard() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState("dashboard")
  const [brandData, setBrandData] = useState<BrandData | null>(null)
  const [selectedEngine, setSelectedEngine] = useState<SentraEngine>("hybrid")

  // Main API state
  const [data, setData] = useState<SentraApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  // Persisted SQLite History & Alerting state
  const [historyRuns, setHistoryRuns] = useState<SentraAnalysisRun[]>([])
  const [alertConfig, setAlertConfig] = useState<SentraAlertConfig>({
    brand_name: "",
    enabled: false,
    negative_threshold_pct: 25,
    webhook_url: "",
    email_to: "",
  })
  const [alertLogs, setAlertLogs] = useState<SentraAlertLog[]>([])
  const [savingAlert, setSavingAlert] = useState(false)
  const [testingAlert, setTestingAlert] = useState(false)
  const [alertStatusMsg, setAlertStatusMsg] = useState<string | null>(null)

  // PR Modal state
  const [showPrModal, setShowPrModal] = useState(false)
  const [prRecommendation, setPrRecommendation] = useState("")
  const [prSource, setPrSource] = useState<string | null>(null)
  const [prCopied, setPrCopied] = useState(false)
  const [loadingPr, setLoadingPr] = useState(false)

  // Sentiment Trends / Comments Explorer state
  const [trendRange, setTrendRange] = useState<"7d" | "30d" | "90d">("30d")
  const [visibleSeries, setVisibleSeries] = useState({ pos: true, neu: true, neg: true })
  const [commentSentimentFilter, setCommentSentimentFilter] = useState<string>("all")
  const [commentPlatformFilter, setCommentPlatformFilter] = useState<string>("all")
  const [commentSort, setCommentSort] = useState<"newest" | "confidence">("newest")
  const [commentSearch, setCommentSearch] = useState<string>("")

  // Ask SENTRA AI prefill prompt (triggered from Reply / Generate AI Reply buttons)
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null)

  // Settings form state
  const [editBrand, setEditBrand] = useState<BrandData | null>(null)
  const [newValueInput, setNewValueInput] = useState("")
  const [newPlatformId, setNewPlatformId] = useState("youtube")
  const [newPlatformUrl, setNewPlatformUrl] = useState("")
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null)

  // Instagram Session + CSRF + Rate Limit config state
  const [igStatus, setIgStatus] = useState<{
    session_configured: boolean
    session_preview: string
    csrf_configured: boolean
    csrf_preview: string
    min_delay_sec: number
    max_delay_sec: number
    max_req_per_min: number
  }>({
    session_configured: false,
    session_preview: "",
    csrf_configured: false,
    csrf_preview: "",
    min_delay_sec: 2.5,
    max_delay_sec: 5.5,
    max_req_per_min: 10,
  })
  const [igSessionInput, setIgSessionInput] = useState("")
  const [igCsrfInput, setIgCsrfInput] = useState("")
  const [savingIg, setSavingIg] = useState(false)
  const [igSaveMsg, setIgSaveMsg] = useState<string | null>(null)

  const fetchHistoryAndAlerts = useCallback(async (brandName: string) => {
    try {
      const qs = new URLSearchParams({ brand_name: brandName })
      const [histRes, alertRes, igRes] = await Promise.all([
        fetch(`/api/sentiment/history?${qs.toString()}`),
        fetch(`/api/sentiment/alerts?${qs.toString()}`),
        fetch(`/api/sentiment/instagram-config`),
      ])
      if (histRes.ok) {
        const h = await histRes.json()
        setHistoryRuns(h.runs || [])
      }
      if (alertRes.ok) {
        const a = await alertRes.json()
        if (a.config) setAlertConfig(a.config)
        setAlertLogs(a.logs || [])
      }
      if (igRes.ok) {
        const ig = await igRes.json()
        setIgStatus(ig)
      }
    } catch (err) {
      console.error("Failed to fetch SQLite history/alerts:", err)
    }
  }, [])

  const handleSaveInstagramConfig = async () => {
    setSavingIg(true)
    setIgSaveMsg(null)
    try {
      const res = await fetch("/api/sentiment/instagram-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: igSessionInput.trim() || undefined,
          csrf_token: igCsrfInput.trim() || undefined,
          min_delay_sec: Number(igStatus.min_delay_sec) || 2.5,
          max_delay_sec: Number(igStatus.max_delay_sec) || 5.5,
          max_req_per_min: Number(igStatus.max_req_per_min) || 10,
        }),
      })
      if (res.ok) {
        const updated = await res.json()
        setIgStatus(updated)
        setIgSessionInput("")
        setIgCsrfInput("")
        setIgSaveMsg("Sesi Instagram (sessionid / csrftoken) & rate limit berhasil disimpan ke ai/.env.")
      } else {
        setIgSaveMsg("Gagal menyimpan konfigurasi Instagram.")
      }
    } finally {
      setSavingIg(false)
    }
  }

  const fetchSentimentData = useCallback(
    async (brand: BrandData, engine: SentraEngine) => {
      setLoading(true)
      setError(null)

      try {
        const response = await fetch("/api/sentiment/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            brand_name: brand.name,
            platforms: brand.platforms,
            limit_per_platform: 30,
            engine,
            brand_industry: brand.industry,
            brand_positioning: brand.positioning,
            brand_values: brand.values,
          }),
        })

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.message || `API error: ${response.status}`)
        }

        const result: SentraApiResponse = await response.json()
        setData(result)
        fetchHistoryAndAlerts(brand.name)
      } catch (err: unknown) {
        console.error("Fetch error:", err)
        setError(err instanceof Error ? err.message : "Failed to fetch sentiment data")
      } finally {
        setLoading(false)
      }
    },
    [fetchHistoryAndAlerts]
  )

  useEffect(() => {
    const stored = localStorage.getItem("sentra_brand")
    if (!stored) {
      router.push("/setup")
      return
    }

    const storedEngine = (localStorage.getItem("sentra_engine") as SentraEngine) || "hybrid"
    setSelectedEngine(storedEngine)

    const brand = JSON.parse(stored) as BrandData
    setBrandData(brand)
    setEditBrand({
      name: brand.name || "",
      industry: brand.industry || "",
      positioning: brand.positioning || "",
      values: Array.isArray(brand.values) ? brand.values : [],
      platforms: Array.isArray(brand.platforms)
        ? brand.platforms.map((p) => ({ platform: p.platform, url: p.url }))
        : [],
    })
    fetchSentimentData(brand, storedEngine)
  }, [router, fetchSentimentData])

  const handleRefresh = async () => {
    if (!brandData || refreshing) return
    setRefreshing(true)
    await fetchSentimentData(brandData, selectedEngine)
    setRefreshing(false)
  }

  const handleEngineChange = async (newEngine: SentraEngine) => {
    setSelectedEngine(newEngine)
    localStorage.setItem("sentra_engine", newEngine)
    if (!brandData) return
    setRefreshing(true)
    await fetchSentimentData(brandData, newEngine)
    setRefreshing(false)
  }

  const handleUpdateCrisis = async (
    id: string,
    status: "Monitoring" | "In Progress" | "Resolved",
    resolution?: string
  ) => {
    const res = await fetch("/api/sentiment/history", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, resolution }),
    })
    if (res.ok) {
      const updated = await res.json()
      const updatedCrisis = updated.crisis
      setData((prev) =>
        prev
          ? {
              ...prev,
              crisis_history: prev.crisis_history.map((item) =>
                item.id === id ? { ...item, ...updatedCrisis } : item
              ),
            }
          : prev
      )
    }
  }

  const handleSaveAlertConfig = async () => {
    if (!brandData) return
    setSavingAlert(true)
    setAlertStatusMsg(null)
    try {
      const res = await fetch("/api/sentiment/alerts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand_name: brandData.name,
          enabled: alertConfig.enabled,
          negative_threshold_pct: Number(alertConfig.negative_threshold_pct) || 25,
          webhook_url: alertConfig.webhook_url,
          email_to: alertConfig.email_to,
        }),
      })
      if (res.ok) {
        const d = await res.json()
        if (d.config) setAlertConfig(d.config)
        setAlertStatusMsg("Pengaturan alert berhasil disimpan ke SQLite.")
      } else {
        setAlertStatusMsg("Gagal menyimpan pengaturan alert.")
      }
    } finally {
      setSavingAlert(false)
    }
  }

  const handleTestAlert = async () => {
    if (!brandData) return
    setTestingAlert(true)
    setAlertStatusMsg(null)
    try {
      await handleSaveAlertConfig()
      const res = await fetch("/api/sentiment/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brand_name: brandData.name }),
      })
      if (res.ok) {
        const result = await res.json()
        const firstMsg = result.deliveries?.[0]?.message || "Test alert diproses."
        setAlertStatusMsg(`Hasil Test Alert: ${firstMsg}`)
        fetchHistoryAndAlerts(brandData.name)
      }
    } finally {
      setTestingAlert(false)
    }
  }

  const generateFallbackPr = () => `## 1. Ringkasan Isu Utama

**Cluster Isu yang Teridentifikasi:**
- **Pengiriman:** Keluhan keterlambatan dan tracking
- **Customer Service:** Response time yang lambat
- **Kualitas Produk:** Beberapa laporan tidak sesuai ekspektasi`

  const handleGetPrRecommendation = async () => {
    if (!data || !brandData) return

    setShowPrModal(true)
    setLoadingPr(true)
    setPrSource(null)
    setPrCopied(false)

    try {
      const response = await fetch("/api/sentiment/pr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positive_count: data.summary.positive,
          negative_count: data.summary.negative,
          neutral_count: data.summary.neutral,
          negative_topics: data.active_crisis_feed.map((c) => c.title),
          sample_negative_comments: data.active_crisis_feed.slice(0, 8).map((c) => c.snippet),
          brand_name: brandData.name,
          brand_industry: brandData.industry,
          brand_positioning: brandData.positioning,
          brand_values: brandData.values,
        }),
      })

      if (response.ok) {
        const result = await response.json()
        setPrRecommendation(result.pr_recommendation || generateFallbackPr())
        setPrSource(result.source === "llm" ? `AI (${result.model || "LLM"})` : "Rule-based Fallback")
      } else {
        setPrRecommendation(generateFallbackPr())
        setPrSource("Fallback")
      }
    } catch {
      setPrRecommendation(generateFallbackPr())
      setPrSource("Fallback")
    } finally {
      setLoadingPr(false)
    }
  }

  const handleCopyPrRecommendation = async () => {
    if (!prRecommendation) return
    try {
      await navigator.clipboard.writeText(prRecommendation)
      setPrCopied(true)
      setTimeout(() => setPrCopied(false), 2000)
    } catch (err) {
      console.error("Failed to copy PR recommendation:", err)
    }
  }

  const handleSaveSettings = async () => {
    if (!editBrand || !editBrand.name.trim()) {
      alert("Nama brand tidak boleh kosong")
      return
    }
    if (editBrand.platforms.length === 0) {
      alert("Tambahkan minimal 1 platform untuk dianalisis")
      return
    }

    localStorage.setItem("sentra_brand", JSON.stringify(editBrand))
    setBrandData(editBrand)
    setSettingsSavedMsg("Pengaturan tersimpan! Menarik data nyata terbaru...")
    setActiveTab("dashboard")
    setRefreshing(true)
    await fetchSentimentData(editBrand, selectedEngine)
    setRefreshing(false)
    setTimeout(() => setSettingsSavedMsg(null), 4000)
  }

  const handleLogout = () => {
    localStorage.removeItem("sentra_brand")
    router.push("/")
  }

  const handleReplyToCrisis = (crisis: SentraCrisisItem) => {
    setAiInitialPrompt(
      `Buatkan draf balasan empatik untuk keluhan dari ${crisis.source} di ${formatPlatformLabel(
        crisis.platform
      )} (${crisis.title}): "${crisis.snippet}"`
    )
    setActiveTab("ask-sentra")
  }

  const sidebarItems = [
    { id: "dashboard", label: "Dashboard Overview", icon: LayoutDashboard },
    { id: "spike", label: "Spike Monitor", icon: Activity },
    { id: "sentiment", label: "Sentiment Trends", icon: TrendingUp },
    { id: "action-plans", label: "Action Plans", icon: CheckSquare },
    { id: "ask-sentra", label: "Ask SENTRA AI", icon: Sparkles },
    { id: "history", label: "Crisis History", icon: History },
    { id: "settings", label: "Settings", icon: Settings },
  ]

  const analyzedComments = useMemo(() => data?.analyzed_comments || [], [data?.analyzed_comments])

  const filteredComments = useMemo(() => {
    const base = analyzedComments.filter((c) => {
      const matchSentiment =
        commentSentimentFilter === "all" ||
        c.sentiment.toLowerCase() === commentSentimentFilter.toLowerCase()
      const matchPlatform =
        commentPlatformFilter === "all" ||
        c.platform.toLowerCase() === commentPlatformFilter.toLowerCase()
      const matchSearch =
        !commentSearch.trim() ||
        c.text.toLowerCase().includes(commentSearch.toLowerCase()) ||
        c.user.toLowerCase().includes(commentSearch.toLowerCase()) ||
        (c.issue_label && c.issue_label.toLowerCase().includes(commentSearch.toLowerCase()))
      return matchSentiment && matchPlatform && matchSearch
    })
    if (commentSort === "confidence") {
      return [...base].sort((a, b) => (b.confidence || 0) - (a.confidence || 0))
    }
    return base
  }, [analyzedComments, commentSentimentFilter, commentPlatformFilter, commentSearch, commentSort])

  const trendChartData = useMemo(() => {
    const limit = trendRange === "7d" ? 7 : trendRange === "30d" ? 15 : 30
    return historyRuns.slice(-limit).map((run, idx) => ({
      name: `Run #${idx + 1}`,
      dateLabel: new Date(run.created_at).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
      }),
      Positive: run.positive_pct,
      Neutral: run.neutral_pct,
      Negative: run.negative_pct,
      total: run.total_comments,
      engine: run.engine_used,
    }))
  }, [historyRuns, trendRange])

  const latestRun = historyRuns.length >= 1 ? historyRuns[historyRuns.length - 1] : null
  const prevRun = historyRuns.length >= 2 ? historyRuns[historyRuns.length - 2] : null
  const firstRun = historyRuns.length >= 2 ? historyRuns[0] : null

  const negativeDelta = latestRun && prevRun ? latestRun.negative_pct - prevRun.negative_pct : null
  const positiveShift = latestRun && firstRun ? latestRun.positive_pct - firstRun.positive_pct : null
  const negativeShift = latestRun && firstRun ? latestRun.negative_pct - firstRun.negative_pct : null

  const peakAlertRun = useMemo(() => {
    if (historyRuns.length === 0) return null
    return historyRuns.reduce((peak, run) => (run.negative_pct > peak.negative_pct ? run : peak), historyRuns[0])
  }, [historyRuns])

  const getSentimentBadgeClasses = (sentiment: string) => {
    if (sentiment === "Positive")
      return "bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300"
    if (sentiment === "Negative")
      return "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300"
    return "bg-[#F1F5F9] text-[#38485D] dark:bg-slate-800 dark:text-slate-300"
  }

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#0B0F17]">
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-[#B10100]" />
          <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
            Menganalisis sentimen nyata ({selectedEngine.toUpperCase()}) dari {brandData?.platforms.length || 0}{" "}
            platform...
          </p>
        </div>
      </div>
    )
  }

  const activeEngineLabel = (data?.meta?.engine || selectedEngine).toUpperCase()

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased selection:bg-[#FEF2F2] selection:text-[#B10100] dark:bg-[#0B0F17] dark:text-[#F8FAFC]">
      {/* Slim Left Sidebar (240px) — Stitch Shell Parity */}
      <aside className="sticky top-0 hidden h-screen w-[240px] shrink-0 flex-col justify-between border-r border-[#E2E8F0] bg-white dark:border-[#1E293B] dark:bg-[#111827] md:flex">
        <div className="flex flex-col gap-6 p-4">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-3 px-2 pt-1">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#B10100] text-white shadow-sm">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 2.5L4.5 5.75V11.5C4.5 16.35 7.7 20.85 12 22C16.3 20.85 19.5 16.35 19.5 11.5V5.75L12 2.5Z"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
                <path
                  d="M7.5 12.25H9.75L11 9.5L13 14.75L14.25 12.25H16.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="flex flex-col items-start gap-1">
              <span className="text-base font-bold leading-none tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                SENTRA
              </span>
              <span className="rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold leading-none text-[#38485D] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
                by Roxvest
              </span>
            </div>
          </Link>

          {/* Primary Navigation */}
          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                    isActive
                      ? "bg-[#FEF2F2] text-[#B10100] dark:bg-red-950/60 dark:text-red-300"
                      : "text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F8FAFC]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* Bottom Sidebar Card + Engine Footer */}
        <div className="flex flex-col gap-3 p-4">
          {brandData && brandData.platforms.length > 0 && (
            <div className="flex flex-col gap-2.5 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-[#1E293B] dark:bg-[#0B0F17]">
              <span className="text-[11px] font-semibold tracking-wide text-[#0F172A] dark:text-[#F8FAFC]">
                Connected Real Sources
              </span>
              <ul className="flex flex-col gap-2">
                {brandData.platforms.map((p, idx) => (
                  <li key={`${p.platform}-${idx}`} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <PlatformIcon platform={p.platform} />
                      <span className="text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                        {formatPlatformLabel(p.platform)}
                      </span>
                    </div>
                    <span className="h-2 w-2 rounded-full bg-[#10B981]" aria-label="Connected" />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="px-1">
            <span className="font-mono text-[11px] font-medium text-[#64748B] tabular-nums dark:text-[#94A3B8]">
              Active Engine: {activeEngineLabel} • {historyRuns.length} saved runs
            </span>
          </div>
        </div>
      </aside>

      {/* Main Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header Bar (64px) */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 dark:border-[#1E293B] dark:bg-[#111827] sm:px-6">
          {/* Left: Brand Switcher + Live Timestamp */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className="inline-flex max-w-[260px] items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 transition-colors hover:border-[#64748B] dark:border-[#334155] dark:bg-[#0B0F17] sm:max-w-xs"
            >
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#B10100]" />
              <span className="truncate text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {brandData?.name || "Brand"}
                {brandData?.industry ? ` • ${brandData.industry}` : ""}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748B] dark:text-[#94A3B8]" aria-hidden="true" />
            </button>
            <span className="hidden text-xs font-medium text-[#64748B] tabular-nums dark:text-[#94A3B8] lg:inline">
              {data?.meta?.last_updated ? `Updated ${data.meta.last_updated}` : "Live"}
            </span>
          </div>

          {/* Right: Engine Selector, Re-Analyze, Bell, Theme Toggle, Avatar */}
          <div className="flex items-center gap-2">
            {/* Engine Selector Pill */}
            <div className="hidden items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-1.5 dark:border-[#334155] dark:bg-[#1E293B] lg:inline-flex">
              <Cpu className="h-3.5 w-3.5 text-[#B10100] dark:text-red-400" aria-hidden="true" />
              <select
                aria-label="Sentiment Engine"
                value={selectedEngine}
                disabled={refreshing}
                onChange={(e) => handleEngineChange(e.target.value as SentraEngine)}
                className="cursor-pointer bg-transparent text-xs font-medium text-[#0F172A] focus:outline-none dark:text-[#F8FAFC]"
              >
                {ENGINE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-white text-[#0F172A] dark:bg-[#111827] dark:text-white">
                    {opt.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Re-Analyze Button */}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[13px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] disabled:opacity-60 dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-[#1E293B]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#64748B] dark:text-[#94A3B8] ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{refreshing ? "Analyzing..." : "Re-Analyze"}</span>
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setActiveTab("spike")}
              aria-label="Notifications and Spike Monitor"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {data && data.summary.negative > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#DC2626] ring-2 ring-white dark:ring-[#111827]" />
              )}
            </button>

            {/* Theme Toggle */}
            <ThemeToggle className="h-9 w-9 border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white" />

            {/* User Avatar Dropdown */}
            <div className="group relative">
              <button
                type="button"
                aria-label="User profile menu"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#FEF2F2] text-xs font-semibold text-[#B10100] transition-colors hover:border-[#B10100] dark:border-[#334155] dark:bg-red-950/60 dark:text-red-300"
              >
                {getInitials(brandData?.name)}
              </button>
              <div className="invisible absolute right-0 top-full z-50 mt-2 w-48 rounded-[10px] border border-[#E2E8F0] bg-white opacity-0 shadow-lg transition-all group-hover:visible group-hover:opacity-100 dark:border-[#334155] dark:bg-[#111827]">
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className="flex w-full items-center gap-2 rounded-t-[10px] px-4 py-2.5 text-left text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] dark:text-[#F8FAFC] dark:hover:bg-[#1E293B]"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Brand &amp; Alert Settings
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-b-[10px] px-4 py-2.5 text-left text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Tab Navigation */}
        <div className="flex gap-2 overflow-x-auto border-b border-[#E2E8F0] bg-white px-4 py-2 dark:border-[#1E293B] dark:bg-[#111827] md:hidden">
          {sidebarItems.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${
                  isActive
                    ? "bg-[#FEF2F2] text-[#B10100] dark:bg-red-950/70 dark:text-red-300"
                    : "bg-[#F1F5F9] text-[#64748B] dark:bg-[#1E293B] dark:text-[#94A3B8]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            )
          })}
        </div>

        {/* Main Bento Content */}
        <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5 p-4 sm:p-6">
          {settingsSavedMsg && (
            <div className="rounded-[10px] border border-emerald-200 bg-[#ECFDF5] px-4 py-3 text-sm font-medium text-[#065F46] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              {settingsSavedMsg}
            </div>
          )}

          {error && (
            <div className="rounded-[10px] border border-red-200 bg-[#FEF2F2] p-4 text-[#991B1B] dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
              <p className="text-sm font-semibold">Error loading data</p>
              <p className="mt-1 text-xs">{error}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 border-red-300 bg-white text-[#991B1B] hover:bg-red-50 dark:border-red-700 dark:bg-[#111827] dark:text-red-200"
                onClick={handleRefresh}
              >
                Try Again
              </Button>
            </div>
          )}

          {/* ==================== TAB 1: DASHBOARD OVERVIEW ==================== */}
          {activeTab === "dashboard" && data && (
            <>
              {/* Row 0: Compact Transparency Strip */}
              {data.platform_status && data.platform_status.length > 0 && (
                <section aria-label="Source transparency status" className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {data.platform_status.map((ps, idx) => {
                      const dotClass =
                        ps.status === "ok"
                          ? "bg-[#10B981]"
                          : ps.status === "empty"
                          ? "bg-[#F59E0B]"
                          : "bg-[#DC2626]"
                      return (
                        <div
                          key={`${ps.platform}-${idx}`}
                          title={ps.message}
                          className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3 py-1 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]"
                        >
                          <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                          <PlatformIcon platform={ps.platform} />
                          <span className="text-xs font-medium text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                            {formatPlatformLabel(ps.platform)} • {ps.count} reviews ({ps.status.toUpperCase()})
                          </span>
                        </div>
                      )
                    })}
                  </div>

                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-medium text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    100% Real Data
                  </span>
                </section>
              )}

              {/* Row 1 + Row 2 */}
              <SentraSentimentDistribution
                summary={data.summary}
                meta={data.meta}
                distribution={data.distribution_by_sentiment}
                crisisFeed={data.active_crisis_feed}
                platformBreakdown={data.platform_breakdown}
                negativeDelta={negativeDelta}
                onReplyToCrisis={handleReplyToCrisis}
              />

              {/* Row 3: AI Executive Summary */}
              <SentraAiSummary
                aiSummary={data.ai_summary}
                onGetPrRecommendation={handleGetPrRecommendation}
              />

              {/* Row 4: Crisis History Table */}
              <SentraCrisisHistory
                items={data.crisis_history}
                onUpdateCrisis={handleUpdateCrisis}
              />
            </>
          )}

          {/* ==================== TAB 2: SPIKE MONITOR ==================== */}
          {activeTab === "spike" && data && (
            <div className="flex flex-col gap-5">
              <div>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F8FAFC]">
                  Spike Monitor
                </h1>
                <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
                  Pemantauan lonjakan sentimen negatif antar sesi tersimpan dan eskalasi klaster isu.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                <article className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8]">
                    Status Kewaspadaan
                  </p>
                  <p className="mt-1.5 text-3xl font-bold text-[#B10100] dark:text-red-400">{data.meta.alert_level}</p>
                  <p className="mt-1 text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                    Negatif: {Math.round(data.summary.negative_ratio * 100)}%
                    {negativeDelta !== null && (
                      <span
                        className={`ml-2 font-semibold ${
                          negativeDelta > 0
                            ? "text-[#DC2626] dark:text-red-400"
                            : negativeDelta < 0
                            ? "text-[#10B981]"
                            : "text-[#64748B]"
                        }`}
                      >
                        ({negativeDelta > 0 ? `+${negativeDelta}%` : `${negativeDelta}%`} vs sesi lalu)
                      </span>
                    )}
                  </p>
                </article>

                <article className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8]">
                    Total Komplain Aktif
                  </p>
                  <p className="mt-1.5 text-3xl font-bold text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                    {data.summary.negative}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                    Dari {data.summary.total_comments} komentar nyata yang dianalisis
                  </p>
                </article>

                <article className="rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8]">
                    Alerting Otomatis
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                    {alertConfig.enabled ? "Aktif" : "Nonaktif"}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                    Ambang: ≥ {alertConfig.negative_threshold_pct}% negatif •{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("settings")}
                      className="font-semibold text-[#B10100] hover:underline dark:text-red-400"
                    >
                      Atur
                    </button>
                  </p>
                </article>
              </div>

              <article className="rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <h2 className="mb-4 text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Konsentrasi Isu Negatif per Kategori
                </h2>
                {data.crisis_history.length > 0 ? (
                  <div className="space-y-4">
                    {data.crisis_history.map((item) => {
                      const pct = Math.round((item.mentions / Math.max(data.summary.negative, 1)) * 100)
                      return (
                        <div key={item.id}>
                          <div className="mb-1.5 flex items-center justify-between text-sm">
                            <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">{item.issue}</span>
                            <span className="text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                              {item.mentions} mentions ({pct}%) • {item.severity} • {item.status}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E293B]">
                            <div
                              className={`h-full rounded-full ${
                                item.severity === "High"
                                  ? "bg-[#B10100]"
                                  : item.severity === "Medium"
                                  ? "bg-[#F59E0B]"
                                  : "bg-[#64748B]"
                              }`}
                              style={{ width: `${Math.max(Math.min(pct, 100), 6)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="py-6 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                    Belum ada lonjakan isu negatif yang terdeteksi.
                  </p>
                )}
              </article>

              <SentraActiveCrisisFeed items={data.active_crisis_feed} onReplyToCrisis={handleReplyToCrisis} />
            </div>
          )}

          {/* ==================== TAB 3: SENTIMENT TRENDS & COMMENTS EXPLORER (STITCH SCREEN 2) ==================== */}
          {activeTab === "sentiment" && data && (
            <div className="flex flex-col gap-5">
              {/* 1. Page Header Row */}
              <section aria-label="Page header" className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F8FAFC]">
                    Sentiment Trends &amp; Comments Explorer
                  </h1>
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                    Historical sentiment trajectory across saved runs with real customer comment drill-down.
                  </p>
                </div>

                <div
                  className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white p-1 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]"
                  role="group"
                  aria-label="Time range"
                >
                  {(
                    [
                      { id: "7d", label: "7 Days" },
                      { id: "30d", label: "30 Days" },
                      { id: "90d", label: "90 Days" },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setTrendRange(r.id)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        trendRange === r.id
                          ? "bg-[#FEF2F2] text-[#B10100] dark:bg-red-950/70 dark:text-red-300"
                          : "text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* 2. Top Period Comparison Strip (3 Metric Cards) */}
              <section aria-label="Period comparison metrics" className="grid grid-cols-1 gap-5 md:grid-cols-3">
                <article className="flex flex-col justify-between gap-2 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">Positive Shift</h2>
                    <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-medium text-[#065F46] tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
                      {positiveShift !== null
                        ? `${positiveShift >= 0 ? "+" : ""}${positiveShift}pp`
                        : `${Math.round(data.summary.positive_ratio * 100)}% now`}
                    </span>
                  </header>
                  <span className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                    {firstRun && latestRun
                      ? `${firstRun.positive_pct}% → ${latestRun.positive_pct}%`
                      : `${Math.round(data.summary.positive_ratio * 100)}%`}
                  </span>
                </article>

                <article className="flex flex-col justify-between gap-2 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">Negative Rate</h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${
                        negativeShift !== null && negativeShift > 0
                          ? "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300"
                          : "bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300"
                      }`}
                    >
                      {negativeShift !== null
                        ? `${negativeShift > 0 ? `+${negativeShift}pp` : `${negativeShift}pp improved`}`
                        : `${Math.round(data.summary.negative_ratio * 100)}% now`}
                    </span>
                  </header>
                  <span className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                    {firstRun && latestRun
                      ? `${firstRun.negative_pct}% → ${latestRun.negative_pct}%`
                      : `${Math.round(data.summary.negative_ratio * 100)}%`}
                  </span>
                </article>

                <article className="flex flex-col justify-between gap-2 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">Peak Alert Session</h2>
                    <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-medium text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300">
                      {peakAlertRun?.alert_level || data.meta.alert_level}
                    </span>
                  </header>
                  <span className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                    {peakAlertRun
                      ? `Run #${peakAlertRun.id} • ${new Date(peakAlertRun.created_at).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                        })}`
                      : "Current Session"}
                  </span>
                </article>
              </section>

              {/* 3. Interactive Historical Trend Chart Card */}
              <section
                aria-label="Historical sentiment chart"
                className="flex flex-col gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]"
              >
                <header className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      Sentiment Over Time ({historyRuns.length} Saved Runs)
                    </h2>
                    <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Persisted in SQLite across analysis sessions
                    </span>
                  </div>

                  {/* Interactive Legend Series Toggles */}
                  <div className="flex items-center gap-2" role="group" aria-label="Toggle chart series">
                    {(
                      [
                        { key: "pos", label: "Positive", dot: "bg-[#10B981]" },
                        { key: "neu", label: "Neutral", dot: "bg-[#64748B]" },
                        { key: "neg", label: "Negative", dot: "bg-[#B10100]" },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setVisibleSeries((prev) => ({ ...prev, [s.key]: !prev[s.key] }))}
                        className={`inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#0F172A] transition-opacity dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC] ${
                          visibleSeries[s.key] ? "opacity-100" : "opacity-40"
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                </header>

                {trendChartData.length > 0 ? (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendChartData}>
                        <CartesianGrid strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.25)" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
                        <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: "10px",
                            borderColor: "#E2E8F0",
                            fontSize: "12px",
                          }}
                        />
                        {visibleSeries.pos && (
                          <Area
                            type="monotone"
                            dataKey="Positive"
                            stroke="#10B981"
                            strokeWidth={2.25}
                            fill="#10B981"
                            fillOpacity={0.14}
                          />
                        )}
                        {visibleSeries.neu && (
                          <Area
                            type="monotone"
                            dataKey="Neutral"
                            stroke="#64748B"
                            strokeWidth={2}
                            fill="#64748B"
                            fillOpacity={0.08}
                          />
                        )}
                        {visibleSeries.neg && (
                          <Area
                            type="monotone"
                            dataKey="Negative"
                            stroke="#B10100"
                            strokeWidth={2.25}
                            fill="#B10100"
                            fillOpacity={0.14}
                          />
                        )}
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="py-10 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                    Belum ada histori sesi tersimpan. Klik Re-Analyze untuk mulai merekam tren.
                  </p>
                )}
              </section>

              {/* 4. Middle Split Row (5:7 Ratio: Sentiment by Platform + Issue Concentration Radar) */}
              <section
                aria-label="Platform sentiment and issue concentration"
                className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12"
              >
                {/* Left Card (5 cols): Sentiment by Platform */}
                <article className="flex flex-col gap-5 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827] lg:col-span-5">
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      Sentiment by Platform
                    </h2>
                    <span className="text-xs font-medium text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                      {data.summary.total_comments} total
                    </span>
                  </header>

                  {data.platform_breakdown && Object.keys(data.platform_breakdown).length > 0 ? (
                    <div className="flex flex-col gap-4">
                      {Object.entries(data.platform_breakdown).map(([plat, stats]) => {
                        const posW = Math.round(stats.positive_ratio * 100)
                        const neuW = Math.round(stats.neutral_ratio * 100)
                        const negW = Math.round(stats.negative_ratio * 100)
                        return (
                          <div key={plat} className="flex flex-col gap-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <PlatformIcon platform={plat} className="h-4 w-4" />
                                <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                                  {formatPlatformLabel(plat)}
                                </span>
                                <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#38485D] tabular-nums dark:bg-[#1E293B] dark:text-[#94A3B8]">
                                  {stats.total_comments}
                                </span>
                              </div>
                              <span className="text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                                Pos {posW}% • Neu {neuW}% • Neg {negW}%
                              </span>
                            </div>
                            <div className="flex h-2.5 w-full gap-1 overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E293B]">
                              {posW > 0 && (
                                <div className="h-full rounded-full bg-[#10B981]" style={{ width: `${posW}%` }} />
                              )}
                              {neuW > 0 && (
                                <div className="h-full rounded-full bg-[#64748B]" style={{ width: `${neuW}%` }} />
                              )}
                              {negW > 0 && (
                                <div className="h-full rounded-full bg-[#B10100]" style={{ width: `${negW}%` }} />
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="py-6 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                      Belum ada data perbandingan platform.
                    </p>
                  )}
                </article>

                {/* Right Card (7 cols): Issue Concentration / Spike Radar */}
                <article className="flex flex-col justify-between gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827] lg:col-span-7">
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      Issue Concentration / Spike Radar
                    </h2>
                    <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      Top complaint clusters
                    </span>
                  </header>

                  <div className="flex flex-col gap-3">
                    {data.crisis_history.length > 0 ? (
                      data.crisis_history.slice(0, 4).map((cluster) => {
                        const pct = Math.max(
                          12,
                          Math.min(100, Math.round((cluster.mentions / Math.max(data.summary.negative, 1)) * 100))
                        )
                        return (
                          <button
                            key={cluster.id}
                            type="button"
                            onClick={() => {
                              setCommentSentimentFilter("negative")
                              setCommentSearch(cluster.issue.split(" ")[0] || "")
                            }}
                            className="group flex flex-col gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-left transition-colors hover:border-[#64748B] dark:border-[#1E293B] dark:bg-[#0B0F17] dark:hover:border-slate-600"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                                  {cluster.issue}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                                    cluster.severity === "High"
                                      ? "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300"
                                      : cluster.severity === "Medium"
                                      ? "bg-[#FFFBEB] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300"
                                      : "bg-[#F1F5F9] text-[#38485D] dark:bg-slate-800 dark:text-slate-300"
                                  }`}
                                >
                                  {cluster.mentions} mentions • {cluster.severity}
                                </span>
                              </div>
                              <ArrowRight
                                className="h-4 w-4 shrink-0 text-[#64748B] transition-colors group-hover:text-[#B10100] dark:text-[#94A3B8] dark:group-hover:text-red-300"
                                aria-hidden="true"
                              />
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E293B]">
                              <div
                                className={`h-full rounded-full ${
                                  cluster.severity === "High"
                                    ? "bg-[#B10100]"
                                    : cluster.severity === "Medium"
                                    ? "bg-[#F59E0B]"
                                    : "bg-[#64748B]"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </button>
                        )
                      })
                    ) : (
                      <p className="py-8 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                        Belum ada klaster komplain aktif.
                      </p>
                    )}
                  </div>
                </article>
              </section>

              {/* 5. Bottom Full-Width Card: Real Comments Explorer */}
              <section
                aria-label="Real Comments Explorer"
                className="flex flex-col gap-5 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]"
              >
                <div className="flex flex-col gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#1E293B]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-semibold text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                      Real Comments Explorer — {analyzedComments.length} Comments
                    </h2>
                    <span className="text-xs font-medium text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                      Showing {filteredComments.length} comment{filteredComments.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {/* Search Input */}
                    <div className="relative min-w-[220px] max-w-sm flex-1">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={commentSearch}
                        onChange={(e) => setCommentSearch(e.target.value)}
                        placeholder="Search keywords or @username..."
                        aria-label="Search keywords or @username"
                        className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-[13px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC] dark:placeholder:text-[#94A3B8]"
                      />
                    </div>

                    {/* Segmented Sentiment Pills */}
                    <div
                      className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F1F5F9] p-1 dark:border-[#334155] dark:bg-[#1E293B]"
                      role="group"
                      aria-label="Filter comments by sentiment"
                    >
                      {(["all", "positive", "neutral", "negative"] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setCommentSentimentFilter(s)}
                          className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                            commentSentimentFilter === s
                              ? "bg-[#FEF2F2] text-[#B10100] dark:bg-red-950/80 dark:text-red-300"
                              : "text-[#38485D] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>

                    {/* Platform & Sort Dropdowns */}
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Filter by platform"
                        value={commentPlatformFilter}
                        onChange={(e) => setCommentPlatformFilter(e.target.value)}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#B10100] dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                      >
                        <option value="all">All Platforms</option>
                        {data.meta.platforms.map((p) => (
                          <option key={p} value={p.toLowerCase()}>
                            {formatPlatformLabel(p)}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Sort comments"
                        value={commentSort}
                        onChange={(e) => setCommentSort(e.target.value as "newest" | "confidence")}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#B10100] dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                      >
                        <option value="newest">Newest First</option>
                        <option value="confidence">Highest Confidence</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Comment Cards List */}
                <div className="flex max-h-[520px] flex-col gap-3 overflow-y-auto pr-1">
                  {filteredComments.length > 0 ? (
                    filteredComments.map((c) => {
                      const confPct = c.confidence <= 1 ? Math.round(c.confidence * 100) : Math.round(c.confidence)
                      const hasLink = Boolean(c.source_url && c.source_url !== "#")
                      return (
                        <article
                          key={c.id}
                          className="flex flex-col gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 transition-colors hover:border-[#94A3B8] dark:border-[#1E293B] dark:bg-[#0B0F17] dark:hover:border-slate-600"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <PlatformIcon platform={c.platform} className="h-4 w-4" />
                              <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                                {c.user}
                              </span>
                              <span className="text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                                {c.relative_time}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getSentimentBadgeClasses(
                                  c.sentiment
                                )}`}
                              >
                                {c.sentiment}
                              </span>
                              <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#38485D] tabular-nums dark:bg-[#1E293B] dark:text-[#94A3B8]">
                                {confPct}% conf
                              </span>
                              {c.issue_label && (
                                <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC]">
                                  {c.issue_label}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setAiInitialPrompt(
                                    `Buatkan balasan pelanggan yang empatik untuk komentar dari ${c.user} di ${formatPlatformLabel(
                                      c.platform
                                    )}: "${c.text}"`
                                  )
                                  setActiveTab("ask-sentra")
                                }}
                                className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#B10100] hover:text-[#B10100] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:border-red-400 dark:hover:text-red-300"
                              >
                                Generate AI Reply
                              </button>
                              {hasLink && (
                                <a
                                  href={c.source_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label="Open Source"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#64748B] transition-colors hover:text-[#B10100] dark:border-[#334155] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:text-red-300"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          </div>
                          <p className="text-sm leading-relaxed text-[#0F172A] dark:text-[#E2E8F0]">{c.text}</p>
                        </article>
                      )
                    })
                  ) : (
                    <p className="py-10 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                      Tidak ada komentar yang cocok dengan filter.
                    </p>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* ==================== TAB 4 & 5: ASK SENTRA AI & ACTION PLANS (STITCH SCREEN 3) ==================== */}
          {(activeTab === "ask-sentra" || activeTab === "action-plans") && data && brandData && (
            <SentraAskAiWorkspace
              brandName={brandData.name}
              brandIndustry={brandData.industry}
              data={data}
              runsCount={historyRuns.length}
              initialPrompt={aiInitialPrompt}
              onClearInitialPrompt={() => setAiInitialPrompt(null)}
              onReAnalyze={handleRefresh}
            />
          )}

          {/* ==================== TAB 6: CRISIS HISTORY & PERSISTENCE LOG ==================== */}
          {activeTab === "history" && data && (
            <div className="flex flex-col gap-5">
              <div>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F8FAFC]">
                  Crisis History &amp; Persistence Log
                </h1>
                <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
                  Kelola status resolusi krisis (tersimpan di SQLite), lihat log alert otomatis, dan audit scraping.
                </p>
              </div>

              <SentraCrisisHistory items={data.crisis_history} onUpdateCrisis={handleUpdateCrisis} />

              {/* Alert Dispatch History */}
              <article className="overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <header className="border-b border-[#E2E8F0] px-6 py-4 dark:border-[#1E293B]">
                  <h2 className="text-base font-semibold text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                    Riwayat Pengiriman Notifikasi Alert ({alertLogs.length})
                  </h2>
                </header>
                <div className="p-6">
                  {alertLogs.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B] dark:border-[#1E293B] dark:text-[#94A3B8]">
                          <tr>
                            <th className="pb-2.5 font-medium">Waktu</th>
                            <th className="pb-2.5 font-medium">Level</th>
                            <th className="pb-2.5 font-medium">Negatif</th>
                            <th className="pb-2.5 font-medium">Channel</th>
                            <th className="pb-2.5 font-medium">Status</th>
                            <th className="pb-2.5 font-medium">Keterangan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                          {alertLogs.map((log) => (
                            <tr key={log.id}>
                              <td className="py-2.5 text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                                {new Date(log.created_at).toLocaleString("id-ID")}
                              </td>
                              <td className="py-2.5 font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                                {log.alert_level}
                              </td>
                              <td className="py-2.5 font-semibold text-[#DC2626] tabular-nums dark:text-red-400">
                                {log.negative_pct}%
                              </td>
                              <td className="py-2.5 capitalize text-[#0F172A] dark:text-[#E2E8F0]">{log.channel}</td>
                              <td className="py-2.5">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                    log.status === "sent"
                                      ? "bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300"
                                      : log.status === "failed"
                                      ? "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300"
                                      : "bg-[#F1F5F9] text-[#38485D] dark:bg-slate-800 dark:text-slate-300"
                                  }`}
                                >
                                  {log.status}
                                </span>
                              </td>
                              <td className="py-2.5 text-xs text-[#64748B] dark:text-[#94A3B8]">{log.message}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="py-4 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                      Belum ada alert terkirim. Aktifkan notifikasi Webhook/Email di menu Settings.
                    </p>
                  )}
                </div>
              </article>

              {/* Scraping Audit */}
              {data.platform_status && data.platform_status.length > 0 && (
                <article className="overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                  <header className="border-b border-[#E2E8F0] px-6 py-4 dark:border-[#1E293B]">
                    <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      Log Penarikan Data Nyata (Scraping Audit)
                    </h2>
                  </header>
                  <div className="overflow-x-auto p-6">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E2E8F0] text-xs text-[#64748B] dark:border-[#1E293B] dark:text-[#94A3B8]">
                        <tr>
                          <th className="pb-2.5 font-medium">Platform</th>
                          <th className="pb-2.5 font-medium">Target URL / Query</th>
                          <th className="pb-2.5 font-medium">Status</th>
                          <th className="pb-2.5 font-medium">Jumlah</th>
                          <th className="pb-2.5 font-medium">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E293B]">
                        {data.platform_status.map((ps, i) => (
                          <tr key={`${ps.platform}-${i}`}>
                            <td className="py-2.5 font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                              <span className="inline-flex items-center gap-2">
                                <PlatformIcon platform={ps.platform} />
                                {formatPlatformLabel(ps.platform)}
                              </span>
                            </td>
                            <td className="max-w-[240px] truncate py-2.5 font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                              {ps.url}
                            </td>
                            <td className="py-2.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                  ps.status === "ok"
                                    ? "bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : ps.status === "empty"
                                    ? "bg-[#FFFBEB] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300"
                                    : "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300"
                                }`}
                              >
                                {ps.status}
                              </span>
                            </td>
                            <td className="py-2.5 text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">{ps.count}</td>
                            <td className="py-2.5 text-xs text-[#64748B] dark:text-[#94A3B8]">{ps.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              )}
            </div>
          )}

          {/* ==================== TAB 7: SETTINGS ==================== */}
          {activeTab === "settings" && editBrand && (
            <div className="flex max-w-3xl flex-col gap-5">
              <div>
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F8FAFC]">
                  Engine, Alerting &amp; Brand Settings
                </h1>
                <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
                  Pilih model klasifikasi AI, atur notifikasi krisis otomatis, atau ubah profil &amp; platform brand.
                </p>
              </div>

              {/* Card 1: AI Engine Selector */}
              <article className="space-y-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <div className="flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-[#B10100] dark:text-red-400" />
                  <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    Pilihan Engine Klasifikasi Sentimen
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {ENGINE_OPTIONS.map((opt) => {
                    const active = selectedEngine === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleEngineChange(opt.id)}
                        className={`rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? "border-[#B10100] bg-[#FEF2F2] ring-1 ring-[#B10100] dark:border-red-400 dark:bg-red-950/40 dark:ring-red-400"
                            : "border-[#E2E8F0] bg-white hover:border-[#94A3B8] dark:border-[#334155] dark:bg-[#0B0F17]"
                        }`}
                      >
                        <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">{opt.label}</p>
                        <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">{opt.desc}</p>
                      </button>
                    )
                  })}
                </div>
              </article>

              {/* Card 2: Automated Alerting Configuration */}
              <article className="space-y-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bell className="h-5 w-5 text-[#B10100] dark:text-red-400" />
                    <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      Notifikasi Krisis Otomatis (Webhook / WhatsApp / Email)
                    </h2>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={alertConfig.enabled}
                      onChange={(e) => setAlertConfig({ ...alertConfig, enabled: e.target.checked })}
                      className="h-4 w-4 accent-[#B10100]"
                    />
                    <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">Aktifkan Alert</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="alertThreshold">Ambang Sentimen Negatif (%)</Label>
                    <Input
                      id="alertThreshold"
                      type="number"
                      min={1}
                      max={100}
                      value={alertConfig.negative_threshold_pct}
                      onChange={(e) =>
                        setAlertConfig({ ...alertConfig, negative_threshold_pct: Number(e.target.value) })
                      }
                      className="mt-1 bg-[#F8FAFC] dark:bg-[#0B0F17]"
                    />
                    <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Kirim peringatan otomatis jika komplain ≥ nilai ini.
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="alertEmail">Email Tujuan (Opsional, via SMTP)</Label>
                    <Input
                      id="alertEmail"
                      type="email"
                      placeholder="pr-team@brand.com"
                      value={alertConfig.email_to}
                      onChange={(e) => setAlertConfig({ ...alertConfig, email_to: e.target.value })}
                      className="mt-1 bg-[#F8FAFC] dark:bg-[#0B0F17]"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="alertWebhook">Webhook URL (Slack / Discord / n8n / WhatsApp Gateway)</Label>
                  <Input
                    id="alertWebhook"
                    placeholder="https://discord.com/api/webhooks/... atau endpoint WhatsApp gateway"
                    value={alertConfig.webhook_url}
                    onChange={(e) => setAlertConfig({ ...alertConfig, webhook_url: e.target.value })}
                    className="mt-1 bg-[#F8FAFC] font-mono text-xs dark:bg-[#0B0F17]"
                  />
                </div>

                {alertStatusMsg && (
                  <p className="rounded-md border border-emerald-200 bg-[#ECFDF5] px-3 py-2 text-xs text-[#065F46] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {alertStatusMsg}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" disabled={testingAlert} onClick={handleTestAlert}>
                    <Send className="mr-1.5 h-4 w-4" />
                    {testingAlert ? "Mengirim..." : "Test Alert"}
                  </Button>
                  <Button
                    type="button"
                    disabled={savingAlert}
                    onClick={handleSaveAlertConfig}
                    className="bg-[#B10100] text-white hover:bg-[#510100] dark:bg-[#C81E1E]"
                  >
                    <Save className="mr-1.5 h-4 w-4" />
                    {savingAlert ? "Menyimpan..." : "Simpan Alert Config"}
                  </Button>
                </div>
              </article>

              {/* Card 2B: Instagram Session & Rate Limiter */}
              <article className="space-y-4 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                      Instagram Session ID, CSRF Token &amp; Rate Limiter
                    </h2>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Ambil <code className="rounded bg-[#F1F5F9] px-1 font-mono dark:bg-[#1E293B]">sessionid</code>{" "}
                      &amp; <code className="rounded bg-[#F1F5F9] px-1 font-mono dark:bg-[#1E293B]">csrftoken</code>{" "}
                      dari Browser DevTools → Cookies Instagram.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-medium ${
                        igStatus.session_configured
                          ? "bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-[#FFFBEB] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300"
                      }`}
                    >
                      sessionid: {igStatus.session_configured ? igStatus.session_preview : "Belum diisi"}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-medium ${
                        igStatus.csrf_configured
                          ? "bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-[#F1F5F9] text-[#38485D] dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      csrftoken: {igStatus.csrf_configured ? igStatus.csrf_preview : "Auto-fetch"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="igSessionId">Instagram sessionid</Label>
                    <Input
                      id="igSessionId"
                      type="password"
                      placeholder="Tempel nilai cookie sessionid"
                      value={igSessionInput}
                      onChange={(e) => setIgSessionInput(e.target.value)}
                      className="mt-1 bg-[#F8FAFC] font-mono text-xs dark:bg-[#0B0F17]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="igCsrfToken">Instagram csrftoken</Label>
                    <Input
                      id="igCsrfToken"
                      type="password"
                      placeholder="Tempel nilai cookie csrftoken (opsional)"
                      value={igCsrfInput}
                      onChange={(e) => setIgCsrfInput(e.target.value)}
                      className="mt-1 bg-[#F8FAFC] font-mono text-xs dark:bg-[#0B0F17]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="igMinDelay">Min Delay (detik)</Label>
                    <Input
                      id="igMinDelay"
                      type="number"
                      step="0.5"
                      min={1}
                      max={30}
                      value={igStatus.min_delay_sec}
                      onChange={(e) => setIgStatus({ ...igStatus, min_delay_sec: Number(e.target.value) })}
                      className="mt-1 bg-[#F8FAFC] dark:bg-[#0B0F17]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="igMaxDelay">Max Delay (detik)</Label>
                    <Input
                      id="igMaxDelay"
                      type="number"
                      step="0.5"
                      min={1.5}
                      max={60}
                      value={igStatus.max_delay_sec}
                      onChange={(e) => setIgStatus({ ...igStatus, max_delay_sec: Number(e.target.value) })}
                      className="mt-1 bg-[#F8FAFC] dark:bg-[#0B0F17]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="igMaxRpm">Max Request / Menit</Label>
                    <Input
                      id="igMaxRpm"
                      type="number"
                      min={1}
                      max={30}
                      value={igStatus.max_req_per_min}
                      onChange={(e) => setIgStatus({ ...igStatus, max_req_per_min: Number(e.target.value) })}
                      className="mt-1 bg-[#F8FAFC] dark:bg-[#0B0F17]"
                    />
                  </div>
                </div>

                {igSaveMsg && (
                  <p className="rounded-md border border-emerald-200 bg-[#ECFDF5] px-3 py-2 text-xs text-[#065F46] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {igSaveMsg}
                  </p>
                )}

                <div className="flex justify-end">
                  <Button
                    type="button"
                    disabled={savingIg}
                    onClick={handleSaveInstagramConfig}
                    className="bg-[#B10100] text-white hover:bg-[#510100] dark:bg-[#C81E1E]"
                  >
                    <Save className="mr-1.5 h-4 w-4" />
                    {savingIg ? "Menyimpan..." : "Simpan Konfigurasi Instagram"}
                  </Button>
                </div>
              </article>

              {/* Card 3: Brand & Platforms */}
              <article className="space-y-5 rounded-[14px] border border-[#E2E8F0] bg-white p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Profil Brand &amp; Platform
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="editBrandName">Nama Brand *</Label>
                    <Input
                      id="editBrandName"
                      value={editBrand.name}
                      onChange={(e) => setEditBrand({ ...editBrand, name: e.target.value })}
                      className="mt-1 bg-[#F8FAFC] dark:bg-[#0B0F17]"
                    />
                  </div>
                  <div>
                    <Label htmlFor="editIndustry">Industri</Label>
                    <select
                      id="editIndustry"
                      value={editBrand.industry}
                      onChange={(e) => setEditBrand({ ...editBrand, industry: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#B10100] dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                    >
                      <option value="">Pilih industri...</option>
                      {INDUSTRY_OPTIONS.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="editPositioning">Brand Positioning</Label>
                  <Textarea
                    id="editPositioning"
                    rows={2}
                    value={editBrand.positioning}
                    onChange={(e) => setEditBrand({ ...editBrand, positioning: e.target.value })}
                    className="mt-1 bg-[#F8FAFC] dark:bg-[#0B0F17]"
                  />
                </div>

                <div>
                  <Label>Brand Values</Label>
                  <div className="mt-1 flex gap-2">
                    <Input
                      placeholder="Tambah nilai brand..."
                      value={newValueInput}
                      onChange={(e) => setNewValueInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newValueInput.trim()) {
                          e.preventDefault()
                          if (!editBrand.values.includes(newValueInput.trim())) {
                            setEditBrand({
                              ...editBrand,
                              values: [...editBrand.values, newValueInput.trim()],
                            })
                          }
                          setNewValueInput("")
                        }
                      }}
                      className="bg-[#F8FAFC] dark:bg-[#0B0F17]"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        if (newValueInput.trim() && !editBrand.values.includes(newValueInput.trim())) {
                          setEditBrand({
                            ...editBrand,
                            values: [...editBrand.values, newValueInput.trim()],
                          })
                          setNewValueInput("")
                        }
                      }}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {editBrand.values.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {editBrand.values.map((val) => (
                        <span
                          key={val}
                          className="inline-flex items-center gap-1 rounded-full bg-[#FEF2F2] px-3 py-1 text-xs font-medium text-[#B10100] dark:bg-red-950/60 dark:text-red-300"
                        >
                          {val}
                          <button
                            type="button"
                            onClick={() =>
                              setEditBrand({
                                ...editBrand,
                                values: editBrand.values.filter((v) => v !== val),
                              })
                            }
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-[#E2E8F0] pt-4 dark:border-[#1E293B]">
                  <Label className="mb-2 block">Platform Terhubung ({editBrand.platforms.length})</Label>
                  <div className="mb-4 space-y-2">
                    {editBrand.platforms.map((p, idx) => (
                      <div
                        key={`${p.platform}-${idx}`}
                        className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 dark:border-[#334155] dark:bg-[#0B0F17]"
                      >
                        <div className="min-w-0">
                          <p className="inline-flex items-center gap-2 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                            <PlatformIcon platform={p.platform} />
                            {formatPlatformLabel(p.platform)}
                          </p>
                          <p className="truncate font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">{p.url}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditBrand({
                              ...editBrand,
                              platforms: editBrand.platforms.filter((_, i) => i !== idx),
                            })
                          }
                          className="p-1 text-[#94A3B8] hover:text-[#DC2626]"
                          title="Hapus platform"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select
                      value={newPlatformId}
                      onChange={(e) => setNewPlatformId(e.target.value)}
                      className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                    >
                      {SUPPORTED_PLATFORMS.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.name}
                        </option>
                      ))}
                    </select>
                    <Input
                      placeholder={
                        SUPPORTED_PLATFORMS.find((s) => s.id === newPlatformId)?.placeholder || "URL platform..."
                      }
                      value={newPlatformUrl}
                      onChange={(e) => setNewPlatformUrl(e.target.value)}
                      className="flex-1 bg-[#F8FAFC] dark:bg-[#0B0F17]"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!newPlatformUrl.trim()}
                      onClick={() => {
                        if (!newPlatformUrl.trim()) return
                        setEditBrand({
                          ...editBrand,
                          platforms: [
                            ...editBrand.platforms,
                            { platform: newPlatformId, url: newPlatformUrl.trim() },
                          ],
                        })
                        setNewPlatformUrl("")
                      }}
                    >
                      <Plus className="mr-1 h-4 w-4" /> Tambah
                    </Button>
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-[#1E293B]">
                  <Button variant="outline" onClick={() => setActiveTab("dashboard")}>
                    Batal
                  </Button>
                  <Button
                    className="bg-[#B10100] text-white hover:bg-[#510100] dark:bg-[#C81E1E]"
                    onClick={handleSaveSettings}
                  >
                    <Save className="mr-2 h-4 w-4" /> Simpan &amp; Analisis Ulang
                  </Button>
                </div>
              </article>
            </div>
          )}
        </main>
      </div>

      {/* PR Consultant Strategy Modal */}
      {showPrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#334155] dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4 dark:border-[#1E293B]">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B10100] dark:bg-red-950/60 dark:text-red-300">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  PR Consultant Strategy
                </h3>
                {prSource && (
                  <span className="rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-medium text-[#B10100] dark:bg-red-950/60 dark:text-red-300">
                    {prSource}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowPrModal(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-6">
              {loadingPr ? (
                <div className="py-12 text-center">
                  <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-[#B10100]" />
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">Generating PR strategy...</p>
                </div>
              ) : (
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#0F172A] dark:text-[#E2E8F0]">
                  {prRecommendation}
                </pre>
              )}
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4 dark:border-[#1E293B] dark:bg-[#0B0F17]">
              {!loadingPr && prRecommendation && (
                <Button
                  variant="outline"
                  onClick={handleCopyPrRecommendation}
                  className="border-[#B10100] bg-white text-[#B10100] hover:bg-[#FEF2F2] dark:border-red-400 dark:bg-[#111827] dark:text-red-300"
                >
                  {prCopied ? "Copied!" : "Copy Strategy"}
                </Button>
              )}
              <Button variant="outline" onClick={() => setShowPrModal(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
