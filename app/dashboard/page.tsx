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
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

// Import dashboard components
import {
  SentraSentimentDistribution,
  SentraAiSummary,
  SentraCrisisHistory,
} from "@/components/dashboard"

// Import types
import type { SentraApiResponse } from "@/types/sentra"

// Brand data from localStorage
interface BrandData {
  name: string
  industry: string
  positioning: string
  values: string[]
  platforms: { platform: string; url: string }[]
}

export default function Dashboard() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState("dashboard")
  const [brandData, setBrandData] = useState<BrandData | null>(null)
  
  // API state
  const [data, setData] = useState<SentraApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  
  // PR Modal
  const [showPrModal, setShowPrModal] = useState(false)
  const [prRecommendation, setPrRecommendation] = useState("")
  const [loadingPr, setLoadingPr] = useState(false)

  // Fetch sentiment data from API
  const fetchSentimentData = useCallback(async (brand: BrandData) => {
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
        }),
      })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `API error: ${response.status}`)
      }
      
      const result: SentraApiResponse = await response.json()
      setData(result)
    } catch (err: any) {
      console.error("Fetch error:", err)
      setError(err.message || "Failed to fetch sentiment data")
    } finally {
      setLoading(false)
    }
  }, [])

  // Load brand data on mount
  useEffect(() => {
    const stored = localStorage.getItem("sentra_brand")
    if (!stored) {
      router.push("/setup")
      return
    }
    
    const brand = JSON.parse(stored) as BrandData
    setBrandData(brand)
    
    // Fetch initial data
    fetchSentimentData(brand)
  }, [router, fetchSentimentData])

  // Refresh handler
  const handleRefresh = async () => {
    if (!brandData || refreshing) return
    
    setRefreshing(true)
    await fetchSentimentData(brandData)
    setRefreshing(false)
  }

  // PR Recommendation handler
  const handleGetPrRecommendation = async () => {
    if (!data || !brandData) return
    
    setShowPrModal(true)
    setLoadingPr(true)
    
    try {
      const response = await fetch("/api/sentiment/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positive_count: data.summary.positive,
          negative_count: data.summary.negative,
          neutral_count: data.summary.neutral,
          negative_topics: data.active_crisis_feed.map(c => c.title),
          sample_negative_comments: data.active_crisis_feed.slice(0, 5).map(c => c.snippet),
          brand_name: brandData.name,
          brand_industry: brandData.industry,
          brand_positioning: brandData.positioning,
          brand_values: brandData.values,
        }),
      })
      
      if (response.ok) {
        const result = await response.json()
        setPrRecommendation(result.pr_recommendation || generateFallbackPr())
      } else {
        setPrRecommendation(generateFallbackPr())
      }
    } catch {
      setPrRecommendation(generateFallbackPr())
    } finally {
      setLoadingPr(false)
    }
  }

  const generateFallbackPr = () => `## 1. Ringkasan Isu Utama

**Cluster Isu yang Teridentifikasi:**
- **Pengiriman:** Keluhan keterlambatan dan tracking
- **Customer Service:** Response time yang lambat
- **Kualitas Produk:** Beberapa laporan tidak sesuai ekspektasi

---

## 2. Strategi PR dan Komunikasi

**Key Messages:**
1. "Kami dengar dan kami peduli"
2. "Perbaikan nyata sedang dilakukan"
3. "Kepuasan Anda adalah prioritas kami"

**Action Plan:**
- [ ] Rilis statement resmi di semua platform
- [ ] Update SOP pengiriman dengan ekspedisi
- [ ] Tambah kapasitas tim CS

---

## 3. Template Balasan Komentar

**Template Keluhan Pengiriman:**
"Hai Kak, mohon maaf atas keterlambatan. DM nomor pesanan untuk kami prioritaskan ya! 🙏"

**Template Keluhan Produk:**
"Hai Kak, kami turut prihatin. Kirim foto + nomor pesanan via DM untuk proses penggantian. 💙"

---

## 4. Ide Konten & Kampanye

1. **"Behind The Scenes QC"** - Video proses quality control
2. **"Customer Story"** - Testimonial masalah yang terselesaikan
3. **"Meet Our CS Team"** - Humanize tim customer service`

  // Logout handler
  const handleLogout = () => {
    localStorage.removeItem("sentra_brand")
    router.push("/")
  }

  // Sidebar items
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
      twitter: "𝕏", instagram: "📷", tiktok: "🎵", google: "⭐",
      shopee: "🛒", tokopedia: "🛍️", youtube: "▶️", website: "🌐",
    }
    return icons[platform.toLowerCase()] || "📱"
  }

  // Loading state
  if (loading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-12 w-12 text-[#B10100] animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Menganalisis sentimen dari {brandData?.platforms.length || 0} platform...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-[#B10100]">
            SENTRA <span className="font-normal text-gray-800">by Roxvest</span>
          </h1>
          {brandData && (
            <span className="bg-[#B10100]/10 text-[#B10100] px-3 py-1 rounded-full text-sm font-medium">
              {brandData.name}
            </span>
          )}
        </div>
        <div className="flex items-center space-x-4">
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
          <button className="relative p-2 rounded-full hover:bg-gray-100">
            <Bell className="h-5 w-5 text-gray-700" />
            {data && data.summary.negative > 0 && (
              <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full" />
            )}
          </button>
          <div className="flex items-center space-x-2 cursor-pointer group relative">
            <div className="w-8 h-8 rounded-full bg-[#B10100] flex items-center justify-center">
              <User className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-medium text-gray-800">{brandData?.name || "Admin"}</span>
            <ChevronDown className="h-3 w-3 text-gray-500" />
            <div className="absolute top-full right-0 mt-2 w-48 bg-white border border-gray-200 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-4 py-3 text-sm text-red-600 hover:bg-red-50 rounded-lg"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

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
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6">
          {/* Error Banner */}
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

          {/* Dashboard Content */}
          {data && (
            <>
              {/* Sentiment Distribution (Stats + Pie Chart + Crisis Feed) */}
              <SentraSentimentDistribution
                summary={data.summary}
                meta={data.meta}
                distribution={data.distribution_by_sentiment}
                crisisFeed={data.active_crisis_feed}
              />

              {/* AI Summary */}
              <div className="mb-6">
                <SentraAiSummary
                  aiSummary={data.ai_summary}
                  onGetPrRecommendation={handleGetPrRecommendation}
                />
              </div>

              {/* Crisis History */}
              <SentraCrisisHistory items={data.crisis_history} />
            </>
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
                  <h3 className="text-lg font-semibold text-gray-900">PR Consultant Recommendation</h3>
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
                <Button variant="outline" onClick={() => setShowPrModal(false)} className="text-gray-700">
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
