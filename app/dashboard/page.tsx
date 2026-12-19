"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  TrendingUp,
  MessageCircle,
  History,
  FileText,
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
  ShieldAlert,
  AlertTriangle,
  BellRing,
  Database,
  Instagram,
  Building2,
  Copy,
  Check,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Gauge,
  Activity,
  MessagesSquare,
  BarChart3,
  Menu,
  CheckSquare,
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { SentraLogo } from "@/components/brand/logo"
import { PlatformIcon, getPlatformMeta } from "@/components/brand/platform-icon"
import {
  PageHeader,
  Panel,
  StatCard,
  EmptyState,
  Notice,
  Pill,
  DataTable,
  sentimentPill,
  severityPill,
  statusPill,
} from "@/components/dashboard/primitives"
import { cn } from "@/lib/utils"

import {
  SentraSentimentDistribution,
  SentraAiSummary,
  SentraCrisisHistory,
  SentraActiveCrisisFeed,
  SentraAskAiWorkspace,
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

const ENGINE_OPTIONS: { id: SentraEngine; label: string; short: string; desc: string }[] = [
  { id: "hybrid", label: "Hybrid (SVM + LLM)", short: "Hybrid", desc: "Cepat + verifikasi LLM pada komentar ambigu" },
  { id: "indobert", label: "IndoBERT (Transformer)", short: "IndoBERT", desc: "Deep Learning Bahasa Indonesia (fine-tuned)" },
  { id: "svm", label: "Local SVM (TF-IDF)", short: "SVM", desc: "Ultra cepat lokal tanpa panggilan LLM klasifikasi" },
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

const SIDEBAR_ITEMS = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard, desc: "Ringkasan sentimen dan krisis aktif brand Anda." },
  { id: "spike", label: "Spike Monitor", icon: TrendingUp, desc: "Pemantauan lonjakan sentimen negatif antar sesi dan eskalasi klaster isu." },
  { id: "sentiment", label: "Sentiment Trends", icon: MessageCircle, desc: "Tren historis, perbandingan platform, dan penelusuran komentar nyata." },
  { id: "action-plans", label: "Action Plans & Ask AI", icon: Sparkles, desc: "Asisten AI Ask SENTRA dan pelacak checklist perbaikan reputasi brand." },
  { id: "history", label: "Alert History", icon: History, desc: "Status resolusi krisis, log alert otomatis, dan audit penarikan data." },
  { id: "reports", label: "Crisis Reports", icon: FileText, desc: "Ringkasan eksekutif AI, draf tanggapan resmi, dan strategi PR." },
  { id: "settings", label: "Settings", icon: Settings, desc: "Engine klasifikasi, notifikasi krisis otomatis, dan profil brand." },
]

export default function Dashboard() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState("dashboard")
  const [brandData, setBrandData] = useState<BrandData | null>(null)
  const [selectedEngine, setSelectedEngine] = useState<SentraEngine>("hybrid")
  const [commentLimit, setCommentLimit] = useState<number>(50)
  const [autoRefreshMin, setAutoRefreshMin] = useState<number>(0)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)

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
  const [askPrompt, setAskPrompt] = useState<string | null>(null)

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
    max_comments: 100,
  })
  const [igSessionInput, setIgSessionInput] = useState("")
  const [igCsrfInput, setIgCsrfInput] = useState("")
  const [savingIg, setSavingIg] = useState(false)
  const [igSaveMsg, setIgSaveMsg] = useState<string | null>(null)

  // Close user menu on outside click
  useEffect(() => {
    if (!userMenuOpen) return
    const onClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) setUserMenuOpen(false)
    }
    document.addEventListener("mousedown", onClick)
    return () => document.removeEventListener("mousedown", onClick)
  }, [userMenuOpen])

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
          max_comments: Math.min(Math.max(Number(igStatus.max_comments) || 100, 1), 200),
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
      const safeLimit = Math.min(Math.max(limitOverride ?? commentLimit ?? 50, 1), 200)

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
    const storedLimit = Math.min(Math.max(Number(localStorage.getItem("sentra_limit")) || 50, 1), 200)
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

  const generateFallbackPr = () => `## 1. Ringkasan Isu Utama

**Cluster Isu yang Teridentifikasi:**
- **Pengiriman:** Keluhan keterlambatan dan tracking
- **Customer Service:** Response time yang lambat
- **Kualitas Produk:** Beberapa laporan tidak sesuai ekspektasi`

  const handleLogout = () => {
    localStorage.removeItem("sentra_brand")
    router.push("/")
  }

  const goToTab = (id: string) => {
    setActiveTab(id)
    setMobileNavOpen(false)
    setUserMenuOpen(false)
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" })
  }

  /* ---------------------------------------------------------------- */
  /* Initial loading screen                                           */
  /* ---------------------------------------------------------------- */
  if (loading && !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6">
        <div className="relative">
          <span className="absolute inset-0 animate-ping rounded-2xl bg-brand-600/20" />
          <SentraLogo withTag={false} className="relative [&>span:first-child]:h-12 [&>span:first-child]:w-12 [&>span:first-child]:rounded-2xl [&>span:last-child]:hidden" />
        </div>
        <h2 className="mt-8 text-lg font-semibold text-slate-900">Menganalisis sentimen nyata</h2>
        <p className="mt-1 max-w-sm text-center text-sm text-slate-500">
          Engine <span className="font-semibold text-slate-700">{selectedEngine.toUpperCase()}</span> sedang memproses
          komentar dari {brandData?.platforms.length || 0} platform. Ini bisa memakan waktu hingga 1 menit.
        </p>
        <div className="mt-6 h-1 w-56 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full w-1/3 animate-[shimmer_1.4s_ease-in-out_infinite] rounded-full bg-brand-600 [transform:translateX(-100%)]" />
        </div>
      </div>
    )
  }

  const analyzedComments = data?.analyzed_comments || []
  const filteredComments = analyzedComments.filter((c) => {
    const matchSentiment =
      commentSentimentFilter === "all" || c.sentiment.toLowerCase() === commentSentimentFilter.toLowerCase()
    const matchPlatform =
      commentPlatformFilter === "all" || c.platform.toLowerCase() === commentPlatformFilter.toLowerCase()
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
  const negativeDelta = latestRun && prevRun ? latestRun.negative_pct - prevRun.negative_pct : null

  const activeItem = SIDEBAR_ITEMS.find((i) => i.id === activeTab) ?? SIDEBAR_ITEMS[0]
  const engineLabel = ENGINE_OPTIONS.find((e) => e.id === (data?.meta?.engine || selectedEngine))?.short
  const lastUpdated = data?.meta?.last_updated
    ? new Date(data.meta.last_updated).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null

  /* ---------------------------------------------------------------- */
  /* Sidebar content (shared desktop / mobile drawer)                 */
  /* ---------------------------------------------------------------- */
  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-slate-100 px-5">
        <SentraLogo />
      </div>

      {brandData && (
        <div className="mx-3 mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-sm font-bold text-brand-600 shadow-sm ring-1 ring-slate-200">
            {brandData.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{brandData.name}</p>
            <p className="truncate text-xs text-slate-500">{brandData.industry || "Brand"}</p>
          </div>
        </div>
      )}

      <nav className="mt-5 flex-1 space-y-0.5 overflow-y-auto px-3">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Menu</p>
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon
          const active = activeTab === item.id
          return (
            <button
              key={item.id}
              onClick={() => goToTab(item.id)}
              className={cn(
                "group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              {active && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-brand-600" />}
              <Icon className={cn("h-4 w-4", active ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600")} />
              {item.label}
              {item.id === "spike" && data && data.summary.negative > 0 && (
                <span className="ml-auto rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 tabular">
                  {data.summary.negative}
                </span>
              )}
            </button>
          )
        })}

        {brandData && brandData.platforms.length > 0 && (
          <div className="pt-6">
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Platform terhubung
            </p>
            <div className="space-y-0.5">
              {brandData.platforms.map((p, idx) => (
                <div key={`${p.platform}-${idx}`} className="flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm text-slate-600">
                  <PlatformIcon platform={p.platform} className="text-slate-400" />
                  <span className="flex-1 truncate">{getPlatformMeta(p.platform).label}</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </div>
              ))}
            </div>
          </div>
        )}
      </nav>

      <div className="m-3 rounded-xl border border-slate-200 p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Engine aktif</span>
          <Cpu className="h-3.5 w-3.5 text-slate-400" />
        </div>
        <p className="mt-1.5 text-sm font-semibold text-slate-900">{engineLabel}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          <span className="font-semibold text-slate-700 tabular">{historyRuns.length}</span> sesi tersimpan
        </p>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-200 bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => setMobileNavOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-in slide-in-from-left bg-white shadow-2xl duration-200">
            <button
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden min-w-0 items-center gap-2 text-sm sm:flex">
              <span className="truncate text-slate-500">{brandData?.name}</span>
              <span className="text-slate-300">/</span>
              <span className="truncate font-medium text-slate-900">{activeItem.label}</span>
            </div>

            <div className="ml-auto flex items-center gap-2">
              {/* Engine */}
              <div className="relative hidden lg:block">
                <Cpu className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-brand-600" />
                <select
                  aria-label="Sentiment Engine"
                  value={selectedEngine}
                  disabled={refreshing}
                  onChange={(e) => handleEngineChange(e.target.value as SentraEngine)}
                  className="select-base pl-8 text-xs"
                >
                  {ENGINE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Comment limit */}
              <div className="relative hidden xl:block">
                <ShieldAlert className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-600" />
                <select
                  aria-label="Comment Limit"
                  title="Batas komentar per platform (anti-bot)"
                  value={commentLimit}
                  disabled={refreshing}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    setCommentLimit(v)
                    localStorage.setItem("sentra_limit", String(v))
                  }}
                  className="select-base pl-8 text-xs"
                >
                  <option value={20}>20 komen</option>
                  <option value={50}>50 komen (Default)</option>
                  <option value={75}>75 komen</option>
                  <option value={100}>100 komen</option>
                  <option value={150}>150 komen</option>
                  <option value={200}>200 komen (Maks)</option>
                </select>
              </div>

              {/* Sync interval */}
              <div className="relative hidden md:block">
                <span
                  className={cn(
                    "pointer-events-none absolute left-3 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full",
                    autoRefreshMin > 0 ? "animate-pulse bg-emerald-500" : "bg-slate-300"
                  )}
                />
                <select
                  aria-label="Real-Time Polling Interval"
                  value={autoRefreshMin}
                  disabled={refreshing}
                  onChange={(e) => setAutoRefreshMin(Number(e.target.value))}
                  className="select-base pl-7 text-xs"
                >
                  <option value={0}>Sync manual</option>
                  <option value={5}>Live · 5 mnt</option>
                  <option value={10}>Live · 10 mnt</option>
                  <option value={15}>Live · 15 mnt</option>
                </select>
              </div>

              <Button
                size="sm"
                onClick={handleRefresh}
                disabled={refreshing}
                className="h-9 rounded-lg bg-slate-900 px-3 text-xs text-white hover:bg-slate-800"
              >
                <RefreshCw className={cn(refreshing && "animate-spin")} />
                <span className="hidden sm:inline">{refreshing ? "Menganalisis..." : "Refresh"}</span>
              </Button>

              <button
                onClick={() => goToTab("spike")}
                title="Lihat Spike Monitor"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100"
              >
                <Bell className="h-[18px] w-[18px]" />
                {data && data.summary.negative > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-600 ring-2 ring-white" />
                )}
              </button>

              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-slate-100"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-semibold text-white">
                    {(brandData?.name || "A").charAt(0).toUpperCase()}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>
                {userMenuOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-56 animate-in fade-in-0 zoom-in-95 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-2.5">
                      <p className="truncate text-sm font-semibold text-slate-900">{brandData?.name || "Admin"}</p>
                      <p className="truncate text-xs text-slate-500">{brandData?.industry}</p>
                    </div>
                    <button
                      onClick={() => goToTab("settings")}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Settings className="h-4 w-4 text-slate-400" />
                      Brand & alert settings
                    </button>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          {refreshing && (
            <div className="h-0.5 w-full overflow-hidden bg-brand-100">
              <div className="h-full w-1/3 animate-[shimmer_1.2s_ease-in-out_infinite] bg-brand-600 [transform:translateX(-100%)]" />
            </div>
          )}
        </header>

        {/* Main content */}
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8">
          {settingsSavedMsg && (
            <Notice tone="success" className="mb-5 flex items-center gap-2">
              <Check className="h-4 w-4" /> {settingsSavedMsg}
            </Notice>
          )}

          {error && (
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div className="flex-1">
                <p className="text-sm font-semibold text-red-800">Gagal memuat data</p>
                <p className="text-sm text-red-700">{error}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg border-red-200 bg-white text-red-700 hover:bg-red-100"
                onClick={handleRefresh}
              >
                <RefreshCw /> Coba lagi
              </Button>
            </div>
          )}

          {/* ===================== TAB 1: OVERVIEW ===================== */}
          {activeTab === "dashboard" && data && (
            <div className="space-y-6">
              <PageHeader
                title={`Selamat datang, ${brandData?.name ?? "Brand"}`}
                description={activeItem.desc}
                actions={
                  lastUpdated && (
                    <span className="text-xs text-slate-500">
                      Terakhir diperbarui <span className="font-medium text-slate-700">{lastUpdated}</span>
                    </span>
                  )
                }
              />

              {data.platform_status && data.platform_status.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-xs font-medium text-slate-500">Sumber data:</span>
                  {data.platform_status.map((ps, idx) => (
                    <span
                      key={`${ps.platform}-${idx}`}
                      title={ps.message}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full py-1 pl-2 pr-2.5 text-xs font-medium ring-1 ring-inset",
                        statusPill(ps.status)
                      )}
                    >
                      <PlatformIcon platform={ps.platform} size="xs" />
                      <span className="capitalize">{getPlatformMeta(ps.platform).label}</span>
                      <span className="opacity-60">·</span>
                      <span className="tabular">{ps.count}</span>
                      {ps.status !== "ok" && <span className="opacity-70">({ps.status})</span>}
                    </span>
                  ))}
                  <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
                    <Cpu className="h-3 w-3" />
                    {(data.meta.engine || selectedEngine).toUpperCase()}
                  </span>
                </div>
              )}

              <SentraSentimentDistribution
                summary={data.summary}
                meta={data.meta}
                distribution={data.distribution_by_sentiment}
                crisisFeed={data.active_crisis_feed}
                platformBreakdown={data.platform_breakdown}
                healthScore={data.health_score}
              />

              <SentraAiSummary aiSummary={data.ai_summary} onGetPrRecommendation={handleGetPrRecommendation} />

              <SentraCrisisHistory items={data.crisis_history} onUpdateCrisis={handleUpdateCrisis} />
            </div>
          )}

          {/* ===================== TAB 2: SPIKE MONITOR ===================== */}
          {activeTab === "spike" && data && (
            <div className="space-y-6">
              <PageHeader title="Spike Monitor" description={activeItem.desc} />

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <StatCard
                  label="Status kewaspadaan"
                  icon={Gauge}
                  tone={data.meta.alert_level === "Low" ? "emerald" : data.meta.alert_level === "Medium" ? "amber" : "red"}
                  value={
                    <span
                      className={cn(
                        data.meta.alert_level === "Low"
                          ? "text-emerald-600"
                          : data.meta.alert_level === "Medium"
                          ? "text-amber-600"
                          : "text-red-600"
                      )}
                    >
                      {data.meta.alert_level}
                    </span>
                  }
                  hint={
                    <span className="flex flex-wrap items-center gap-2">
                      Negatif {Math.round(data.summary.negative_ratio * 100)}%
                      {negativeDelta !== null && (
                        <span
                          className={cn(
                            "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                            negativeDelta > 0
                              ? "bg-red-50 text-red-700"
                              : negativeDelta < 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          )}
                        >
                          {negativeDelta > 0 ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : negativeDelta < 0 ? (
                            <ArrowDownRight className="h-3 w-3" />
                          ) : null}
                          {negativeDelta > 0 ? `+${negativeDelta}` : negativeDelta}% vs sesi lalu
                        </span>
                      )}
                    </span>
                  }
                />
                <StatCard
                  label="Total komplain aktif"
                  icon={MessagesSquare}
                  tone="brand"
                  value={data.summary.negative}
                  hint={`Dari ${data.summary.total_comments} komentar nyata yang dianalisis`}
                />
                <StatCard
                  label="Alerting otomatis"
                  icon={BellRing}
                  tone={alertConfig.enabled ? "emerald" : "slate"}
                  value={alertConfig.enabled ? "Aktif" : "Nonaktif"}
                  hint={
                    <span>
                      Ambang ≥ {alertConfig.negative_threshold_pct}% negatif ·{" "}
                      <button onClick={() => goToTab("settings")} className="font-medium text-brand-600 hover:underline">
                        Atur
                      </button>
                    </span>
                  }
                />
              </div>

              <Panel
                title="Konsentrasi isu negatif per kategori"
                description="Proporsi mention negatif untuk setiap klaster isu yang terdeteksi."
                icon={BarChart3}
              >
                {data.crisis_history.length > 0 ? (
                  <div className="space-y-5">
                    {data.crisis_history.map((item) => {
                      const pct = Math.round((item.mentions / Math.max(data.summary.negative, 1)) * 100)
                      return (
                        <div key={item.id}>
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                            <span className="font-medium text-slate-800">{item.issue}</span>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <span className="tabular">
                                {item.mentions} mentions · {pct}%
                              </span>
                              <Pill className={severityPill(item.severity)}>{item.severity}</Pill>
                              <Pill className={statusPill(item.status)}>{item.status}</Pill>
                            </div>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={cn(
                                "h-2 rounded-full transition-all",
                                item.severity === "High"
                                  ? "bg-gradient-to-r from-red-500 to-red-600"
                                  : item.severity === "Medium"
                                  ? "bg-gradient-to-r from-amber-400 to-amber-500"
                                  : "bg-slate-400"
                              )}
                              style={{ width: `${Math.max(Math.min(pct, 100), 6)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <EmptyState
                    icon={Activity}
                    title="Belum ada lonjakan isu negatif"
                    description="SENTRA akan menampilkan klaster isu di sini saat terdeteksi."
                  />
                )}
              </Panel>

              <SentraActiveCrisisFeed items={data.active_crisis_feed} />
            </div>
          )}

          {/* ===================== TAB 3: SENTIMENT TRENDS ===================== */}
          {activeTab === "sentiment" && data && (
            <div className="space-y-6">
              <PageHeader title="Sentiment Trends" description={activeItem.desc} />

              <Panel
                title={`Tren sentimen historis`}
                description={`${historyRuns.length} sesi tersimpan di SQLite · setiap Refresh atau ganti engine otomatis dicatat.`}
                icon={Activity}
              >
                {trendChartData.length > 0 ? (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="gPos" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="gNeu" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.2} />
                            <stop offset="100%" stopColor="#94a3b8" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="gNeg" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#dc2626" stopOpacity={0.25} />
                            <stop offset="100%" stopColor="#dc2626" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          unit="%"
                          domain={[0, 100]}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            border: "1px solid #e2e8f0",
                            boxShadow: "0 10px 30px -10px rgba(15,23,42,0.2)",
                            fontSize: 12,
                          }}
                        />
                        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                        <Area type="monotone" dataKey="Positive" stroke="#10b981" strokeWidth={2} fill="url(#gPos)" />
                        <Area type="monotone" dataKey="Neutral" stroke="#94a3b8" strokeWidth={2} fill="url(#gNeu)" />
                        <Area type="monotone" dataKey="Negative" stroke="#dc2626" strokeWidth={2} fill="url(#gNeg)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <EmptyState
                    icon={Activity}
                    title="Belum ada histori sesi"
                    description="Klik Refresh untuk mulai merekam tren sentimen dari waktu ke waktu."
                  />
                )}
              </Panel>

              <Panel title="Perbandingan sentimen per platform" icon={BarChart3}>
                {data.platform_breakdown && Object.keys(data.platform_breakdown).length > 0 ? (
                  <div className="space-y-5">
                    {Object.entries(data.platform_breakdown).map(([plat, stats]) => {
                      const posW = Math.round(stats.positive_ratio * 100)
                      const neuW = Math.round(stats.neutral_ratio * 100)
                      const negW = Math.round(stats.negative_ratio * 100)
                      return (
                        <div key={plat}>
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                            <span className="flex items-center gap-2 font-medium text-slate-800">
                              <PlatformIcon platform={plat} badge size="xs" />
                              {getPlatformMeta(plat).label}
                              <span className="text-xs font-normal text-slate-400 tabular">
                                {stats.total_comments} komentar
                              </span>
                            </span>
                            <span className="flex items-center gap-3 text-xs text-slate-500 tabular">
                              <span className="flex items-center gap-1">
                                <span className="h-2 w-2 rounded-full bg-emerald-500" /> {posW}%
                              </span>
                              <span className="flex items-center gap-1">
                                <span className="h-2 w-2 rounded-full bg-slate-400" /> {neuW}%
                              </span>
                              <span className="flex items-center gap-1">
                                <span className="h-2 w-2 rounded-full bg-red-500" /> {negW}%
                              </span>
                            </span>
                          </div>
                          <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100">
                            {posW > 0 && (
                              <div className="h-full bg-emerald-500" style={{ width: `${posW}%` }} title={`Positive: ${stats.positive}`} />
                            )}
                            {neuW > 0 && (
                              <div className="h-full bg-slate-400" style={{ width: `${neuW}%` }} title={`Neutral: ${stats.neutral}`} />
                            )}
                            {negW > 0 && (
                              <div className="h-full bg-red-500" style={{ width: `${negW}%` }} title={`Negative: ${stats.negative}`} />
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <EmptyState icon={BarChart3} title="Belum ada data perbandingan platform" />
                )}
              </Panel>

              <Panel
                title={
                  <span className="flex items-center gap-2">
                    Explorer komentar
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 tabular">
                      {filteredComments.length}
                    </span>
                  </span>
                }
                icon={MessagesSquare}
                actions={
                  <>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <Input
                        placeholder="Cari kata atau username..."
                        value={commentSearch}
                        onChange={(e) => setCommentSearch(e.target.value)}
                        className="h-9 w-full rounded-lg pl-8 text-sm sm:w-56"
                      />
                    </div>
                    <select
                      value={commentSentimentFilter}
                      onChange={(e) => setCommentSentimentFilter(e.target.value)}
                      className="select-base"
                    >
                      <option value="all">Semua sentimen</option>
                      <option value="positive">Positive</option>
                      <option value="neutral">Neutral</option>
                      <option value="negative">Negative</option>
                    </select>
                    <select
                      value={commentPlatformFilter}
                      onChange={(e) => setCommentPlatformFilter(e.target.value)}
                      className="select-base"
                    >
                      <option value="all">Semua platform</option>
                      {Array.from(new Set(data.meta.platforms.map((p) => p.toLowerCase()))).map((p) => (
                        <option key={p} value={p}>
                          {getPlatformMeta(p).label}
                        </option>
                      ))}
                    </select>
                  </>
                }
                bodyClassName="p-0"
              >
                <div className="scrollbar-thin max-h-[520px] divide-y divide-slate-100 overflow-y-auto">
                  {filteredComments.length > 0 ? (
                    filteredComments.map((c) => (
                      <div key={c.id} className="flex gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:px-6">
                        <PlatformIcon platform={c.platform} badge size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
                              <span className="truncate font-semibold text-slate-800">{c.user}</span>
                              <span className="text-slate-300">·</span>
                              <span>{c.relative_time}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Pill className={sentimentPill(c.sentiment)} dot>
                                {c.sentiment}
                                <span className="font-normal opacity-70">{c.confidence}</span>
                              </Pill>
                              {c.source_url && c.source_url !== "#" && (
                                <a
                                  href={c.source_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-500 hover:text-brand-600"
                                  title="Buka sumber"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              )}
                            </div>
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{c.text}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <EmptyState icon={Search} title="Tidak ada komentar yang cocok" description="Coba ubah kata kunci atau filter." />
                  )}
                </div>
              </Panel>
            </div>
          )}

          {/* ===================== TAB 4: ALERT HISTORY ===================== */}
          {activeTab === "history" && data && (
            <div className="space-y-6">
              <PageHeader title="Alert History" description={activeItem.desc} />

              <SentraCrisisHistory items={data.crisis_history} onUpdateCrisis={handleUpdateCrisis} />

              <Panel
                title="Riwayat pengiriman notifikasi"
                description={`${alertLogs.length} notifikasi tercatat`}
                icon={BellRing}
                bodyClassName="p-0"
              >
                {alertLogs.length > 0 ? (
                  <DataTable head={["Waktu", "Level", "Negatif", "Channel", "Status", "Keterangan"]}>
                    {alertLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap text-xs text-slate-500 tabular">
                          {new Date(log.created_at).toLocaleString("id-ID")}
                        </td>
                        <td className="font-medium text-slate-800">{log.alert_level}</td>
                        <td className="font-semibold text-red-600 tabular">{log.negative_pct}%</td>
                        <td className="capitalize text-slate-600">{log.channel}</td>
                        <td>
                          <Pill className={statusPill(log.status)} dot>
                            {log.status}
                          </Pill>
                        </td>
                        <td className="text-xs text-slate-500">{log.message}</td>
                      </tr>
                    ))}
                  </DataTable>
                ) : (
                  <EmptyState
                    icon={BellRing}
                    title="Belum ada alert terkirim"
                    description="Aktifkan notifikasi Webhook / Email di menu Settings."
                  />
                )}
              </Panel>

              {data.platform_status && data.platform_status.length > 0 && (
                <Panel
                  title="Log penarikan data (scraping audit)"
                  description="Transparansi sumber data nyata per platform."
                  icon={Database}
                  bodyClassName="p-0"
                >
                  <DataTable head={["Platform", "Target URL / Query", "Status", "Jumlah", "Keterangan"]}>
                    {data.platform_status.map((ps, i) => (
                      <tr key={`${ps.platform}-${i}`} className="hover:bg-slate-50/70">
                        <td>
                          <span className="flex items-center gap-2 font-medium text-slate-800">
                            <PlatformIcon platform={ps.platform} badge size="xs" />
                            {getPlatformMeta(ps.platform).label}
                          </span>
                        </td>
                        <td className="max-w-[260px] truncate font-mono text-xs text-slate-500" title={ps.url}>
                          {ps.url}
                        </td>
                        <td>
                          <Pill className={statusPill(ps.status)} dot>
                            {ps.status}
                          </Pill>
                        </td>
                        <td className="font-medium text-slate-700 tabular">{ps.count}</td>
                        <td className="text-xs text-slate-500">{ps.message}</td>
                      </tr>
                    ))}
                  </DataTable>
                </Panel>
              )}
            </div>
          )}

          {/* ===================== TAB 5: CRISIS REPORTS ===================== */}
          {activeTab === "reports" && data && (
            <div className="space-y-6">
              <PageHeader
                title="Crisis Reports"
                description={activeItem.desc}
                actions={
                  <Button
                    onClick={handleGetPrRecommendation}
                    className="h-9 rounded-lg bg-brand-600 text-white hover:bg-brand-700"
                  >
                    <Sparkles /> Generate strategi PR
                  </Button>
                }
              />
              <SentraAiSummary aiSummary={data.ai_summary} onGetPrRecommendation={handleGetPrRecommendation} />
              <SentraCrisisHistory items={data.crisis_history} onUpdateCrisis={handleUpdateCrisis} />
            </div>
          )}

          {/* ===================== TAB: ACTION PLANS & ASK SENTRA AI ===================== */}
          {activeTab === "action-plans" && data && brandData && (
            <div className="space-y-6">
              <PageHeader title={activeItem.label} description={activeItem.desc} />
              <SentraAskAiWorkspace
                brandName={brandData.name}
                brandIndustry={brandData.industry}
                data={data}
                runsCount={historyRuns.length}
                previousNegativeCount={prevRun ? prevRun.negative : null}
                initialPrompt={askPrompt}
                onClearInitialPrompt={() => setAskPrompt(null)}
                onReAnalyze={() => {
                  setActiveTab("dashboard")
                  void handleRefresh()
                }}
              />
            </div>
          )}

          {/* ===================== TAB 6: SETTINGS ===================== */}
          {activeTab === "settings" && editBrand && (
            <div className="mx-auto max-w-4xl space-y-6">
              <PageHeader title="Settings" description={activeItem.desc} />

              {/* Engine */}
              <Panel
                title="Engine klasifikasi sentimen"
                description="Model yang digunakan untuk melabeli setiap komentar."
                icon={Cpu}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {ENGINE_OPTIONS.map((opt) => {
                    const active = selectedEngine === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleEngineChange(opt.id)}
                        className={cn(
                          "relative rounded-xl border p-4 text-left transition-all",
                          active
                            ? "border-brand-600 bg-brand-50/50 ring-1 ring-brand-600"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        )}
                      >
                        <span
                          className={cn(
                            "absolute right-3 top-3 inline-flex h-4 w-4 items-center justify-center rounded-full border",
                            active ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300"
                          )}
                        >
                          {active && <Check className="h-2.5 w-2.5" strokeWidth={4} />}
                        </span>
                        <p className="pr-6 text-sm font-semibold text-slate-900">{opt.label}</p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">{opt.desc}</p>
                      </button>
                    )
                  })}
                </div>
              </Panel>

              {/* Alerting */}
              <Panel
                title="Notifikasi krisis otomatis"
                description="Kirim peringatan via Webhook, WhatsApp gateway, atau Email."
                icon={BellRing}
                actions={
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm">
                    <span className="font-medium text-slate-700">{alertConfig.enabled ? "Aktif" : "Nonaktif"}</span>
                    <span className="relative inline-flex">
                      <input
                        type="checkbox"
                        checked={alertConfig.enabled}
                        onChange={(e) => setAlertConfig({ ...alertConfig, enabled: e.target.checked })}
                        className="peer sr-only"
                      />
                      <span className="h-5 w-9 rounded-full bg-slate-200 transition-colors peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-600/30" />
                      <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
                    </span>
                  </label>
                }
              >
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <FormField label="Ambang sentimen negatif (%)" htmlFor="alertThreshold" hint="Kirim peringatan jika komplain ≥ nilai ini.">
                      <Input
                        id="alertThreshold"
                        type="number"
                        min={1}
                        max={100}
                        value={alertConfig.negative_threshold_pct}
                        onChange={(e) =>
                          setAlertConfig({ ...alertConfig, negative_threshold_pct: Number(e.target.value) })
                        }
                        className="rounded-lg"
                      />
                    </FormField>
                    <FormField label="Email tujuan" htmlFor="alertEmail" hint="Opsional, dikirim via SMTP.">
                      <Input
                        id="alertEmail"
                        type="email"
                        placeholder="pr-team@brand.com"
                        value={alertConfig.email_to}
                        onChange={(e) => setAlertConfig({ ...alertConfig, email_to: e.target.value })}
                        className="rounded-lg"
                      />
                    </FormField>
                  </div>
                  <FormField label="Webhook URL" htmlFor="alertWebhook" hint="Slack / Discord / n8n / WhatsApp gateway">
                    <Input
                      id="alertWebhook"
                      placeholder="https://discord.com/api/webhooks/..."
                      value={alertConfig.webhook_url}
                      onChange={(e) => setAlertConfig({ ...alertConfig, webhook_url: e.target.value })}
                      className="rounded-lg font-mono text-xs"
                    />
                  </FormField>

                  {alertStatusMsg && <Notice tone="success">{alertStatusMsg}</Notice>}

                  <div className="flex justify-end gap-2 border-t border-slate-100 pt-5">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={testingAlert}
                      onClick={handleTestAlert}
                      className="rounded-lg"
                    >
                      {testingAlert ? <Loader2 className="animate-spin" /> : <Send />}
                      {testingAlert ? "Mengirim..." : "Test alert"}
                    </Button>
                    <Button
                      type="button"
                      disabled={savingAlert}
                      onClick={handleSaveAlertConfig}
                      className="rounded-lg bg-brand-600 text-white hover:bg-brand-700"
                    >
                      {savingAlert ? <Loader2 className="animate-spin" /> : <Save />}
                      {savingAlert ? "Menyimpan..." : "Simpan"}
                    </Button>
                  </div>
                </div>
              </Panel>

              {/* Instagram session */}
              <Panel
                title="Instagram session & rate limiter"
                description={
                  <>
                    Ambil <code className="rounded bg-slate-100 px-1 font-mono">sessionid</code> &amp;{" "}
                    <code className="rounded bg-slate-100 px-1 font-mono">csrftoken</code> dari DevTools → Application →
                    Cookies → instagram.com
                  </>
                }
                icon={Instagram}
                actions={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill
                      className={
                        igStatus.session_configured
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : "bg-amber-50 text-amber-700 ring-amber-200"
                      }
                      dot
                    >
                      sessionid: {igStatus.session_configured ? igStatus.session_preview : "belum diisi"}
                    </Pill>
                    <Pill
                      className={
                        igStatus.csrf_configured
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : "bg-slate-50 text-slate-600 ring-slate-200"
                      }
                      dot
                    >
                      csrftoken: {igStatus.csrf_configured ? igStatus.csrf_preview : "auto"}
                    </Pill>
                  </div>
                }
              >
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <FormField label="Instagram sessionid" htmlFor="igSessionId">
                      <Input
                        id="igSessionId"
                        type="password"
                        placeholder="Kosongkan jika tidak diubah"
                        value={igSessionInput}
                        onChange={(e) => setIgSessionInput(e.target.value)}
                        className="rounded-lg font-mono text-xs"
                      />
                    </FormField>
                    <FormField label="Instagram csrftoken" htmlFor="igCsrfToken">
                      <Input
                        id="igCsrfToken"
                        type="password"
                        placeholder="Opsional, auto-ambil jika kosong"
                        value={igCsrfInput}
                        onChange={(e) => setIgCsrfInput(e.target.value)}
                        className="rounded-lg font-mono text-xs"
                      />
                    </FormField>
                  </div>

                  <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
                    <FormField label="Max komen / scrape" htmlFor="igMaxComments">
                      <Input
                        id="igMaxComments"
                        type="number"
                        min={1}
                        max={200}
                        value={igStatus.max_comments ?? 100}
                        onChange={(e) =>
                          setIgStatus({
                            ...igStatus,
                            max_comments: Math.min(Math.max(Number(e.target.value) || 100, 1), 200),
                          })
                        }
                        className="rounded-lg"
                      />
                    </FormField>
                    <FormField label="Min delay (detik)" htmlFor="igMinDelay">
                      <Input
                        id="igMinDelay"
                        type="number"
                        step="0.5"
                        min={1}
                        max={30}
                        value={igStatus.min_delay_sec}
                        onChange={(e) => setIgStatus({ ...igStatus, min_delay_sec: Number(e.target.value) })}
                        className="rounded-lg"
                      />
                    </FormField>
                    <FormField label="Max delay (detik)" htmlFor="igMaxDelay">
                      <Input
                        id="igMaxDelay"
                        type="number"
                        step="0.5"
                        min={1.5}
                        max={60}
                        value={igStatus.max_delay_sec}
                        onChange={(e) => setIgStatus({ ...igStatus, max_delay_sec: Number(e.target.value) })}
                        className="rounded-lg"
                      />
                    </FormField>
                    <FormField label="Max request / menit" htmlFor="igMaxRpm">
                      <Input
                        id="igMaxRpm"
                        type="number"
                        min={1}
                        max={30}
                        value={igStatus.max_req_per_min}
                        onChange={(e) => setIgStatus({ ...igStatus, max_req_per_min: Number(e.target.value) })}
                        className="rounded-lg"
                      />
                    </FormField>
                  </div>

                  {igSaveMsg && <Notice tone="success">{igSaveMsg}</Notice>}

                  <div className="flex justify-end border-t border-slate-100 pt-5">
                    <Button
                      type="button"
                      disabled={savingIg}
                      onClick={handleSaveInstagramConfig}
                      className="rounded-lg bg-brand-600 text-white hover:bg-brand-700"
                    >
                      {savingIg ? <Loader2 className="animate-spin" /> : <Save />}
                      {savingIg ? "Menyimpan..." : "Simpan konfigurasi"}
                    </Button>
                  </div>
                </div>
              </Panel>

              {/* Brand & platforms */}
              <Panel title="Profil brand & platform" description="Perubahan akan memicu analisis ulang." icon={Building2}>
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <FormField label="Nama brand *" htmlFor="editBrandName">
                      <Input
                        id="editBrandName"
                        value={editBrand.name}
                        onChange={(e) => setEditBrand({ ...editBrand, name: e.target.value })}
                        className="rounded-lg"
                      />
                    </FormField>
                    <FormField label="Industri" htmlFor="editIndustry">
                      <select
                        id="editIndustry"
                        value={editBrand.industry}
                        onChange={(e) => setEditBrand({ ...editBrand, industry: e.target.value })}
                        className="select-base h-10 w-full"
                      >
                        <option value="">Pilih industri...</option>
                        {INDUSTRY_OPTIONS.map((ind) => (
                          <option key={ind} value={ind}>
                            {ind}
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </div>

                  <FormField label="Brand positioning" htmlFor="editPositioning">
                    <Textarea
                      id="editPositioning"
                      rows={2}
                      value={editBrand.positioning}
                      onChange={(e) => setEditBrand({ ...editBrand, positioning: e.target.value })}
                      className="resize-none rounded-lg"
                    />
                  </FormField>

                  <FormField label="Brand values">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Tambah nilai brand lalu Enter..."
                        value={newValueInput}
                        onChange={(e) => setNewValueInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && newValueInput.trim()) {
                            e.preventDefault()
                            if (!editBrand.values.includes(newValueInput.trim())) {
                              setEditBrand({ ...editBrand, values: [...editBrand.values, newValueInput.trim()] })
                            }
                            setNewValueInput("")
                          }
                        }}
                        className="rounded-lg"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        className="w-10 shrink-0 rounded-lg p-0"
                        onClick={() => {
                          if (newValueInput.trim() && !editBrand.values.includes(newValueInput.trim())) {
                            setEditBrand({ ...editBrand, values: [...editBrand.values, newValueInput.trim()] })
                            setNewValueInput("")
                          }
                        }}
                      >
                        <Plus />
                      </Button>
                    </div>
                    {editBrand.values.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {editBrand.values.map((val) => (
                          <span
                            key={val}
                            className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 py-1 pl-3 pr-1.5 text-xs font-medium text-brand-700"
                          >
                            {val}
                            <button
                              onClick={() =>
                                setEditBrand({ ...editBrand, values: editBrand.values.filter((v) => v !== val) })
                              }
                              className="rounded-full p-0.5 hover:bg-brand-100"
                              aria-label={`Hapus ${val}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </FormField>

                  <div className="border-t border-slate-100 pt-5">
                    <p className="mb-3 text-sm font-medium text-slate-700">
                      Platform terhubung <span className="text-slate-400">({editBrand.platforms.length})</span>
                    </p>
                    <div className="mb-4 space-y-2">
                      {editBrand.platforms.map((p, idx) => (
                        <div
                          key={`${p.platform}-${idx}`}
                          className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5"
                        >
                          <PlatformIcon platform={p.platform} badge size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-slate-800">{getPlatformMeta(p.platform).label}</p>
                            <p className="truncate font-mono text-xs text-slate-500">{p.url}</p>
                          </div>
                          <button
                            onClick={() =>
                              setEditBrand({
                                ...editBrand,
                                platforms: editBrand.platforms.filter((_, i) => i !== idx),
                              })
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="Hapus platform"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-col gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-3 sm:flex-row">
                      <select
                        value={newPlatformId}
                        onChange={(e) => setNewPlatformId(e.target.value)}
                        className="select-base h-10"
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
                        className="flex-1 rounded-lg bg-white"
                      />
                      <Button
                        type="button"
                        disabled={!newPlatformUrl.trim()}
                        className="rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                        onClick={() => {
                          if (!newPlatformUrl.trim()) return
                          setEditBrand({
                            ...editBrand,
                            platforms: [...editBrand.platforms, { platform: newPlatformId, url: newPlatformUrl.trim() }],
                          })
                          setNewPlatformUrl("")
                        }}
                      >
                        <Plus /> Tambah
                      </Button>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 border-t border-slate-100 pt-5">
                    <Button variant="outline" className="rounded-lg" onClick={() => goToTab("dashboard")}>
                      Batal
                    </Button>
                    <Button className="rounded-lg bg-brand-600 text-white hover:bg-brand-700" onClick={handleSaveSettings}>
                      <Save /> Simpan & analisis ulang
                    </Button>
                  </div>
                </div>
              </Panel>
            </div>
          )}
        </main>
      </div>

      {/* ===================== PR Recommendation Modal ===================== */}
      {showPrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setShowPrModal(false)} />
          <div className="relative flex max-h-[85vh] w-full max-w-3xl animate-in fade-in-0 zoom-in-95 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-slate-900">Rekomendasi PR Consultant</h3>
                  {prSource && <p className="text-xs text-slate-500">Sumber: {prSource}</p>}
                </div>
              </div>
              <button
                onClick={() => setShowPrModal(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="scrollbar-thin flex-1 overflow-y-auto px-6 py-5">
              {loadingPr ? (
                <div className="space-y-3 py-4">
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-brand-600" /> Menyusun strategi PR...
                  </div>
                  {[90, 75, 82, 60, 70].map((w, i) => (
                    <div key={i} className="h-3 animate-pulse rounded bg-slate-100" style={{ width: `${w}%` }} />
                  ))}
                </div>
              ) : (
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700">
                  {prRecommendation}
                </pre>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
              <Button variant="outline" onClick={() => setShowPrModal(false)} className="rounded-lg">
                Tutup
              </Button>
              {!loadingPr && prRecommendation && (
                <Button onClick={handleCopyPrRecommendation} className="rounded-lg bg-brand-600 text-white hover:bg-brand-700">
                  {prCopied ? <Check /> : <Copy />}
                  {prCopied ? "Tersalin!" : "Salin strategi"}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function FormField({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <Label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </Label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}
