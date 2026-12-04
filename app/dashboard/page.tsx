"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import {
  Bell,
  User,
  ChevronDown,
  BarChart3,
  TrendingUp,
  MessageCircle,
  History,
  AlertTriangle,
  Settings,
  LogOut,
  Loader2,
  RefreshCw,
  Plus,
  X,
  Save,
  ExternalLink,
  Search,
  Cpu,
  Send,
} from "lucide-react"
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import {
  SentraSentimentDistribution,
  SentraAiSummary,
  SentraCrisisHistory,
  SentraActiveCrisisFeed,
} from "@/components/dashboard"

import type {
  SentraApiResponse,
  SentraEngine,
  SentraAnalysisRun,
  SentraAlertConfig,
  SentraAlertLog,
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

const ENGINE_OPTIONS: { id: SentraEngine; label: string; desc: string }[] = [
  { id: "hybrid", label: "Hybrid (SVM + LLM)", desc: "Cepat + verifikasi LLM pada komentar ambigu" },
  { id: "indobert", label: "IndoBERT (Transformer)", desc: "Deep Learning Bahasa Indonesia (fine-tuned)" },
  { id: "svm", label: "Local SVM (TF-IDF)", desc: "Ultra cepat lokal tanpa panggilan LLM klasifikasi" },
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

export default function Dashboard() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState("dashboard")
  const [brandData, setBrandData] = useState<BrandData | null>(null)
  const [selectedEngine, setSelectedEngine] = useState<SentraEngine>("hybrid")
  const [commentLimit, setCommentLimit] = useState<number>(12)
  const [autoRefreshMin, setAutoRefreshMin] = useState<number>(0)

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

  // Sentiment Trends / Comments Explorer filters
  const [commentSentimentFilter, setCommentSentimentFilter] = useState<string>("all")
  const [commentPlatformFilter, setCommentPlatformFilter] = useState<string>("all")
  const [commentSearch, setCommentSearch] = useState<string>("")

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
    max_comments?: number
  }>({
    session_configured: false,
    session_preview: "",
    csrf_configured: false,
    csrf_preview: "",
    min_delay_sec: 2.5,
    max_delay_sec: 5.5,
    max_req_per_min: 10,
    max_comments: 12,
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
          max_comments: Math.min(Math.max(Number(igStatus.max_comments) || 12, 1), 20),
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
    async (brand: BrandData, engine: SentraEngine, limitOverride?: number) => {
      setLoading(true)
      setError(null)
      const safeLimit = Math.min(Math.max(limitOverride ?? commentLimit ?? 12, 1), 20)

      try {
        const response = await fetch("/api/sentiment/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            brand_name: brand.name,
            platforms: brand.platforms,
            limit_per_platform: safeLimit,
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
      } catch (err: any) {
        console.error("Fetch error:", err)
        setError(err.message || "Failed to fetch sentiment data")
      } finally {
        setLoading(false)
      }
    },
    [fetchHistoryAndAlerts, commentLimit]
  )

  useEffect(() => {
    const stored = localStorage.getItem("sentra_brand")
    if (!stored) {
      router.push("/setup")
      return
    }

    const storedEngine = (localStorage.getItem("sentra_engine") as SentraEngine) || "hybrid"
    const storedLimit = Math.min(Math.max(Number(localStorage.getItem("sentra_limit")) || 12, 1), 20)
    setSelectedEngine(storedEngine)
    setCommentLimit(storedLimit)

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
    fetchSentimentData(brand, storedEngine, storedLimit)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  // Polite Real-Time Auto-Refresh (minimal 5 menit agar aman dari deteksi bot)
  useEffect(() => {
    if (!autoRefreshMin || autoRefreshMin < 5 || !brandData) return
    const intervalMs = autoRefreshMin * 60 * 1000
    const timer = setInterval(async () => {
      setRefreshing(true)
      await fetchSentimentData(brandData, selectedEngine, commentLimit)
      setRefreshing(false)
    }, intervalMs)
    return () => clearInterval(timer)
  }, [autoRefreshMin, brandData, selectedEngine, commentLimit, fetchSentimentData])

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
      // Save latest config first so test uses current values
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
        setPrSource(
          result.source === "llm" ? `AI (${result.model || "LLM"})` : "Rule-based Fallback"
        )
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

  const generateFallbackPr = () => `## 1. Ringkasan Isu Utama

**Cluster Isu yang Teridentifikasi:**
- **Pengiriman:** Keluhan keterlambatan dan tracking
- **Customer Service:** Response time yang lambat
- **Kualitas Produk:** Beberapa laporan tidak sesuai ekspektasi`

  const handleLogout = () => {
    localStorage.removeItem("sentra_brand")
    router.push("/")
  }

  const sidebarItems = [
    { id: "dashboard", label: "Dashboard", icon: BarChart3 },
    { id: "spike", label: "Spike Monitor", icon: TrendingUp },
    { id: "sentiment", label: "Sentiment Trends", icon: MessageCircle },
    { id: "history", label: "Alert History", icon: History },
    { id: "reports", label: "Crisis Reports", icon: AlertTriangle },
    { id: "settings", label: "Settings", icon: Settings },
  ]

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

  const getSentimentBadge = (sentiment: string) => {
    if (sentiment === "Positive") return "bg-emerald-100 text-emerald-700"
    if (sentiment === "Negative") return "bg-red-100 text-red-700"
    return "bg-slate-100 text-slate-700"
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-12 w-12 text-[#B10100] animate-spin mx-auto mb-4" />
          <p className="text-gray-600">
            Menganalisis sentimen nyata ({selectedEngine.toUpperCase()}) dari{" "}
            {brandData?.platforms.length || 0} platform...
          </p>
        </div>
      </div>
    )
  }

  const analyzedComments = data?.analyzed_comments || []
  const filteredComments = analyzedComments.filter((c) => {
    const matchSentiment =
      commentSentimentFilter === "all" ||
      c.sentiment.toLowerCase() === commentSentimentFilter.toLowerCase()
    const matchPlatform =
      commentPlatformFilter === "all" ||
      c.platform.toLowerCase() === commentPlatformFilter.toLowerCase()
    const matchSearch =
      !commentSearch.trim() ||
      c.text.toLowerCase().includes(commentSearch.toLowerCase()) ||
      c.user.toLowerCase().includes(commentSearch.toLowerCase())
    return matchSentiment && matchPlatform && matchSearch
  })

  // Trend chart data & spike delta from SQLite runs
  const trendChartData = historyRuns.map((run, idx) => ({
    name: `#${idx + 1} (${new Date(run.created_at).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    })})`,
    Positive: run.positive_pct,
    Neutral: run.neutral_pct,
    Negative: run.negative_pct,
    total: run.total_comments,
    engine: run.engine_used,
  }))

  const latestRun = historyRuns.length >= 1 ? historyRuns[historyRuns.length - 1] : null
  const prevRun = historyRuns.length >= 2 ? historyRuns[historyRuns.length - 2] : null
  const negativeDelta =
    latestRun && prevRun ? latestRun.negative_pct - prevRun.negative_pct : null

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between shadow-sm gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-xl font-bold text-[#B10100] whitespace-nowrap">
            SENTRA <span className="font-normal text-gray-800">by Roxvest</span>
          </h1>
          {brandData && (
            <span className="bg-[#B10100]/10 text-[#B10100] px-3 py-1 rounded-full text-sm font-medium truncate">
              {brandData.name}
            </span>
          )}
        </div>

        <div className="flex items-center space-x-3">
          {/* AI Engine Switcher */}
          <div className="hidden lg:flex items-center gap-1.5 bg-gray-100 border border-gray-200 rounded-md px-2.5 py-1">
            <Cpu className="h-3.5 w-3.5 text-[#B10100]" />
            <select
              aria-label="Sentiment Engine"
              value={selectedEngine}
              disabled={refreshing}
              onChange={(e) => handleEngineChange(e.target.value as SentraEngine)}
              className="bg-transparent text-xs font-medium text-gray-700 focus:outline-none cursor-pointer"
            >
              {ENGINE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Anti-Bot Comment Limit & Polite Real-Time Auto-Sync */}
          <div className="hidden xl:flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1">
            <span className="text-[11px] font-semibold text-emerald-800">Anti-Bot Limit:</span>
            <select
              aria-label="Comment Limit"
              value={commentLimit}
              disabled={refreshing}
              onChange={(e) => {
                const v = Number(e.target.value)
                setCommentLimit(v)
                localStorage.setItem("sentra_limit", String(v))
              }}
              className="bg-transparent text-xs font-semibold text-emerald-700 focus:outline-none cursor-pointer"
            >
              <option value={5}>5 komen</option>
              <option value={10}>10 komen</option>
              <option value={12}>12 komen (Aman)</option>
              <option value={15}>15 komen</option>
              <option value={20}>20 komen (Maks)</option>
            </select>
          </div>

          <div className="hidden md:flex items-center gap-1.5 bg-gray-100 border border-gray-200 rounded-md px-2.5 py-1">
            <span
              className={`w-2 h-2 rounded-full ${
                autoRefreshMin > 0 ? "bg-emerald-500 animate-pulse" : "bg-gray-400"
              }`}
            />
            <select
              aria-label="Real-Time Polling Interval"
              value={autoRefreshMin}
              disabled={refreshing}
              onChange={(e) => setAutoRefreshMin(Number(e.target.value))}
              className="bg-transparent text-xs font-medium text-gray-700 focus:outline-none cursor-pointer"
            >
              <option value={0}>Sync: Manual</option>
              <option value={5}>Live: tiap 5 mnt</option>
              <option value={10}>Live: tiap 10 mnt</option>
              <option value={15}>Live: tiap 15 mnt</option>
            </select>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            className="border-gray-300 text-gray-700 hover:bg-gray-100"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Analyzing..." : "Refresh"}
          </Button>
          <button
            onClick={() => setActiveTab("spike")}
            title="Lihat Spike Monitor"
            className="relative p-2 rounded-full hover:bg-gray-100"
          >
            <Bell className="h-5 w-5 text-gray-700" />
            {data && data.summary.negative > 0 && (
              <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full" />
            )}
          </button>
          <div className="flex items-center space-x-2 cursor-pointer group relative">
            <div className="w-8 h-8 rounded-full bg-[#B10100] flex items-center justify-center">
              <User className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-medium text-gray-800 hidden sm:inline">
              {brandData?.name || "Admin"}
            </span>
            <ChevronDown className="h-3 w-3 text-gray-500" />
            <div className="absolute top-full right-0 mt-2 w-48 bg-white border border-gray-200 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
              <button
                onClick={() => setActiveTab("settings")}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 rounded-t-lg"
              >
                <Settings className="h-4 w-4" />
                Brand & Alert Settings
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 rounded-b-lg"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Tab Navigation */}
      <div className="md:hidden bg-white border-b border-gray-200 px-4 py-2 flex gap-2 overflow-x-auto">
        {sidebarItems.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap ${
                activeTab === item.id ? "bg-[#B10100] text-white" : "bg-gray-100 text-gray-700"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          )
        })}
      </div>

      <div className="flex flex-1">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-gray-200 p-4 hidden md:block">
          <nav className="space-y-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center px-4 py-2.5 rounded-lg transition-colors ${
                    activeTab === item.id
                      ? "bg-[#B10100] text-white"
                      : "hover:bg-gray-100 text-gray-700"
                  }`}
                >
                  <Icon className="h-4 w-4 mr-3" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* Connected Platforms */}
          {brandData && brandData.platforms.length > 0 && (
            <div className="mt-8 pt-4 border-t border-gray-200">
              <p className="text-xs text-gray-500 uppercase tracking-wide mb-3 font-medium">
                Platform Terhubung
              </p>
              <div className="space-y-2">
                {brandData.platforms.map((p) => (
                  <div key={p.platform} className="flex items-center gap-2 text-sm text-gray-600">
                    <span className="w-2 h-2 bg-green-500 rounded-full" />
                    <span>{getPlatformIcon(p.platform)}</span>
                    {p.platform.charAt(0).toUpperCase() + p.platform.slice(1)}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Engine & Persistence Indicator */}
          <div className="mt-6 pt-4 border-t border-gray-200 text-xs text-gray-500 space-y-1">
            <p className="font-medium text-gray-700">Engine Aktif:</p>
            <p className="font-mono text-[#B10100] uppercase">
              {data?.meta?.engine || selectedEngine}
            </p>
            <p className="pt-1">
              Riwayat tersimpan: <strong className="text-gray-700">{historyRuns.length}</strong> sesi
            </p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6 max-w-full overflow-x-hidden">
          {settingsSavedMsg && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 text-sm">
              {settingsSavedMsg}
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
              <p className="font-medium">Error loading data</p>
              <p className="text-sm">{error}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2 text-red-700 border-red-300"
                onClick={handleRefresh}
              >
                Try Again
              </Button>
            </div>
          )}

          {/* TAB 1: DASHBOARD OVERVIEW */}
          {activeTab === "dashboard" && data && (
            <>
              {data.platform_status && data.platform_status.length > 0 && (
                <div className="mb-6 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 mr-1">
                    Sumber Data Nyata:
                  </span>
                  {data.platform_status.map((ps, idx) => {
                    const badgeStyle =
                      ps.status === "ok"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : ps.status === "empty"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-red-50 text-red-700 border-red-200"
                    return (
                      <div
                        key={`${ps.platform}-${idx}`}
                        title={ps.message}
                        className={`inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border ${badgeStyle}`}
                      >
                        <span>{getPlatformIcon(ps.platform)}</span>
                        <span className="font-semibold capitalize">{ps.platform}</span>
                        <span>• {ps.count} ulasan</span>
                        {ps.status !== "ok" && <span className="opacity-80">({ps.status})</span>}
                      </div>
                    )
                  })}
                  <span className="ml-auto text-xs bg-slate-100 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-full font-medium">
                    Engine: {(data.meta.engine || selectedEngine).toUpperCase()}
                  </span>
                </div>
              )}

              <SentraSentimentDistribution
                summary={data.summary}
                meta={data.meta}
                distribution={data.distribution_by_sentiment}
                crisisFeed={data.active_crisis_feed}
                platformBreakdown={data.platform_breakdown}
              />

              <div className="mb-6">
                <SentraAiSummary
                  aiSummary={data.ai_summary}
                  onGetPrRecommendation={handleGetPrRecommendation}
                />
              </div>

              <SentraCrisisHistory
                items={data.crisis_history}
                onUpdateCrisis={handleUpdateCrisis}
              />
            </>
          )}

          {/* TAB 2: SPIKE MONITOR */}
          {activeTab === "spike" && data && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Spike Monitor</h2>
                <p className="text-sm text-gray-500">
                  Pemantauan lonjakan sentimen negatif antar sesi tersimpan dan eskalasi klaster isu.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="bg-white border border-gray-200">
                  <CardContent className="p-5">
                    <p className="text-xs font-semibold uppercase text-gray-500">Status Kewaspadaan</p>
                    <p className="text-3xl font-bold text-[#B10100] mt-1">{data.meta.alert_level}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Negatif: {Math.round(data.summary.negative_ratio * 100)}%
                      {negativeDelta !== null && (
                        <span
                          className={`ml-2 font-semibold ${
                            negativeDelta > 0
                              ? "text-red-600"
                              : negativeDelta < 0
                              ? "text-emerald-600"
                              : "text-gray-500"
                          }`}
                        >
                          ({negativeDelta > 0 ? `+${negativeDelta}%` : `${negativeDelta}%`} vs sesi lalu)
                        </span>
                      )}
                    </p>
                  </CardContent>
                </Card>
                <Card className="bg-white border border-gray-200">
                  <CardContent className="p-5">
                    <p className="text-xs font-semibold uppercase text-gray-500">Total Komplain Aktif</p>
                    <p className="text-3xl font-bold text-gray-900 mt-1">{data.summary.negative}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Dari {data.summary.total_comments} komentar nyata yang dianalisis
                    </p>
                  </CardContent>
                </Card>
                <Card className="bg-white border border-gray-200">
                  <CardContent className="p-5">
                    <p className="text-xs font-semibold uppercase text-gray-500">Alerting Otomatis</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">
                      {alertConfig.enabled ? "Aktif" : "Nonaktif"}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Ambang: ≥ {alertConfig.negative_threshold_pct}% negatif •{" "}
                      <button
                        onClick={() => setActiveTab("settings")}
                        className="text-[#B10100] hover:underline font-medium"
                      >
                        Atur
                      </button>
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card className="bg-white border border-gray-200">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Konsentrasi Isu Negatif per Kategori
                  </h3>
                  {data.crisis_history.length > 0 ? (
                    <div className="space-y-4">
                      {data.crisis_history.map((item) => {
                        const pct = Math.round(
                          (item.mentions / Math.max(data.summary.negative, 1)) * 100
                        )
                        return (
                          <div key={item.id}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="font-medium text-gray-800">{item.issue}</span>
                              <span className="text-gray-500">
                                {item.mentions} mentions ({pct}%) • {item.severity} • {item.status}
                              </span>
                            </div>
                            <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                              <div
                                className={`h-2.5 rounded-full ${
                                  item.severity === "High"
                                    ? "bg-red-600"
                                    : item.severity === "Medium"
                                    ? "bg-amber-500"
                                    : "bg-slate-400"
                                }`}
                                style={{ width: `${Math.max(Math.min(pct, 100), 6)}%` }}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 py-6 text-center">
                      Belum ada lonjakan isu negatif yang terdeteksi.
                    </p>
                  )}
                </CardContent>
              </Card>

              <SentraActiveCrisisFeed items={data.active_crisis_feed} />
            </div>
          )}

          {/* TAB 3: SENTIMENT TRENDS (REAL TIME-SERIES + COMMENTS EXPLORER) */}
          {activeTab === "sentiment" && data && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Sentiment Trends & Comments Explorer
                </h2>
                <p className="text-sm text-gray-500">
                  Grafik tren historis tersimpan di SQLite, perbandingan platform, dan penelusuran komentar nyata.
                </p>
              </div>

              {/* Persisted Time-Series Chart */}
              <Card className="bg-white border border-gray-200">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        Tren Sentimen Historis ({historyRuns.length} Sesi Tersimpan)
                      </h3>
                      <p className="text-xs text-gray-500">
                        Setiap klik Refresh atau ganti engine otomatis dicatat di SQLite untuk memantau pergeseran opini.
                      </p>
                    </div>
                  </div>
                  {trendChartData.length > 0 ? (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trendChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Area
                            type="monotone"
                            dataKey="Positive"
                            stroke="#16a34a"
                            fill="#bbf7d0"
                            fillOpacity={0.5}
                          />
                          <Area
                            type="monotone"
                            dataKey="Neutral"
                            stroke="#64748b"
                            fill="#e2e8f0"
                            fillOpacity={0.4}
                          />
                          <Area
                            type="monotone"
                            dataKey="Negative"
                            stroke="#dc2626"
                            fill="#fecaca"
                            fillOpacity={0.5}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 text-center py-8">
                      Belum ada histori sesi tersimpan. Klik Refresh untuk mulai merekam tren.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Per-Platform Comparison Bars */}
              <Card className="bg-white border border-gray-200">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Perbandingan Sentimen per Platform
                  </h3>
                  {data.platform_breakdown && Object.keys(data.platform_breakdown).length > 0 ? (
                    <div className="space-y-5">
                      {Object.entries(data.platform_breakdown).map(([plat, stats]) => {
                        const posW = Math.round(stats.positive_ratio * 100)
                        const neuW = Math.round(stats.neutral_ratio * 100)
                        const negW = Math.round(stats.negative_ratio * 100)
                        return (
                          <div key={plat}>
                            <div className="flex justify-between items-center text-sm mb-1.5">
                              <span className="font-semibold text-gray-800 capitalize flex items-center gap-2">
                                <span>{getPlatformIcon(plat)}</span> {plat}
                              </span>
                              <span className="text-xs text-gray-500">
                                {stats.total_comments} komentar • Pos {posW}% | Neu {neuW}% | Neg{" "}
                                {negW}%
                              </span>
                            </div>
                            <div className="w-full h-3.5 bg-gray-100 rounded-full overflow-hidden flex">
                              {posW > 0 && (
                                <div
                                  className="bg-emerald-500 h-full"
                                  style={{ width: `${posW}%` }}
                                  title={`Positive: ${stats.positive}`}
                                />
                              )}
                              {neuW > 0 && (
                                <div
                                  className="bg-slate-400 h-full"
                                  style={{ width: `${neuW}%` }}
                                  title={`Neutral: ${stats.neutral}`}
                                />
                              )}
                              {negW > 0 && (
                                <div
                                  className="bg-red-500 h-full"
                                  style={{ width: `${negW}%` }}
                                  title={`Negative: ${stats.negative}`}
                                />
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 text-center py-4">
                      Belum ada data perbandingan platform.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* All Real Analyzed Comments Explorer */}
              <Card className="bg-white border border-gray-200">
                <CardContent className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">
                      Explorer Komentar Nyata ({filteredComments.length})
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
                        <Input
                          placeholder="Cari kata atau username..."
                          value={commentSearch}
                          onChange={(e) => setCommentSearch(e.target.value)}
                          className="pl-9 h-9 w-56 text-sm"
                        />
                      </div>
                      <select
                        value={commentSentimentFilter}
                        onChange={(e) => setCommentSentimentFilter(e.target.value)}
                        className="bg-gray-100 border border-gray-200 rounded-md px-3 py-1.5 text-sm text-gray-700"
                      >
                        <option value="all">Semua Sentimen</option>
                        <option value="positive">Positive</option>
                        <option value="neutral">Neutral</option>
                        <option value="negative">Negative</option>
                      </select>
                      <select
                        value={commentPlatformFilter}
                        onChange={(e) => setCommentPlatformFilter(e.target.value)}
                        className="bg-gray-100 border border-gray-200 rounded-md px-3 py-1.5 text-sm text-gray-700"
                      >
                        <option value="all">Semua Platform</option>
                        {data.meta.platforms.map((p) => (
                          <option key={p} value={p.toLowerCase()}>
                            {p.charAt(0).toUpperCase() + p.slice(1)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                    {filteredComments.length > 0 ? (
                      filteredComments.map((c) => (
                        <div
                          key={c.id}
                          className="p-3.5 rounded-lg border border-gray-100 hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <span>{getPlatformIcon(c.platform)}</span>
                              <span className="font-semibold text-gray-800">{c.user}</span>
                              <span>•</span>
                              <span>{c.platform}</span>
                              <span>•</span>
                              <span>{c.relative_time}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs px-2 py-0.5 rounded-full font-medium ${getSentimentBadge(
                                  c.sentiment
                                )}`}
                              >
                                {c.sentiment} ({c.confidence})
                              </span>
                              {c.source_url && c.source_url !== "#" && (
                                <a
                                  href={c.source_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-[#B10100] hover:underline inline-flex items-center gap-0.5"
                                >
                                  Sumber <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </div>
                          <p className="text-sm text-gray-700">{c.text}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500 text-center py-8">
                        Tidak ada komentar yang cocok dengan filter.
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* TAB 4: ALERT HISTORY, CRISIS RESOLUTION & SCRAPING AUDIT */}
          {activeTab === "history" && data && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Alert History & Persistence Log
                </h2>
                <p className="text-sm text-gray-500">
                  Kelola status resolusi krisis (tersimpan di SQLite), lihat log alert otomatis, dan audit scraping.
                </p>
              </div>

              <SentraCrisisHistory
                items={data.crisis_history}
                onUpdateCrisis={handleUpdateCrisis}
              />

              {/* Alert Dispatch History */}
              <Card className="bg-white border border-gray-200">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Riwayat Pengiriman Notifikasi Alert ({alertLogs.length})
                  </h3>
                  {alertLogs.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-gray-500 border-b border-gray-200">
                            <th className="pb-2 font-medium">Waktu</th>
                            <th className="pb-2 font-medium">Level</th>
                            <th className="pb-2 font-medium">Negatif</th>
                            <th className="pb-2 font-medium">Channel</th>
                            <th className="pb-2 font-medium">Status</th>
                            <th className="pb-2 font-medium">Keterangan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {alertLogs.map((log) => (
                            <tr key={log.id} className="border-b border-gray-100">
                              <td className="py-2 text-xs text-gray-500">
                                {new Date(log.created_at).toLocaleString("id-ID")}
                              </td>
                              <td className="py-2 font-medium text-gray-800">{log.alert_level}</td>
                              <td className="py-2 text-red-600 font-medium">{log.negative_pct}%</td>
                              <td className="py-2 capitalize text-gray-700">{log.channel}</td>
                              <td className="py-2">
                                <span
                                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                    log.status === "sent"
                                      ? "bg-emerald-100 text-emerald-700"
                                      : log.status === "failed"
                                      ? "bg-red-100 text-red-700"
                                      : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {log.status}
                                </span>
                              </td>
                              <td className="py-2 text-xs text-gray-600">{log.message}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 py-4 text-center">
                      Belum ada alert terkirim. Aktifkan notifikasi Webhook/Email di menu Settings.
                    </p>
                  )}
                </CardContent>
              </Card>

              {data.platform_status && data.platform_status.length > 0 && (
                <Card className="bg-white border border-gray-200">
                  <CardContent className="p-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                      Log Penarikan Data Nyata (Scraping Audit)
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-gray-500 border-b border-gray-200">
                            <th className="pb-2 font-medium">Platform</th>
                            <th className="pb-2 font-medium">Target URL / Query</th>
                            <th className="pb-2 font-medium">Status</th>
                            <th className="pb-2 font-medium">Jumlah</th>
                            <th className="pb-2 font-medium">Keterangan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.platform_status.map((ps, i) => (
                            <tr key={`${ps.platform}-${i}`} className="border-b border-gray-100">
                              <td className="py-2.5 font-medium capitalize text-gray-800">
                                {getPlatformIcon(ps.platform)} {ps.platform}
                              </td>
                              <td className="py-2.5 font-mono text-xs text-gray-600 max-w-[240px] truncate">
                                {ps.url}
                              </td>
                              <td className="py-2.5">
                                <span
                                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                    ps.status === "ok"
                                      ? "bg-emerald-100 text-emerald-700"
                                      : ps.status === "empty"
                                      ? "bg-amber-100 text-amber-700"
                                      : "bg-red-100 text-red-700"
                                  }`}
                                >
                                  {ps.status}
                                </span>
                              </td>
                              <td className="py-2.5 text-gray-700">{ps.count}</td>
                              <td className="py-2.5 text-gray-600 text-xs">{ps.message}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* TAB 5: CRISIS REPORTS */}
          {activeTab === "reports" && data && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Crisis Reports & PR Consultant</h2>
                <p className="text-sm text-gray-500">
                  Ringkasan eksekutif AI, draf tanggapan resmi, strategi PR mendalam, serta ekspor laporan.
                </p>
              </div>
              <SentraAiSummary
                aiSummary={data.ai_summary}
                onGetPrRecommendation={handleGetPrRecommendation}
              />
              <SentraCrisisHistory
                items={data.crisis_history}
                onUpdateCrisis={handleUpdateCrisis}
              />
            </div>
          )}

          {/* TAB 6: SETTINGS (ENGINE + ALERTING + BRAND & PLATFORMS) */}
          {activeTab === "settings" && editBrand && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Engine, Alerting & Brand Settings
                </h2>
                <p className="text-sm text-gray-500">
                  Pilih model klasifikasi AI, atur notifikasi krisis otomatis, atau ubah profil & platform brand.
                </p>
              </div>

              {/* Card 1: AI Engine Selector */}
              <Card className="bg-white border border-gray-200">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Cpu className="h-5 w-5 text-[#B10100]" />
                    <h3 className="text-lg font-semibold text-gray-900">
                      Pilihan Engine Klasifikasi Sentimen
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {ENGINE_OPTIONS.map((opt) => {
                      const active = selectedEngine === opt.id
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleEngineChange(opt.id)}
                          className={`text-left p-3.5 rounded-xl border transition-all ${
                            active
                              ? "border-[#B10100] bg-[#B10100]/5 ring-1 ring-[#B10100]"
                              : "border-gray-200 hover:border-gray-300 bg-white"
                          }`}
                        >
                          <p className="font-semibold text-sm text-gray-900">{opt.label}</p>
                          <p className="text-xs text-gray-500 mt-1">{opt.desc}</p>
                        </button>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Card 2: Automated Alerting Configuration */}
              <Card className="bg-white border border-gray-200">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="h-5 w-5 text-[#B10100]" />
                      <h3 className="text-lg font-semibold text-gray-900">
                        Notifikasi Krisis Otomatis (Webhook / WhatsApp / Email)
                      </h3>
                    </div>
                    <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={alertConfig.enabled}
                        onChange={(e) =>
                          setAlertConfig({ ...alertConfig, enabled: e.target.checked })
                        }
                        className="h-4 w-4 accent-[#B10100]"
                      />
                      <span className="font-medium text-gray-700">Aktifkan Alert</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="alertThreshold">Ambang Sentimen Negatif (%)</Label>
                      <Input
                        id="alertThreshold"
                        type="number"
                        min={1}
                        max={100}
                        value={alertConfig.negative_threshold_pct}
                        onChange={(e) =>
                          setAlertConfig({
                            ...alertConfig,
                            negative_threshold_pct: Number(e.target.value),
                          })
                        }
                        className="mt-1"
                      />
                      <p className="text-xs text-gray-400 mt-1">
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
                        onChange={(e) =>
                          setAlertConfig({ ...alertConfig, email_to: e.target.value })
                        }
                        className="mt-1"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="alertWebhook">
                      Webhook URL (Slack / Discord / n8n / WhatsApp Gateway)
                    </Label>
                    <Input
                      id="alertWebhook"
                      placeholder="https://discord.com/api/webhooks/... atau endpoint WhatsApp gateway"
                      value={alertConfig.webhook_url}
                      onChange={(e) =>
                        setAlertConfig({ ...alertConfig, webhook_url: e.target.value })
                      }
                      className="mt-1 font-mono text-xs"
                    />
                  </div>

                  {alertStatusMsg && (
                    <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                      {alertStatusMsg}
                    </p>
                  )}

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={testingAlert}
                      onClick={handleTestAlert}
                    >
                      <Send className="h-4 w-4 mr-1.5" />
                      {testingAlert ? "Mengirim..." : "Test Alert"}
                    </Button>
                    <Button
                      type="button"
                      disabled={savingAlert}
                      onClick={handleSaveAlertConfig}
                      className="bg-[#B10100] hover:bg-[#8e0100] text-white"
                    >
                      <Save className="h-4 w-4 mr-1.5" />
                      {savingAlert ? "Menyimpan..." : "Simpan Alert Config"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Card 2B: Instagram Authenticated Session & Rate Limiter */}
              <Card className="bg-white border border-gray-200">
                <CardContent className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        Instagram Session ID, CSRF Token & Rate Limiter
                      </h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Ambil <code className="font-mono bg-gray-100 px-1 rounded">sessionid</code> &amp;{" "}
                        <code className="font-mono bg-gray-100 px-1 rounded">csrftoken</code> dari Browser DevTools →{" "}
                        <strong>Application → Cookies → https://www.instagram.com</strong>.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          igStatus.session_configured
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        sessionid: {igStatus.session_configured ? igStatus.session_preview : "Belum diisi"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          igStatus.csrf_configured
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        csrftoken: {igStatus.csrf_configured ? igStatus.csrf_preview : "Auto-fetch"}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="igSessionId">Instagram sessionid</Label>
                      <Input
                        id="igSessionId"
                        type="password"
                        placeholder="Tempel nilai cookie sessionid (kosongkan jika tidak ubah)"
                        value={igSessionInput}
                        onChange={(e) => setIgSessionInput(e.target.value)}
                        className="mt-1 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <Label htmlFor="igCsrfToken">Instagram csrftoken</Label>
                      <Input
                        id="igCsrfToken"
                        type="password"
                        placeholder="Tempel nilai cookie csrftoken (opsional, auto-ambil jika kosong)"
                        value={igCsrfInput}
                        onChange={(e) => setIgCsrfInput(e.target.value)}
                        className="mt-1 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div>
                      <Label htmlFor="igMaxComments">Max Komen / Scrape (Anti-Bot)</Label>
                      <Input
                        id="igMaxComments"
                        type="number"
                        min={1}
                        max={20}
                        value={igStatus.max_comments ?? 12}
                        onChange={(e) =>
                          setIgStatus({
                            ...igStatus,
                            max_comments: Math.min(Math.max(Number(e.target.value) || 12, 1), 20),
                          })
                        }
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="igMinDelay">Min Delay / Request (detik)</Label>
                      <Input
                        id="igMinDelay"
                        type="number"
                        step="0.5"
                        min={1}
                        max={30}
                        value={igStatus.min_delay_sec}
                        onChange={(e) =>
                          setIgStatus({ ...igStatus, min_delay_sec: Number(e.target.value) })
                        }
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="igMaxDelay">Max Delay / Request (detik)</Label>
                      <Input
                        id="igMaxDelay"
                        type="number"
                        step="0.5"
                        min={1.5}
                        max={60}
                        value={igStatus.max_delay_sec}
                        onChange={(e) =>
                          setIgStatus({ ...igStatus, max_delay_sec: Number(e.target.value) })
                        }
                        className="mt-1"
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
                        onChange={(e) =>
                          setIgStatus({ ...igStatus, max_req_per_min: Number(e.target.value) })
                        }
                        className="mt-1"
                      />
                    </div>
                  </div>

                  {igSaveMsg && (
                    <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                      {igSaveMsg}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <Button
                      type="button"
                      disabled={savingIg}
                      onClick={handleSaveInstagramConfig}
                      className="bg-[#B10100] hover:bg-[#8e0100] text-white"
                    >
                      <Save className="h-4 w-4 mr-1.5" />
                      {savingIg ? "Menyimpan..." : "Simpan Konfigurasi Instagram"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Card 3: Brand & Platforms */}
              <Card className="bg-white border border-gray-200">
                <CardContent className="p-6 space-y-5">
                  <h3 className="text-lg font-semibold text-gray-900">Profil Brand & Platform</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="editBrandName">Nama Brand *</Label>
                      <Input
                        id="editBrandName"
                        value={editBrand.name}
                        onChange={(e) => setEditBrand({ ...editBrand, name: e.target.value })}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="editIndustry">Industri</Label>
                      <select
                        id="editIndustry"
                        value={editBrand.industry}
                        onChange={(e) => setEditBrand({ ...editBrand, industry: e.target.value })}
                        className="mt-1 w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#B10100]"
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
                      onChange={(e) =>
                        setEditBrand({ ...editBrand, positioning: e.target.value })
                      }
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <Label>Brand Values</Label>
                    <div className="flex gap-2 mt-1">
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
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          if (
                            newValueInput.trim() &&
                            !editBrand.values.includes(newValueInput.trim())
                          ) {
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
                      <div className="flex flex-wrap gap-2 mt-2">
                        {editBrand.values.map((val) => (
                          <span
                            key={val}
                            className="bg-[#B10100]/10 text-[#B10100] px-3 py-1 rounded-full text-xs flex items-center gap-1"
                          >
                            {val}
                            <button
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

                  <div className="pt-4 border-t border-gray-200">
                    <Label className="mb-2 block">
                      Platform Terhubung ({editBrand.platforms.length})
                    </Label>
                    <div className="space-y-2 mb-4">
                      {editBrand.platforms.map((p, idx) => (
                        <div
                          key={`${p.platform}-${idx}`}
                          className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-800 capitalize">
                              {getPlatformIcon(p.platform)} {p.platform}
                            </p>
                            <p className="text-xs text-gray-500 font-mono truncate">{p.url}</p>
                          </div>
                          <button
                            onClick={() =>
                              setEditBrand({
                                ...editBrand,
                                platforms: editBrand.platforms.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-gray-400 hover:text-red-600 p-1"
                            title="Hapus platform"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={newPlatformId}
                        onChange={(e) => setNewPlatformId(e.target.value)}
                        className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
                      >
                        {SUPPORTED_PLATFORMS.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.name}
                          </option>
                        ))}
                      </select>
                      <Input
                        placeholder={
                          SUPPORTED_PLATFORMS.find((s) => s.id === newPlatformId)?.placeholder ||
                          "URL platform..."
                        }
                        value={newPlatformUrl}
                        onChange={(e) => setNewPlatformUrl(e.target.value)}
                        className="flex-1"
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
                        <Plus className="h-4 w-4 mr-1" /> Tambah
                      </Button>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                    <Button variant="outline" onClick={() => setActiveTab("dashboard")}>
                      Batal
                    </Button>
                    <Button
                      className="bg-[#B10100] hover:bg-[#8e0100] text-white"
                      onClick={handleSaveSettings}
                    >
                      <Save className="h-4 w-4 mr-2" /> Simpan & Analisis Ulang
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      </div>

      {/* PR Recommendation Modal */}
      {showPrModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-3xl max-h-[80vh] overflow-hidden bg-white">
            <CardContent className="p-0">
              <div className="flex items-center justify-between p-4 border-b border-gray-200">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📋</span>
                  <h3 className="text-lg font-semibold text-gray-900">
                    PR Consultant Recommendation
                  </h3>
                  {prSource && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#B10100]/10 text-[#B10100] font-medium">
                      {prSource}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setShowPrModal(false)}
                  className="p-2 hover:bg-gray-100 rounded-full text-gray-500"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 overflow-y-auto max-h-[60vh]">
                {loadingPr ? (
                  <div className="text-center py-12">
                    <Loader2 className="h-8 w-8 text-[#B10100] animate-spin mx-auto mb-4" />
                    <p className="text-gray-600">Generating PR recommendation...</p>
                  </div>
                ) : (
                  <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700 leading-relaxed">
                    {prRecommendation}
                  </pre>
                )}
              </div>

              <div className="flex justify-end gap-3 p-4 border-t border-gray-200 bg-gray-50">
                {!loadingPr && prRecommendation && (
                  <Button
                    variant="outline"
                    onClick={handleCopyPrRecommendation}
                    className="border-[#B10100] text-[#B10100] hover:bg-[#B10100]/5"
                  >
                    {prCopied ? "Copied!" : "Copy Strategy"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => setShowPrModal(false)}
                  className="text-gray-700"
                >
                  Close
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
