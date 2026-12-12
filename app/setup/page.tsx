"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Building2,
  Plus,
  X,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Check,
  ShieldCheck,
  Sparkles,
  Languages,
  Link2,
  CheckCircle2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { SentraLogo } from "@/components/brand/logo"
import { PlatformIcon } from "@/components/brand/platform-icon"
import { cn } from "@/lib/utils"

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

const PLATFORM_OPTIONS = [
  {
    id: "youtube",
    name: "YouTube",
    sub: "Video atau channel",
    placeholder: "https://youtube.com/watch?v=... atau @channel",
    hint: "Gunakan link video ulasan spesifik atau link channel (@NamaBrand).",
  },
  {
    id: "google",
    name: "Google Maps",
    sub: "Ulasan lokasi",
    placeholder: "https://maps.app.goo.gl/... atau URL lokasi",
    hint: "Salin link sharing toko dari Google Maps (maps.app.goo.gl/... atau URL lokasi).",
  },
  {
    id: "instagram",
    name: "Instagram",
    sub: "Komentar postingan",
    placeholder: "https://instagram.com/p/SHORTCODE/",
    hint: "Disarankan link postingan spesifik (instagram.com/p/POST_ID/) agar komentar dapat ditarik langsung.",
  },
  {
    id: "twitter",
    name: "X (Twitter)",
    sub: "Mention & balasan",
    placeholder: "@username atau https://x.com/username",
    hint: "Masukkan username (@username) atau link profil akun.",
  },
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

const STEPS = [
  { id: 1, title: "Profil brand", desc: "Nama, industri & nilai brand" },
  { id: 2, title: "Hubungkan platform", desc: "Sumber komentar & ulasan nyata" },
  { id: 3, title: "Mulai analisis", desc: "AI mengolah sentimen" },
]

export default function BrandSetupPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [analyzing, setAnalyzing] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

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
      setFormError("Mohon isi nama brand dan pilih industri terlebih dahulu.")
      return
    }
    setFormError(null)
    setStep(2)
  }

  const addValue = () => {
    const v = newValue.trim()
    if (v && !brandData.values.includes(v)) {
      setBrandData((prev) => ({ ...prev, values: [...prev.values, v] }))
    }
    setNewValue("")
  }

  const removeValue = (value: string) => {
    setBrandData((prev) => ({ ...prev, values: prev.values.filter((v) => v !== value) }))
  }

  const addPlatform = (platformId: string) => {
    const url = (platformInputs[platformId] || "").trim()
    if (!url) return
    if (brandData.platforms.some((p) => p.platform === platformId)) return

    setBrandData((prev) => ({
      ...prev,
      platforms: [...prev.platforms, { platform: platformId, url }],
    }))
    setPlatformInputs((prev) => ({ ...prev, [platformId]: "" }))
  }

  const removePlatform = (platformId: string) => {
    setBrandData((prev) => ({
      ...prev,
      platforms: prev.platforms.filter((p) => p.platform !== platformId),
    }))
  }

  const handleStartAnalysis = async () => {
    if (brandData.platforms.length === 0) {
      setFormError("Mohon tambahkan minimal 1 platform.")
      return
    }
    setFormError(null)
    setStep(3)
    setAnalyzing(true)
    localStorage.setItem("sentra_brand", JSON.stringify(brandData))
    router.push("/dashboard")
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-[400px_1fr]">
      {/* ------------------------------------------------------------ */}
      {/* Left rail                                                    */}
      {/* ------------------------------------------------------------ */}
      <aside className="relative hidden overflow-hidden bg-slate-950 text-white lg:flex lg:flex-col">
        <div className="bg-grid-dark mask-radial pointer-events-none absolute inset-0 opacity-70" />
        <div className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-brand-600/30 blur-[100px]" />

        <div className="relative flex flex-1 flex-col p-10">
          <Link href="/">
            <SentraLogo inverted />
          </Link>

          <div className="mt-16">
            <p className="eyebrow text-brand-400">Onboarding</p>
            <h1 className="mt-3 text-2xl font-bold leading-snug tracking-tight">
              Siapkan monitoring sentimen brand Anda dalam 2 menit.
            </h1>
          </div>

          <ol className="mt-12 space-y-1">
            {STEPS.map((s, i) => {
              const done = step > s.id
              const active = step === s.id
              return (
                <li key={s.id} className="relative flex gap-4 pb-8 last:pb-0">
                  {i < STEPS.length - 1 && (
                    <span
                      className={cn(
                        "absolute left-[15px] top-9 h-[calc(100%-28px)] w-px",
                        done ? "bg-brand-500" : "bg-white/10"
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      "relative z-10 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors",
                      done && "bg-brand-600 text-white",
                      active && "bg-white text-slate-950 ring-4 ring-white/10",
                      !done && !active && "border border-white/15 text-white/40"
                    )}
                  >
                    {done ? <Check className="h-4 w-4" strokeWidth={3} /> : s.id}
                  </span>
                  <div className="pt-1">
                    <p className={cn("text-sm font-semibold", active || done ? "text-white" : "text-white/40")}>
                      {s.title}
                    </p>
                    <p className={cn("mt-0.5 text-xs", active ? "text-white/60" : "text-white/30")}>{s.desc}</p>
                  </div>
                </li>
              )
            })}
          </ol>

          <div className="mt-auto space-y-4 border-t border-white/10 pt-8">
            {[
              { icon: ShieldCheck, text: "100% data nyata — tanpa data fiktif" },
              { icon: Languages, text: "AI dilatih untuk Bahasa Indonesia" },
              { icon: Sparkles, text: "Rekomendasi PR otomatis berbasis LLM" },
            ].map((b) => (
              <div key={b.text} className="flex items-center gap-3 text-sm text-white/60">
                <b.icon className="h-4 w-4 text-brand-400" />
                {b.text}
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* ------------------------------------------------------------ */}
      {/* Main                                                         */}
      {/* ------------------------------------------------------------ */}
      <div className="flex min-h-screen flex-col">
        {/* Mobile header */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 lg:hidden">
          <Link href="/">
            <SentraLogo />
          </Link>
          <span className="text-xs font-medium text-slate-500">
            Langkah {Math.min(step, 3)} dari 3
          </span>
        </header>
        <div className="h-1 w-full bg-slate-200 lg:hidden">
          <div className="h-full bg-brand-600 transition-all" style={{ width: `${(Math.min(step, 3) / 3) * 100}%` }} />
        </div>

        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-12 lg:py-16">
          {formError && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <X className="mt-0.5 h-4 w-4 shrink-0" />
              {formError}
            </div>
          )}

          {/* Step 1 */}
          {step === 1 && (
            <div className="animate-fade-up">
              <div className="mb-8">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-brand-600 shadow-sm">
                  <Building2 className="h-6 w-6" />
                </span>
                <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Setup brand Anda</h2>
                <p className="mt-1.5 text-slate-500">
                  Informasi ini membantu AI memahami konteks brand saat menyusun ringkasan dan rekomendasi PR.
                </p>
              </div>

              <div className="panel space-y-6 p-6 sm:p-8">
                <div className="grid gap-6 sm:grid-cols-2">
                  <Field label="Nama brand" required htmlFor="brandName">
                    <Input
                      id="brandName"
                      placeholder="Contoh: Toko Serba Ada"
                      value={brandData.name}
                      onChange={(e) => setBrandData((prev) => ({ ...prev, name: e.target.value }))}
                      className="h-11 rounded-lg"
                    />
                  </Field>
                  <Field label="Industri" required htmlFor="industry">
                    <select
                      id="industry"
                      value={brandData.industry}
                      onChange={(e) => setBrandData((prev) => ({ ...prev, industry: e.target.value }))}
                      className={cn("select-base h-11 w-full", !brandData.industry && "text-slate-400")}
                    >
                      <option value="">Pilih industri...</option>
                      {INDUSTRY_OPTIONS.map((industry) => (
                        <option key={industry} value={industry}>
                          {industry}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <Field label="Brand positioning" htmlFor="positioning" hint="Opsional">
                  <Textarea
                    id="positioning"
                    placeholder="Contoh: Toko online terpercaya dengan harga terjangkau untuk keluarga Indonesia"
                    value={brandData.positioning}
                    onChange={(e) => setBrandData((prev) => ({ ...prev, positioning: e.target.value }))}
                    rows={3}
                    className="resize-none rounded-lg"
                  />
                </Field>

                <Field label="Brand values" hint="Tekan Enter untuk menambah">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Contoh: Kualitas, Customer First"
                      value={newValue}
                      onChange={(e) => setNewValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          addValue()
                        }
                      }}
                      className="h-11 rounded-lg"
                    />
                    <Button type="button" onClick={addValue} variant="outline" className="h-11 w-11 shrink-0 rounded-lg p-0">
                      <Plus />
                    </Button>
                  </div>
                  {brandData.values.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {brandData.values.map((value) => (
                        <span
                          key={value}
                          className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 py-1 pl-3 pr-1.5 text-sm font-medium text-brand-700"
                        >
                          {value}
                          <button
                            type="button"
                            onClick={() => removeValue(value)}
                            className="rounded-full p-0.5 hover:bg-brand-100"
                            aria-label={`Hapus ${value}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </Field>
              </div>

              <div className="mt-6 flex justify-end">
                <Button
                  onClick={handleBrandInfoSubmit}
                  className="h-11 rounded-lg bg-brand-600 px-6 text-white shadow-sm hover:bg-brand-700"
                >
                  Lanjutkan <ArrowRight />
                </Button>
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step >= 2 && (
            <div className="animate-fade-up">
              <div className="mb-8">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-brand-600 shadow-sm">
                  <Link2 className="h-6 w-6" />
                </span>
                <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">Hubungkan platform</h2>
                <p className="mt-1.5 text-slate-500">
                  SENTRA hanya mengambil ulasan & komentar asli dari sumber yang Anda tambahkan.
                </p>
              </div>

              <div className="space-y-3">
                {PLATFORM_OPTIONS.map((platform) => {
                  const added = brandData.platforms.find((p) => p.platform === platform.id)
                  return (
                    <div
                      key={platform.id}
                      className={cn(
                        "rounded-2xl border bg-white p-5 transition-all",
                        added ? "border-emerald-200 ring-1 ring-emerald-100" : "border-slate-200 hover:border-slate-300"
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <PlatformIcon platform={platform.id} badge size="md" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900">{platform.name}</p>
                            {added ? (
                              <p className="truncate font-mono text-xs text-slate-500">{added.url}</p>
                            ) : (
                              <p className="text-xs text-slate-500">{platform.sub}</p>
                            )}
                          </div>
                        </div>
                        {added ? (
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-200">
                              <CheckCircle2 className="h-3 w-3" /> Terhubung
                            </span>
                            <button
                              onClick={() => removePlatform(platform.id)}
                              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                              title="Hapus platform"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="pill shrink-0 bg-slate-50 text-slate-500 ring-slate-200">Data nyata</span>
                        )}
                      </div>

                      {!added && (
                        <>
                          <div className="mt-4 flex gap-2">
                            <Input
                              placeholder={platform.placeholder}
                              value={platformInputs[platform.id] || ""}
                              onChange={(e) =>
                                setPlatformInputs((prev) => ({ ...prev, [platform.id]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault()
                                  addPlatform(platform.id)
                                }
                              }}
                              className="h-10 rounded-lg text-sm"
                            />
                            <Button
                              onClick={() => addPlatform(platform.id)}
                              disabled={!platformInputs[platform.id]?.trim()}
                              className="h-10 shrink-0 rounded-lg bg-slate-900 px-4 text-white hover:bg-slate-800"
                            >
                              <Plus /> Tambah
                            </Button>
                          </div>
                          <p className="mt-2 text-xs text-slate-400">{platform.hint}</p>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="mt-8 flex items-center justify-between gap-3">
                <Button
                  onClick={() => setStep(1)}
                  variant="ghost"
                  disabled={analyzing}
                  className="h-11 rounded-lg px-4 text-slate-600"
                >
                  <ArrowLeft /> Kembali
                </Button>
                <div className="flex items-center gap-4">
                  <span className="hidden text-sm text-slate-500 sm:inline">
                    {brandData.platforms.length} platform dipilih
                  </span>
                  <Button
                    onClick={handleStartAnalysis}
                    className="h-11 rounded-lg bg-brand-600 px-6 text-white shadow-sm hover:bg-brand-700"
                    disabled={brandData.platforms.length === 0 || analyzing}
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="animate-spin" /> Menyiapkan...
                      </>
                    ) : (
                      <>
                        Mulai analisis <ArrowRight />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Analyzing overlay */}
      {analyzing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm animate-fade-up rounded-2xl bg-white p-8 shadow-2xl">
            <div className="relative mx-auto h-14 w-14">
              <span className="absolute inset-0 animate-ping rounded-full bg-brand-600/20" />
              <span className="relative inline-flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <Loader2 className="h-6 w-6 animate-spin" />
              </span>
            </div>
            <h3 className="mt-6 text-center text-lg font-semibold text-slate-900">Menganalisis sentimen</h3>
            <p className="mt-1 text-center text-sm text-slate-500">
              AI sedang mengumpulkan dan mengolah komentar dari platform yang terhubung.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                `Mengumpulkan data dari ${brandData.platforms.length} platform`,
                "Preprocessing teks Bahasa Indonesia",
                "Klasifikasi sentimen dengan AI",
              ].map((t, i) => (
                <li key={t} className="flex items-center gap-3 text-slate-600">
                  <span
                    className="h-2 w-2 animate-pulse rounded-full bg-brand-600"
                    style={{ animationDelay: `${i * 200}ms` }}
                  />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

function Field({
  label,
  htmlFor,
  required,
  hint,
  children,
}: {
  label: string
  htmlFor?: string
  required?: boolean
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <Label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-brand-600">*</span>}
        </Label>
        {hint && <span className="text-xs text-slate-400">{hint}</span>}
      </div>
      {children}
    </div>
  )
}
