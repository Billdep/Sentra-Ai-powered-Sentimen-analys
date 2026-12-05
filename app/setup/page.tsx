"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Check, Loader2, Plus, X } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import { PlatformIcon } from "@/components/dashboard/PlatformIcon"
import type { SentraEngine } from "@/types/sentra"

interface PlatformLink {
  platform: string
  url: string
}

interface BrandData {
  name: string
  industry: string
  positioning: string
  values: string[]
  platforms: PlatformLink[]
}

const PLATFORM_CARDS = [
  {
    id: "youtube",
    name: "YouTube",
    hint: "https://youtube.com/watch?v=... or @channel",
    placeholder: "Paste YouTube URL or @handle",
  },
  {
    id: "google",
    name: "Google Maps Reviews",
    hint: "https://maps.app.goo.gl/... or outlet name",
    placeholder: "Paste Google Maps link",
  },
  {
    id: "instagram",
    name: "Instagram Post/Reel",
    hint: "https://instagram.com/p/... or @handle",
    placeholder: "Paste Instagram URL or @handle",
  },
  {
    id: "twitter",
    name: "X / Twitter",
    hint: "https://x.com/user/status/... or @handle",
    placeholder: "Paste X thread URL or @handle",
  },
] as const

const ENGINE_CARDS: { id: SentraEngine; title: string; badge: string; highlight?: boolean }[] = [
  { id: "hybrid", title: "Hybrid SVM+LLM", badge: "Recommended", highlight: true },
  { id: "indobert", title: "IndoBERT Transformer", badge: "Deep Bahasa NLP" },
  { id: "svm", title: "Local SVM", badge: "Fastest" },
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

export default function BrandSetupPage() {
  const router = useRouter()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [analyzing, setAnalyzing] = useState(false)
  const [selectedEngine, setSelectedEngine] = useState<SentraEngine>("hybrid")
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [brandData, setBrandData] = useState<BrandData>({
    name: "",
    industry: "",
    positioning: "",
    values: [],
    platforms: [],
  })

  const [newValue, setNewValue] = useState("")
  const [platformInputs, setPlatformInputs] = useState<Record<string, string>>({})

  const handleBrandInfoSubmit = () => {
    if (!brandData.name.trim() || !brandData.industry) {
      setErrorMsg("Mohon isi nama brand dan industri terlebih dahulu.")
      return
    }
    setErrorMsg(null)
    setStep(2)
  }

  const addValue = () => {
    const trimmed = newValue.trim()
    if (trimmed && !brandData.values.includes(trimmed)) {
      setBrandData((prev) => ({ ...prev, values: [...prev.values, trimmed] }))
      setNewValue("")
    }
  }

  const removeValue = (value: string) => {
    setBrandData((prev) => ({ ...prev, values: prev.values.filter((v) => v !== value) }))
  }

  const addPlatform = (platformId: string) => {
    const url = (platformInputs[platformId] || "").trim()
    if (!url) return

    if (brandData.platforms.some((p) => p.platform === platformId && p.url === url)) {
      setErrorMsg("Sumber ini sudah ditambahkan.")
      return
    }
    setErrorMsg(null)

    setBrandData((prev) => ({
      ...prev,
      platforms: [...prev.platforms, { platform: platformId, url }],
    }))
    setPlatformInputs((prev) => ({ ...prev, [platformId]: "" }))
  }

  const removePlatform = (index: number) => {
    setBrandData((prev) => ({
      ...prev,
      platforms: prev.platforms.filter((_, idx) => idx !== index),
    }))
  }

  const handleStartAnalysis = async () => {
    if (brandData.platforms.length === 0) {
      setErrorMsg("Tambahkan minimal 1 sumber platform nyata sebelum memulai analisis.")
      return
    }
    setErrorMsg(null)
    setStep(3)
    setAnalyzing(true)

    localStorage.setItem(
      "sentra_brand",
      JSON.stringify({
        name: brandData.name.trim(),
        industry: brandData.industry,
        positioning: brandData.positioning.trim(),
        values: brandData.values,
        platforms: brandData.platforms.map((p) => ({ platform: p.platform, url: p.url })),
      })
    )
    localStorage.setItem("sentra_engine", selectedEngine)

    await new Promise((resolve) => setTimeout(resolve, 1100))
    router.push("/dashboard")
  }

  return (
    <div className="ambient-top-glow flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] antialiased selection:bg-[#FEF2F2] selection:text-[#B10100] dark:bg-[#0B0F17] dark:text-[#F8FAFC]">
      {/* Top Header Bar (64px) */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-6 dark:border-[#1E293B] dark:bg-[#111827] sm:px-8">
        {/* Left: Logo */}
        <Link href="/" className="flex items-center gap-3">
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
          <div className="flex items-center gap-2">
            <span className="text-base font-semibold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">SENTRA</span>
            <span className="rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold text-[#38485D] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
              by Roxvest
            </span>
          </div>
        </Link>

        {/* Center: 3-Step Horizontal Stepper */}
        <nav aria-label="Onboarding steps" className="hidden items-center gap-3 md:flex">
          {/* Step 1 */}
          <div className="flex items-center gap-2" aria-current={step === 1 ? "step" : undefined}>
            {step > 1 ? (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300">
                <Check className="h-3.5 w-3.5" />
              </span>
            ) : (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#B10100] bg-[#FEF2F2] text-[11px] font-semibold text-[#B10100] tabular-nums dark:border-red-400 dark:bg-red-950/60 dark:text-red-300">
                1
              </span>
            )}
            <span
              className={`text-xs ${
                step === 1
                  ? "font-semibold text-[#B10100] dark:text-red-300"
                  : "font-medium text-[#0F172A] dark:text-[#F8FAFC]"
              }`}
            >
              1. Brand Profile
            </span>
          </div>

          <div className={`h-px w-10 ${step > 1 ? "bg-[#10B981]" : "bg-[#E2E8F0] dark:bg-[#334155]"}`} />

          {/* Step 2 */}
          <div className="flex items-center gap-2" aria-current={step === 2 ? "step" : undefined}>
            {step > 2 ? (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300">
                <Check className="h-3.5 w-3.5" />
              </span>
            ) : step === 2 ? (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#B10100] bg-[#FEF2F2] text-[11px] font-semibold text-[#B10100] tabular-nums dark:border-red-400 dark:bg-red-950/60 dark:text-red-300">
                2
              </span>
            ) : (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F1F5F9] text-[11px] font-semibold text-[#38485D] tabular-nums dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
                2
              </span>
            )}
            <span
              className={`text-xs ${
                step === 2
                  ? "font-semibold text-[#B10100] dark:text-red-300"
                  : step > 2
                  ? "font-medium text-[#0F172A] dark:text-[#F8FAFC]"
                  : "font-medium text-[#64748B] dark:text-[#94A3B8]"
              }`}
            >
              2. Connect Real Sources
            </span>
          </div>

          <div className={`h-px w-10 ${step > 2 ? "bg-[#10B981]" : "bg-[#E2E8F0] dark:bg-[#334155]"}`} />

          {/* Step 3 */}
          <div className="flex items-center gap-2" aria-current={step === 3 ? "step" : undefined}>
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                step === 3
                  ? "border-2 border-[#B10100] bg-[#FEF2F2] text-[#B10100] dark:border-red-400 dark:bg-red-950/60 dark:text-red-300"
                  : "border border-[#E2E8F0] bg-[#F1F5F9] text-[#38485D] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]"
              }`}
            >
              3
            </span>
            <span
              className={`text-xs ${
                step === 3
                  ? "font-semibold text-[#B10100] dark:text-red-300"
                  : "font-medium text-[#64748B] dark:text-[#94A3B8]"
              }`}
            >
              3. Live Analysis
            </span>
          </div>
        </nav>

        {/* Right: Theme Toggle + Back to Home */}
        <div className="flex items-center gap-2">
          <ThemeToggle className="h-9 w-9 border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white" />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F8FAFC]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Back to Home</span>
          </Link>
        </div>
      </header>

      {/* Main Centered Wizard Container */}
      <main className="flex flex-1 items-start justify-center px-5 py-8 sm:py-10">
        <article className="flex w-full max-w-[760px] flex-col gap-5 rounded-[18px] border border-[#E2E8F0] bg-white p-6 shadow-md dark:border-[#1E293B] dark:bg-[#111827] sm:p-8">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#991B1B] dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
            >
              {errorMsg}
            </div>
          )}

          {/* ==================== STEP 1: BRAND PROFILE ==================== */}
          {step === 1 && (
            <>
              <header className="flex flex-col gap-1">
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F8FAFC]">
                  Set Up Your Brand Profile
                </h1>
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                  Define your brand context so SENTRA AI tailors crisis detection and PR response drafts accurately.
                </p>
              </header>

              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="brandName"
                      className="mb-1.5 block text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
                    >
                      Brand Name *
                    </label>
                    <input
                      id="brandName"
                      type="text"
                      placeholder="e.g. Kopi Nusantara"
                      value={brandData.name}
                      onChange={(e) => setBrandData((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="industry"
                      className="mb-1.5 block text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
                    >
                      Industry *
                    </label>
                    <select
                      id="industry"
                      value={brandData.industry}
                      onChange={(e) => setBrandData((prev) => ({ ...prev, industry: e.target.value }))}
                      className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                    >
                      <option value="">Select industry...</option>
                      {INDUSTRY_OPTIONS.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="positioning"
                    className="mb-1.5 block text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
                  >
                    Brand Positioning
                  </label>
                  <textarea
                    id="positioning"
                    rows={3}
                    placeholder="e.g. Specialty coffee chain focused on fast urban service and authentic Indonesian beans"
                    value={brandData.positioning}
                    onChange={(e) => setBrandData((prev) => ({ ...prev, positioning: e.target.value }))}
                    className="w-full resize-none rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="brandValues"
                    className="mb-1.5 block text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
                  >
                    Brand Values
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="brandValues"
                      type="text"
                      placeholder="e.g. Fast Service, Authentic Quality"
                      value={newValue}
                      onChange={(e) => setNewValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          addValue()
                        }
                      }}
                      className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                    />
                    <button
                      type="button"
                      onClick={addValue}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#B10100] hover:text-[#B10100] dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </div>
                  {brandData.values.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {brandData.values.map((val) => (
                        <span
                          key={val}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2F2] px-3 py-1 text-xs font-medium text-[#B10100] dark:bg-red-950/60 dark:text-red-300"
                        >
                          {val}
                          <button type="button" onClick={() => removeValue(val)} aria-label={`Remove ${val}`}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <footer className="flex items-center justify-end border-t border-[#E2E8F0] pt-5 dark:border-[#1E293B]">
                <button
                  type="button"
                  onClick={handleBrandInfoSubmit}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#B10100] px-5 py-2.5 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#510100] dark:bg-[#C81E1E] dark:hover:bg-[#A81616]"
                >
                  <span>Continue to Sources</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </footer>
            </>
          )}

          {/* ==================== STEP 2: CONNECT REAL SOURCES (STITCH SCREEN) ==================== */}
          {step === 2 && (
            <>
              {/* Step 1 Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 dark:border-[#1E293B] dark:bg-[#0B0F17]">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                  <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    {brandData.name} • {brandData.industry}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-medium text-[#B10100] transition-colors hover:text-[#510100] dark:text-red-400"
                >
                  Edit
                </button>
              </div>

              {/* Heading & Subtitle */}
              <header className="flex flex-col gap-1">
                <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F8FAFC]">
                  Connect Your Real Customer Sources
                </h1>
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                  Paste real public URLs or handles. SENTRA scrapes 100% live feedback — no dummy data.
                </p>
              </header>

              {/* 4 Platform Input Cards (2x2 Grid) */}
              <section aria-label="Platform source inputs" className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {PLATFORM_CARDS.map((card) => (
                  <div
                    key={card.id}
                    className="flex flex-col gap-2 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0B0F17]"
                  >
                    <div className="flex items-center gap-2">
                      <PlatformIcon platform={card.id} className="h-4 w-4" />
                      <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">{card.name}</span>
                    </div>
                    <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">{card.hint}</span>
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        placeholder={card.placeholder}
                        aria-label={card.name}
                        value={platformInputs[card.id] || ""}
                        onChange={(e) => setPlatformInputs((prev) => ({ ...prev, [card.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault()
                            addPlatform(card.id)
                          }
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC]"
                      />
                      <button
                        type="button"
                        onClick={() => addPlatform(card.id)}
                        disabled={!platformInputs[card.id]?.trim()}
                        className="shrink-0 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] transition-colors hover:border-[#B10100] hover:text-[#B10100] disabled:opacity-50 dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:border-red-400 dark:hover:text-red-300"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                ))}
              </section>

              {/* Ready to Analyze Pill List */}
              <section aria-label="Added sources" className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                  Ready to Analyze ({brandData.platforms.length} source{brandData.platforms.length === 1 ? "" : "s"})
                </span>
                {brandData.platforms.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {brandData.platforms.map((p, idx) => (
                      <div
                        key={`${p.platform}-${idx}`}
                        className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#10B981] bg-[#ECFDF5] px-3 py-1 text-[#065F46] dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                      >
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="max-w-[240px] truncate text-xs font-medium">{p.url}</span>
                        <button
                          type="button"
                          onClick={() => removePlatform(idx)}
                          aria-label={`Remove ${p.url}`}
                          className="transition-colors hover:text-[#B10100] dark:hover:text-red-300"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Belum ada sumber ditambahkan. Tempel link di salah satu kartu di atas lalu klik &ldquo;+ Add&rdquo;.
                  </p>
                )}
              </section>

              {/* Engine Selector Strip */}
              <section
                aria-label="AI Engine Selection"
                className="flex flex-col gap-2.5 border-t border-[#E2E8F0] pt-4 dark:border-[#1E293B]"
              >
                <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Sentiment Engine</span>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3" role="radiogroup" aria-label="Sentiment engine">
                  {ENGINE_CARDS.map((eng) => {
                    const active = selectedEngine === eng.id
                    return (
                      <label
                        key={eng.id}
                        className={`flex cursor-pointer flex-col gap-1 rounded-[14px] p-3 transition-colors ${
                          active
                            ? "border-2 border-[#B10100] bg-[#FEF2F2] dark:border-red-400 dark:bg-red-950/40"
                            : "border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#64748B] dark:border-[#334155] dark:bg-[#0B0F17]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                            {eng.title}
                          </span>
                          <input
                            type="radio"
                            name="engine"
                            value={eng.id}
                            checked={active}
                            onChange={() => setSelectedEngine(eng.id)}
                            className="accent-[#B10100]"
                          />
                        </div>
                        <span
                          className={`text-[11px] font-semibold ${
                            active
                              ? "text-[#B10100] dark:text-red-300"
                              : "text-[#64748B] dark:text-[#94A3B8]"
                          }`}
                        >
                          {eng.badge}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </section>

              {/* Card Footer */}
              <footer className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5 dark:border-[#1E293B]">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-medium text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white"
                >
                  Back
                </button>

                <button
                  type="button"
                  disabled={brandData.platforms.length === 0 || analyzing}
                  onClick={handleStartAnalysis}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#B10100] px-5 py-2.5 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#510100] disabled:opacity-50 dark:bg-[#C81E1E] dark:hover:bg-[#A81616]"
                >
                  <span>Start Real-Time Analysis</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </footer>
            </>
          )}

          {/* ==================== STEP 3: LIVE ANALYSIS ==================== */}
          {step === 3 && (
            <div className="flex flex-col items-center py-8 text-center">
              <Loader2 className="mb-4 h-10 w-10 animate-spin text-[#B10100]" />
              <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">Starting Live Analysis</h1>
              <p className="mt-1.5 max-w-md text-sm text-[#64748B] dark:text-[#94A3B8]">
                Connecting to {brandData.platforms.length} real source{brandData.platforms.length === 1 ? "" : "s"} using{" "}
                <span className="font-mono font-semibold text-[#B10100] dark:text-red-400">
                  {selectedEngine.toUpperCase()}
                </span>
                ...
              </p>
            </div>
          )}
        </article>
      </main>
    </div>
  )
}
