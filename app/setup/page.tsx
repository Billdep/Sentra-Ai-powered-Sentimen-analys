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
  { id: "instagram", name: "Instagram", icon: <Instagram className="h-5 w-5" />, placeholder: "https://instagram.com/yourbrand" },
  { id: "tiktok", name: "TikTok", icon: <span className="text-lg">🎵</span>, placeholder: "https://tiktok.com/@yourbrand" },
  { id: "youtube", name: "YouTube", icon: <Youtube className="h-5 w-5" />, placeholder: "https://youtube.com/@yourbrand" },
  { id: "twitter", name: "X (Twitter)", icon: <span className="text-lg">𝕏</span>, placeholder: "https://x.com/yourbrand" },
  { id: "google", name: "Google Review", icon: <Star className="h-5 w-5" />, placeholder: "Google Business Place ID atau URL" },
  { id: "shopee", name: "Shopee", icon: <Store className="h-5 w-5" />, placeholder: "https://shopee.co.id/yourbrand" },
  { id: "tokopedia", name: "Tokopedia", icon: <Store className="h-5 w-5" />, placeholder: "https://tokopedia.com/yourbrand" },
  { id: "website", name: "Website", icon: <Globe className="h-5 w-5" />, placeholder: "https://yourbrand.com" },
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
    
    // Simulasi AI analysis (dalam real app, ini akan call API untuk scrape & analyze)
    await new Promise(resolve => setTimeout(resolve, 3000))
    
    // Redirect ke dashboard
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
          <Card className="shadow-lg">
            <CardContent className="p-8">
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-[#B10100]/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Search className="h-8 w-8 text-[#B10100]" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Hubungkan Platform</h2>
                <p className="text-gray-600">Tambahkan link akun brand Anda di berbagai platform</p>
              </div>

              {/* Added Platforms */}
              {brandData.platforms.length > 0 && (
                <div className="mb-6">
                  <Label className="mb-2 block">Platform Terhubung:</Label>
                  <div className="space-y-2">
                    {brandData.platforms.map(p => {
                      const platform = PLATFORM_OPTIONS.find(opt => opt.id === p.platform)
                      return (
                        <div key={p.platform} className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg px-4 py-3">
                          <div className="flex items-center gap-3">
                            {p.icon}
                            <div>
                              <p className="font-medium">{platform?.name}</p>
                              <p className="text-sm text-gray-500 truncate max-w-[300px]">{p.url}</p>
                            </div>
                          </div>
                          <button onClick={() => removePlatform(p.platform)} className="text-red-500 hover:text-red-700">
                            <X className="h-5 w-5" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Platform Options */}
              <div className="space-y-4">
                <Label>Tambah Platform:</Label>
                {PLATFORM_OPTIONS.map(platform => {
                  const isAdded = brandData.platforms.some(p => p.platform === platform.id)
                  if (isAdded) return null
                  
                  return (
                    <div key={platform.id} className="flex items-center gap-3 bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 min-w-[140px]">
                        {platform.icon}
                        <span className="font-medium">{platform.name}</span>
                      </div>
                      <Input
                        placeholder={platform.placeholder}
                        value={platformInputs[platform.id] || ""}
                        onChange={(e) => setPlatformInputs(prev => ({ ...prev, [platform.id]: e.target.value }))}
                        className="flex-1"
                      />
                      <Button 
                        onClick={() => addPlatform(platform.id)}
                        variant="outline"
                        size="sm"
                        disabled={!platformInputs[platform.id]}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  )
                })}
              </div>

              <div className="flex gap-3 mt-8">
                <Button 
                  onClick={() => setStep(1)}
                  variant="outline"
                  className="flex-1"
                >
                  Kembali
                </Button>
                <Button 
                  onClick={handleStartAnalysis}
                  className="flex-1 bg-[#B10100] hover:bg-[#810100] text-white"
                  disabled={brandData.platforms.length === 0 || analyzing}
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Menganalisis...
                    </>
                  ) : (
                    <>
                      Mulai Analisis <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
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

