"use client"

import { useEffect, useId, useRef, useState, type CSSProperties } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Eye,
  Menu,
  MessageCircle,
  Play,
  X,
} from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import { PlatformIcon } from "@/components/dashboard/PlatformIcon"
import { Reveal } from "@/components/home/reveal"
import { ContactModal } from "@/components/home/contact-modal"

const FEATURES = [
  {
    title: "Multi-Platform Real Scraping",
    description:
      "Direct ingestion from YouTube, Google Maps, Instagram, and X with zero synthetic or dummy data.",
  },
  {
    title: "Negative Spike Detection",
    description:
      "Automated anomaly detection flags sudden surges in negative velocity across outlets and channels.",
  },
  {
    title: "8-Category Crisis Classification",
    description:
      "Hybrid SVM+LLM sorts comments into Service, Delivery, Product Quality, Pricing, and 4 other buckets.",
  },
  {
    title: "Context-Aware AI Assistant & Replies",
    description:
      "Draft Empathetic, Formal, or Friendly Bahasa Indonesia customer responses grounded in run evidence.",
  },
  {
    title: "Before/After Action Tracker",
    description:
      "Turn AI recommendations into checklists and verify complaint drops on your next re-analysis run.",
  },
  {
    title: "Instant WhatsApp/Email Alerts",
    description:
      "Route High-severity PR alerts directly to brand leads and store managers the moment a spike hits.",
  },
] as const

const TARGET_USERS = [
  {
    title: "Consumer Brands & UMKM",
    description: "Monitor F&B outlets, retail chains, and D2C launches.",
  },
  {
    title: "PR Agencies",
    description: "Deliver executive sentiment reports and crisis playbooks for clients.",
  },
  {
    title: "Public Figures",
    description: "Track audience reception across YouTube, Instagram, and X threads.",
  },
  {
    title: "Government & Institutions",
    description: "Measure public service feedback with transparent audit trails.",
  },
] as const

const PRICING = [
  {
    name: "Lite",
    price: "IDR 1.5M",
    modalValue: "Lite (IDR 1.5M / month)",
    cta: "Choose Lite",
    featured: false,
    action: "setup" as const,
    features: ["1 Brand • Up to 3 real sources", "Local SVM & IndoBERT engine", "Email spike alerts"],
  },
  {
    name: "Pro",
    price: "IDR 5M",
    modalValue: "Pro (IDR 5M / month)",
    cta: "Start Pro Trial",
    featured: true,
    action: "setup" as const,
    features: [
      "5 Brands • Unlimited real sources",
      "Hybrid SVM+LLM & Ask SENTRA AI",
      "WhatsApp & Email instant alerts",
    ],
  },
  {
    name: "Enterprise",
    price: "IDR 10M",
    modalValue: "Enterprise (IDR 10M / month)",
    cta: "Contact Sales",
    featured: false,
    action: "contact" as const,
    features: ["Unlimited brands & agency seats", "Dedicated API & custom SLA", "White-label PDF & CSV exports"],
  },
] as const

function SentraShieldMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
  )
}

export default function Page() {
  const router = useRouter()
  const gradUid = useId().replace(/:/g, "")
  const heroSpikeGradId = `heroSpikeGrad-${gradUid}`

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileMenuClosing, setMobileMenuClosing] = useState(false)
  const [contactModalOpen, setContactModalOpen] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState("Pro (IDR 5M / month)")
  const mobileMenuRef = useRef<HTMLDivElement>(null)

  const openContactModal = (plan = "Pro (IDR 5M / month)") => {
    setSelectedPlan(plan)
    setContactModalOpen(true)
  }

  const closeMobileMenu = () => {
    if (!mobileMenuOpen) return
    if (!mobileMenuRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMobileMenuOpen(false)
      setMobileMenuClosing(false)
      return
    }
    setMobileMenuClosing(true)
    window.setTimeout(() => {
      setMobileMenuOpen(false)
      setMobileMenuClosing(false)
    }, 200)
  }

  const toggleMobileMenu = () => {
    if (mobileMenuOpen) {
      closeMobileMenu()
    } else {
      setMobileMenuClosing(false)
      setMobileMenuOpen(true)
    }
  }

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 768 && mobileMenuOpen) {
        setMobileMenuOpen(false)
        setMobileMenuClosing(false)
      }
    }
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [mobileMenuOpen])

  const heroDelay = (ms: number): CSSProperties => ({ "--pop-delay": `${ms}ms` }) as CSSProperties

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] antialiased selection:bg-[#FEF2F2] selection:text-[#B10100] dark:bg-[#0B0F17] dark:text-[#F8FAFC]">
      {/* 1. Sticky Glassmorphic Navbar (64px) */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/85 backdrop-blur-md dark:border-[#1E293B] dark:bg-[#111827]/85">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-6 sm:px-8">
          {/* Left: Logo */}
          <a href="#top" className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#B10100] text-white shadow-sm">
              <SentraShieldMark />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">SENTRA</span>
              <span className="rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold text-[#38485D] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
                by Roxvest
              </span>
            </div>
          </a>

          {/* Center: Nav Links */}
          <nav aria-label="Primary" className="hidden items-center gap-6 md:flex">
            <a
              href="#features"
              className="text-[13px] font-medium text-[#64748B] transition-colors hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="text-[13px] font-medium text-[#64748B] transition-colors hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
            >
              How It Works
            </a>
            <a
              href="#use-cases"
              className="text-[13px] font-medium text-[#64748B] transition-colors hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
            >
              Use Cases
            </a>
            <a
              href="#pricing"
              className="text-[13px] font-medium text-[#64748B] transition-colors hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
            >
              Pricing
            </a>
          </nav>

          {/* Right: Theme Toggle, Dashboard Link, Start Free Setup CTA */}
          <div className="flex items-center gap-2">
            <ThemeToggle className="h-9 w-9 border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F8FAFC]" />

            <Link
              href="/dashboard"
              className="hidden rounded-lg px-3 py-2 text-[13px] font-medium text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F8FAFC] sm:inline-flex"
            >
              Dashboard
            </Link>

            <Link
              href="/setup"
              className="hidden items-center justify-center rounded-lg bg-[#B10100] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#510100] dark:bg-[#C81E1E] dark:hover:bg-[#A81616] md:inline-flex"
            >
              Start Free Setup
            </Link>

            <button
              type="button"
              onClick={toggleMobileMenu}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F8FAFC] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <div
          ref={mobileMenuRef}
          hidden={!mobileMenuOpen}
          data-closing={mobileMenuClosing ? "" : undefined}
          className="sentra-mobile-menu border-t border-[#E2E8F0] bg-white px-6 py-4 shadow-lg dark:border-[#1E293B] dark:bg-[#111827] md:hidden"
        >
          <div className="flex flex-col gap-2.5">
            <a href="#features" onClick={closeMobileMenu} className="py-1.5 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
              Features
            </a>
            <a href="#how-it-works" onClick={closeMobileMenu} className="py-1.5 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
              How It Works
            </a>
            <a href="#use-cases" onClick={closeMobileMenu} className="py-1.5 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
              Use Cases
            </a>
            <a href="#pricing" onClick={closeMobileMenu} className="py-1.5 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]">
              Pricing
            </a>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Link
                href="/dashboard"
                onClick={closeMobileMenu}
                className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-center text-xs font-semibold text-[#0F172A] dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
              >
                Dashboard
              </Link>
              <Link
                href="/setup"
                onClick={closeMobileMenu}
                className="rounded-lg bg-[#B10100] px-3 py-2 text-center text-xs font-semibold text-white"
              >
                Start Free Setup
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 2. Hero Section (2-Column 6:6 Split) */}
        <section
          aria-label="Hero"
          className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-8 px-6 py-12 sm:px-8 lg:grid-cols-12 lg:py-16"
        >
          {/* Left Column (6 cols) */}
          <div className="flex flex-col items-start gap-5 lg:col-span-6">
            <span
              style={heroDelay(0)}
              className="sentra-hero-pop inline-flex items-center gap-1.5 rounded-full border border-[#FFDAD4] bg-[#FEF2F2] px-3 py-1 text-xs font-medium text-[#B10100] dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
            >
              Built for Bahasa Indonesia Slang &amp; Sarcasm
            </span>

            <h1
              style={heroDelay(80)}
              className="sentra-hero-pop text-balance text-[30px] font-bold leading-[36px] tracking-[-0.03em] text-[#0F172A] dark:text-[#F8FAFC] sm:text-[36px] sm:leading-[42px]"
            >
              Detect PR Crises Before They Go Viral.
            </h1>

            <p
              style={heroDelay(150)}
              className="sentra-hero-pop max-w-xl text-pretty text-sm leading-[21px] text-[#64748B] dark:text-[#94A3B8]"
            >
              Real-time sentiment intelligence across YouTube, Google Maps, Instagram, and X. Catch negative complaint
              spikes early, classify root causes with Hybrid SVM+LLM, and deploy AI-drafted PR responses before
              escalation.
            </p>

            {/* Dual CTAs */}
            <div style={heroDelay(220)} className="sentra-hero-pop flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => router.push("/setup")}
                className="inline-flex items-center gap-2 rounded-lg bg-[#B10100] px-5 py-3 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#510100] dark:bg-[#C81E1E] dark:hover:bg-[#A81616]"
              >
                <span>Launch Brand Monitor</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => openContactModal()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-5 py-3 text-[13px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-[#1E293B]"
              >
                <Play className="h-4 w-4 text-[#B10100] dark:text-red-400" aria-hidden="true" />
                <span>Watch Demo</span>
              </button>
            </div>

            {/* Live Sources Trust Micro-Badges */}
            <div style={heroDelay(290)} className="sentra-hero-pop flex flex-wrap items-center gap-3 pt-2">
              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Live Sources:</span>
              {(["youtube", "google", "instagram", "x"] as const).map((plat, idx) => (
                <div key={plat} className="inline-flex items-center gap-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                    <PlatformIcon platform={plat} />
                    <span>
                      {plat === "youtube"
                        ? "YouTube"
                        : plat === "google"
                        ? "Google Maps"
                        : plat === "instagram"
                        ? "Instagram"
                        : "X"}
                    </span>
                  </div>
                  {idx < 3 && <span className="text-[#CBD5E1] dark:text-[#334155]">•</span>}
                </div>
              ))}
            </div>
          </div>

          {/* Right Column (6 cols): Dark-Slate Dashboard Preview Card */}
          <div style={heroDelay(160)} className="sentra-hero-pop relative lg:col-span-6">
            <div className="sentra-card-pop flex flex-col gap-4 rounded-[18px] border border-[#1E293B] bg-[#111827] p-6 text-[#F8FAFC] shadow-xl">
              {/* Mockup Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#E23121]" />
                  <span className="text-[13px] font-semibold text-[#F8FAFC]">Negative Spike Trend</span>
                  <span className="rounded-full bg-[#1E293B] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#FFDAD4] tabular-nums">
                    +310%
                  </span>
                </div>
                <span className="rounded-full border border-[#1E293B] bg-[#1E293B] px-3 py-0.5 font-mono text-[11px] font-medium text-[#10B981] tabular-nums">
                  Health Score: 78/100
                </span>
              </div>

              {/* Crimson Gradient Area Chart with Glowing Peak Beacon Dot */}
              <div className="w-full">
                <svg
                  viewBox="0 0 520 190"
                  className="h-auto w-full overflow-visible"
                  role="img"
                  aria-label="Negative spike detection chart"
                >
                  <defs>
                    <linearGradient id={heroSpikeGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E23121" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#E23121" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <g stroke="#1E293B" strokeDasharray="4 4" strokeWidth="1">
                    <line x1="10" y1="30" x2="510" y2="30" />
                    <line x1="10" y1="80" x2="510" y2="80" />
                    <line x1="10" y1="130" x2="510" y2="130" />
                    <line x1="10" y1="170" x2="510" y2="170" />
                  </g>
                  <path
                    d="M15 152 C70 148, 120 146, 170 140 C220 134, 260 124, 305 112 C345 100, 380 42, 415 36 C450 32, 480 68, 505 78 L505 170 L15 170 Z"
                    fill={`url(#${heroSpikeGradId})`}
                  />
                  <path
                    d="M15 152 C70 148, 120 146, 170 140 C220 134, 260 124, 305 112 C345 100, 380 42, 415 36 C450 32, 480 68, 505 78"
                    fill="none"
                    stroke="#E23121"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle cx="415" cy="36" r="11" fill="#E23121" fillOpacity="0.24" />
                  <circle cx="415" cy="36" r="5" fill="#E23121" stroke="#FFFFFF" strokeWidth="2" />
                </svg>
              </div>

              {/* Floating AI PR Alert Detected Card */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#1E293B] bg-[#0B0F17] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1E293B] text-[#E23121]">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-semibold text-[#F8FAFC]">AI PR Alert Detected</span>
                    <span className="text-xs text-[#94A3B8]">Service &amp; CS spike on Google Maps • Reply ready</span>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#1E293B] px-2.5 py-1 font-mono text-[11px] font-medium text-[#FFDAD4]">
                  HYBRID AI
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Problem vs Solution 3-Column Bento Strip + Closed-Loop Flow */}
        <section
          id="how-it-works"
          aria-label="Problem versus Solution"
          className="mx-auto flex max-w-[1280px] flex-col gap-5 px-6 py-8 sm:px-8"
        >
          <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-3">
            <Reveal delay={0}>
              <article className="sentra-card-pop flex h-full flex-col gap-2.5 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Too Late to Respond</h2>
                <p className="text-[13px] leading-[19px] text-[#64748B] dark:text-[#94A3B8]">
                  Manual social media checks miss early complaint clusters until they trend across X and TikTok.
                </p>
              </article>
            </Reveal>

            <Reveal delay={90}>
              <article className="sentra-card-pop flex h-full flex-col gap-2.5 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#92400E] dark:bg-amber-950/60 dark:text-amber-300">
                  <Eye className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Hidden Rising Complaints</h2>
                <p className="text-[13px] leading-[19px] text-[#64748B] dark:text-[#94A3B8]">
                  Generic English NLP tools misread Bahasa Indonesia slang, sarcasm, and local outlet reviews.
                </p>
              </article>
            </Reveal>

            <Reveal delay={180}>
              <article className="sentra-card-pop flex h-full flex-col gap-2.5 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B10100] dark:bg-red-950/60 dark:text-red-300">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Escalated Miscommunication</h2>
                <p className="text-[13px] leading-[19px] text-[#64748B] dark:text-[#94A3B8]">
                  Without a closed-loop tracker, PR teams never measure whether operational fixes reduced negative
                  sentiment.
                </p>
              </article>
            </Reveal>
          </div>

          {/* Closed-Loop Solution Flow */}
          <Reveal delay={100}>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#B10100] dark:bg-red-950/60 dark:text-red-300">
                  SENTRA CLOSED-LOOP
                </span>
                <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  End-to-end PR crisis resolution
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-[13px] font-semibold text-[#0F172A] dark:bg-[#1E293B] dark:text-[#F8FAFC]">
                  1. Monitor
                </span>
                <ArrowRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-[13px] font-semibold text-[#0F172A] dark:bg-[#1E293B] dark:text-[#F8FAFC]">
                  2. Detect
                </span>
                <ArrowRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                <span className="rounded-full bg-[#FEF2F2] px-3 py-1 text-[13px] font-semibold text-[#B10100] dark:bg-red-950/60 dark:text-red-300">
                  3. Act
                </span>
                <ArrowRight className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                <span className="rounded-full bg-[#ECFDF5] px-3 py-1 text-[13px] font-semibold text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300">
                  4. Measure
                </span>
              </div>
            </div>
          </Reveal>
        </section>

        {/* 4. 6-Card Bento Features Grid */}
        <section
          id="features"
          aria-label="Platform features"
          className="mx-auto flex max-w-[1280px] flex-col gap-5 px-6 py-8 sm:px-8"
        >
          <Reveal>
            <header className="flex flex-col gap-1">
              <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F8FAFC]">
                Built for High-Signal Brand Intelligence
              </h2>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                Six core capabilities engineered for Indonesian customer feedback and rapid PR response.
              </p>
            </header>
          </Reveal>

          <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat, idx) => (
              <Reveal key={feat.title} delay={idx * 70}>
                <article className="sentra-card-pop flex h-full flex-col gap-2 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                  <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">{feat.title}</h3>
                  <p className="text-[13px] leading-[19px] text-[#64748B] dark:text-[#94A3B8]">{feat.description}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 5. Target Users Row (4 Cards) */}
        <section
          id="use-cases"
          aria-label="Target users"
          className="mx-auto flex max-w-[1280px] flex-col gap-5 px-6 py-8 sm:px-8"
        >
          <Reveal>
            <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F8FAFC]">
              Who Runs on SENTRA
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-4">
            {TARGET_USERS.map((item, idx) => (
              <Reveal key={item.title} delay={idx * 80}>
                <article className="sentra-card-pop flex h-full flex-col gap-1.5 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                  <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">{item.title}</h3>
                  <p className="text-[13px] leading-[19px] text-[#64748B] dark:text-[#94A3B8]">{item.description}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 6. Pricing Section (3 Clean Cards) */}
        <section
          id="pricing"
          aria-label="Pricing plans"
          className="mx-auto flex max-w-[1280px] flex-col gap-6 px-6 py-12 sm:px-8"
        >
          <Reveal>
            <header className="flex flex-col items-center gap-1 text-center">
              <h2 className="text-2xl font-bold tracking-[-0.02em] text-[#0F172A] dark:text-[#F8FAFC]">
                Transparent IDR Pricing
              </h2>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                Start monitoring real customer sentiment in minutes.
              </p>
            </header>
          </Reveal>

          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-3">
            {PRICING.map((plan, idx) => (
              <Reveal key={plan.name} delay={idx * 90}>
                <article
                  className={`sentra-card-pop flex h-full flex-col justify-between gap-6 rounded-[14px] border border-[#E2E8F0] bg-white p-6 dark:border-[#1E293B] dark:bg-[#111827] ${
                    plan.featured ? "border-t-4 border-t-[#B10100] shadow-md dark:border-t-[#E23121]" : "shadow-sm"
                  }`}
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">{plan.name}</h3>
                      {plan.featured && (
                        <span className="rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#B10100] dark:bg-red-950/60 dark:text-red-300">
                          Most Popular
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-[#0F172A] tabular-nums dark:text-[#F8FAFC]">
                        {plan.price}
                      </span>
                      <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">/mo</span>
                    </div>

                    <ul className="flex flex-col gap-2.5 pt-2">
                      {plan.features.map((feat) => (
                        <li
                          key={feat}
                          className="flex items-center gap-2 text-[13px] text-[#0F172A] dark:text-[#F8FAFC]"
                        >
                          <Check className="h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      plan.action === "contact" ? openContactModal(plan.modalValue) : router.push("/setup")
                    }
                    className={
                      plan.featured
                        ? "w-full rounded-lg bg-[#B10100] px-4 py-2.5 text-center text-[13px] font-medium text-white transition-colors hover:bg-[#510100] dark:bg-[#C81E1E] dark:hover:bg-[#A81616]"
                        : "w-full rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-center text-[13px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-[#1E293B]"
                    }
                  >
                    {plan.cta}
                  </button>
                </article>
              </Reveal>
            ))}
          </div>
        </section>
      </main>

      {/* 7. Clean Dark Footer */}
      <footer className="border-t border-[#1E293B] bg-[#0B0F17] px-6 py-6 text-[#F8FAFC] sm:px-8">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#B10100] text-white">
              <SentraShieldMark className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-[#F8FAFC]">SENTRA by Roxvest</span>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center gap-5">
            <a href="#features" className="text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F8FAFC]">
              Features
            </a>
            <a
              href="#how-it-works"
              className="text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
            >
              How It Works
            </a>
            <a href="#pricing" className="text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F8FAFC]">
              Pricing
            </a>
            <button
              type="button"
              onClick={() => openContactModal()}
              className="text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
            >
              Contact
            </button>
          </nav>

          <span className="text-xs text-[#94A3B8]">&copy; 2026 SENTRA by Roxvest</span>
        </div>
      </footer>

      <ContactModal open={contactModalOpen} defaultPlan={selectedPlan} onClose={() => setContactModalOpen(false)} />
    </div>
  )
}
