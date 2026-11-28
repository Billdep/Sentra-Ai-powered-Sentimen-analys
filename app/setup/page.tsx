"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { 
  Building2, 
  Instagram, 
  Youtube,
  Search,
  Plus,
  X,
  Loader2,
  ArrowRight,
  Store,
  Star,
  Globe
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface PlatformLink {
  platform: string
  url: string
  icon: React.ReactNode
}

interface BrandData {
  name: string
  industry: string
  positioning: string
  values: string[]
  platforms: PlatformLink[]
}

const PLATFORM_OPTIONS = [
  { id: "youtube", name: "YouTube (Video atau Channel)", icon: <Youtube className="h-5 w-5" />, placeholder: "Link video spesifik (https://youtube.com/watch?v=...) atau link channel (@channel)" },
  { id: "google", name: "Google Maps Review", icon: <Star className="h-5 w-5" />, placeholder: "https://maps.app.goo.gl/... atau URL ulasan / pencarian Maps" },
  { id: "instagram", name: "Instagram (Postingan Ulasan)", icon: <Instagram className="h-5 w-5" />, placeholder: "https://instagram.com/p/SHORTCODE/ (disarankan link postingan langsung)" },
  { id: "twitter", name: "X (Twitter)", icon: <span className="text-lg">𝕏</span>, placeholder: "https://x.com/username atau @username" },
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
  "Other"
]

export default function BrandSetupPage() {
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  
  const [brandData, setBrandData] = useState<BrandData>({
    name: "",
    industry: "",
    positioning: "",
    values: [],
    platforms: []
  })
  
  const [newValue, setNewValue] = useState("")
  const [platformInputs, setPlatformInputs] = useState<Record<string, string>>({})

  // Step 1: Brand Info
  const handleBrandInfoSubmit = () => {
    if (!brandData.name || !brandData.industry) {
      alert("Mohon isi nama brand dan industri")
      return
    }
    setStep(2)
  }

  // Add brand value
  const addValue = () => {
    if (newValue.trim() && !brandData.values.includes(newValue.trim())) {
      setBrandData(prev => ({
        ...prev,
        values: [...prev.values, newValue.trim()]
      }))
      setNewValue("")
    }
  }

  const removeValue = (value: string) => {
    setBrandData(prev => ({
      ...prev,
      values: prev.values.filter(v => v !== value)
    }))
  }

  // Add platform
  const addPlatform = (platformId: string) => {
    const url = platformInputs[platformId]
    if (!url) return
    
    const platform = PLATFORM_OPTIONS.find(p => p.id === platformId)
    if (!platform) return
    
    // Check if already added
    if (brandData.platforms.some(p => p.platform === platformId)) {
      alert("Platform sudah ditambahkan")
      return
    }
    
    setBrandData(prev => ({
      ...prev,
      platforms: [...prev.platforms, {
        platform: platformId,
        url: url,
        icon: platform.icon
      }]
    }))
    
    setPlatformInputs(prev => ({ ...prev, [platformId]: "" }))
  }

  const removePlatform = (platformId: string) => {
    setBrandData(prev => ({
      ...prev,
      platforms: prev.platforms.filter(p => p.platform !== platformId)
    }))
  }

  // Final submit - Start Analysis
  const handleStartAnalysis = async () => {
    if (brandData.platforms.length === 0) {
      alert("Mohon tambahkan minimal 1 platform")
      return
    }
    
    setAnalyzing(true)
    
    // Simpan brand data ke localStorage
    localStorage.setItem("sentra_brand", JSON.stringify(brandData))
    
    // Langsung redirect ke dashboard agar fetch data real dieksekusi oleh API backend
    router.push("/dashboard")
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center">
            <h1 className="text-xl font-bold text-[#B10100]">
              SENTRA <span className="font-normal text-black">by Roxvest</span>
            </h1>
          </div>
          <div className="flex items-center space-x-2 text-sm text-gray-500">
            <span className={step >= 1 ? "text-[#B10100] font-medium" : ""}>Brand Info</span>
            <ArrowRight className="h-4 w-4" />
            <span className={step >= 2 ? "text-[#B10100] font-medium" : ""}>Platforms</span>
            <ArrowRight className="h-4 w-4" />
            <span className={step >= 3 ? "text-[#B10100] font-medium" : ""}>Analyze</span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* Step 1: Brand Information */}
        {step === 1 && (
          <Card className="shadow-lg">
            <CardContent className="p-8">
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-[#B10100]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Building2 className="h-8 w-8 text-[#B10100]" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Setup Brand Anda</h2>
                <p className="text-gray-600">Masukkan informasi brand untuk memulai monitoring sentimen</p>
              </div>

              <div className="space-y-6">
                <div>
                  <Label htmlFor="brandName">Nama Brand *</Label>
                  <Input
                    id="brandName"
                    placeholder="Contoh: Toko Serba Ada"
                    value={brandData.name}
                    onChange={(e) => setBrandData(prev => ({ ...prev, name: e.target.value }))}
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="industry">Industri *</Label>
                  <select
                    id="industry"
                    value={brandData.industry}
                    onChange={(e) => setBrandData(prev => ({ ...prev, industry: e.target.value }))}
                    className="mt-1 w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#B10100]"
                  >
                    <option value="">Pilih industri...</option>
                    {INDUSTRY_OPTIONS.map(industry => (
                      <option key={industry} value={industry}>{industry}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label htmlFor="positioning">Brand Positioning</Label>
                  <Textarea
                    id="positioning"
                    placeholder="Contoh: Toko online terpercaya dengan harga terjangkau untuk keluarga Indonesia"
                    value={brandData.positioning}
                    onChange={(e) => setBrandData(prev => ({ ...prev, positioning: e.target.value }))}
                    className="mt-1"
                    rows={3}
                  />
                </div>

                <div>
                  <Label>Brand Values</Label>
                  <div className="flex gap-2 mt-1">
                    <Input
                      placeholder="Contoh: Kualitas, Customer First"
                      value={newValue}
                      onChange={(e) => setNewValue(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && addValue()}
                    />
                    <Button type="button" onClick={addValue} variant="outline">
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {brandData.values.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {brandData.values.map(value => (
                        <span 
                          key={value} 
                          className="bg-[#B10100]/10 text-[#B10100] px-3 py-1 rounded-full text-sm flex items-center gap-1"
                        >
                          {value}
                          <button onClick={() => removeValue(value)}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <Button 
                  onClick={handleBrandInfoSubmit}
                  className="w-full bg-[#B10100] hover:bg-[#810100] text-white"
                >
                  Lanjutkan <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Platform Links */}
        {step === 2 && (
          <div className="space-y-6">
            <Card className="shadow-sm border-slate-200 bg-white">
              <CardContent className="p-8">
                <div className="text-center mb-8">
                  <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-3 text-[#B10100]">
                    <Search className="h-7 w-7" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900 mb-1">Hubungkan Platform Nyata</h2>
                  <p className="text-slate-500 text-sm">
                    Sentra hanya mengambil data ulasan & komentar asli (tanpa fallback fiktif).
                  </p>
                </div>

                {/* Added Platforms */}
                {brandData.platforms.length > 0 && (
                  <div className="mb-6">
                    <Label className="mb-2 block text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Platform Siap Dianalisis ({brandData.platforms.length})
                    </Label>
                    <div className="space-y-2">
                      {brandData.platforms.map(p => {
                        const platform = PLATFORM_OPTIONS.find(opt => opt.id === p.platform)
                        return (
                          <div key={p.platform} className="flex items-center justify-between bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="p-2 bg-white rounded-lg border border-emerald-100 shadow-2xs">
                                {p.icon}
                              </span>
                              <div>
                                <p className="font-semibold text-sm text-slate-800">{platform?.name}</p>
                                <p className="text-xs text-slate-500 truncate max-w-[320px] font-mono">{p.url}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => removePlatform(p.platform)}
                              className="text-slate-400 hover:text-red-600 p-1.5 transition-colors"
                              title="Hapus platform"
                            >
                              <X className="h-5 w-5" />
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Platform Options */}
                <div className="space-y-3">
                  <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Pilih & Tambah Platform:
                  </Label>
                  {PLATFORM_OPTIONS.map(platform => {
                    const isAdded = brandData.platforms.some(p => p.platform === platform.id)
                    if (isAdded) return null
                    
                    return (
                      <div key={platform.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 transition-all space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 bg-white rounded-md border border-slate-200 shadow-2xs">
                              {platform.icon}
                            </span>
                            <span className="font-semibold text-sm text-slate-900">{platform.name}</span>
                          </div>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            100% Data Nyata
                          </span>
                        </div>
                        
                        <div className="flex gap-2">
                          <Input
                            placeholder={platform.placeholder}
                            value={platformInputs[platform.id] || ""}
                            onChange={(e) => setPlatformInputs(prev => ({ ...prev, [platform.id]: e.target.value }))}
                            className="bg-white border-slate-300 focus:border-[#B10100] text-sm h-10"
                          />
                          <Button 
                            onClick={() => addPlatform(platform.id)}
                            size="sm"
                            disabled={!platformInputs[platform.id]}
                            className="bg-[#B10100] hover:bg-[#8e0100] text-white h-10 px-4 font-medium"
                          >
                            <Plus className="h-4 w-4 mr-1" /> Tambah
                          </Button>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {platform.id === "youtube" && "Gunakan link video ulasan spesifik (https://youtube.com/watch?v=...) atau link channel (@NamaBrand)."}
                          {platform.id === "google" && "Salin link sharing ulasan toko dari Google Maps (contoh: https://maps.app.goo.gl/... atau URL lokasi toko)."}
                          {platform.id === "instagram" && "Sangat disarankan memasukkan link postingan ulasan spesifik (https://instagram.com/p/POST_ID/) agar ulasan dapat ditarik langsung."}
                          {platform.id === "twitter" && "Masukkan username Twitter / X (@username) atau link profil akun."}
                        </p>
                      </div>
                    )
                  })}
                </div>

                <div className="flex gap-3 mt-8">
                  <Button 
                    onClick={() => setStep(1)}
                    variant="outline"
                    className="h-11 px-6 border-slate-300 text-slate-700 font-medium"
                  >
                    Kembali
                  </Button>
                  <Button 
                    onClick={handleStartAnalysis}
                    className="flex-1 h-11 bg-[#B10100] hover:bg-[#8e0100] text-white font-medium shadow-sm transition-all"
                    disabled={brandData.platforms.length === 0 || analyzing}
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Menarik Data Nyata...
                      </>
                    ) : (
                      <>
                        Mulai Analisis Sentimen Nyata <ArrowRight className="h-4 w-4 ml-2" />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Analyzing State */}
        {analyzing && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <Card className="w-[400px]">
              <CardContent className="p-8 text-center">
                <Loader2 className="h-12 w-12 text-[#B10100] animate-spin mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">Menganalisis Sentimen</h3>
                <p className="text-gray-600 mb-4">
                  AI sedang mengumpulkan dan menganalisis komentar dari platform yang terhubung...
                </p>
                <div className="space-y-2 text-sm text-left">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <span>Mengumpulkan data dari {brandData.platforms.length} platform</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse"></div>
                    <span>Preprocessing teks...</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                    <span>Analisis sentimen dengan AI...</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}

