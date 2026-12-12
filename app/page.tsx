"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  Menu,
  X,
  Check,
  ArrowRight,
  Radar,
  Languages,
  BellRing,
  Sparkles,
  Activity,
  ShieldAlert,
  MessageSquareReply,
  FileBarChart,
  SlidersHorizontal,
  Clock,
  EyeOff,
  Megaphone,
  Building2,
  Landmark,
  Star,
  Briefcase,
  Link2,
  Cpu,
  Send,
  TrendingDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { SentraLogo } from "@/components/brand/logo"
import { PlatformIcon } from "@/components/brand/platform-icon"
import { cn } from "@/lib/utils"

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#about", label: "About" },
]

const PROBLEMS = [
  {
    icon: Clock,
    title: "Too late to respond",
    desc: "By the time you notice the crisis, it has already spread across multiple platforms and gained momentum.",
  },
  {
    icon: EyeOff,
    title: "Rising issues go unseen",
    desc: "Small complaints escalate quickly. SENTRA identifies these patterns before they become a crisis.",
  },
  {
    icon: Megaphone,
    title: "Miscommunication worsens impact",
    desc: "Without proper context, a response can make things worse. We give your team the full picture first.",
  },
]

const FEATURES = [
  {
    icon: Radar,
    title: "Multi-platform monitoring",
    desc: "Track real conversations across YouTube, Instagram, X and Google Maps reviews from one place.",
  },
  {
    icon: Activity,
    title: "Spike detection",
    desc: "Compare every analysis session and get notified when negative sentiment suddenly climbs.",
  },
  {
    icon: ShieldAlert,
    title: "Crisis classification",
    desc: "Automatically clusters complaints into issues — delivery, service, product quality and more.",
  },
  {
    icon: MessageSquareReply,
    title: "AI response drafts",
    desc: "Context-aware official replies and PR strategy grounded in your brand values and positioning.",
  },
  {
    icon: FileBarChart,
    title: "Report exports",
    desc: "One-click CSV, PDF and text reports ready for stakeholders and documentation.",
  },
  {
    icon: SlidersHorizontal,
    title: "Alert thresholds",
    desc: "Set your own negative-sentiment threshold and route alerts to Webhook, WhatsApp or Email.",
  },
]

const STEPS = [
  {
    icon: Link2,
    title: "Connect your sources",
    desc: "Add your brand profile and paste links to the YouTube videos, Instagram posts, X accounts or Maps listings you care about.",
  },
  {
    icon: Cpu,
    title: "AI analyzes sentiment",
    desc: "Choose Hybrid (SVM + LLM), IndoBERT or local SVM. Comments are cleaned and classified in Bahasa Indonesia.",
  },
  {
    icon: Send,
    title: "Respond with confidence",
    desc: "Review crisis clusters, get AI-drafted responses and push alerts to your team before issues escalate.",
  },
]

const AUDIENCES = [
  { icon: Building2, title: "Consumer Brands", desc: "Protect brand reputation from emerging crises." },
  { icon: Landmark, title: "Government", desc: "Monitor public sentiment and emerging issues." },
  { icon: Star, title: "Public Figures", desc: "Stay ahead of trending conversations about you." },
  { icon: Briefcase, title: "PR Consultants", desc: "Offer cutting-edge crisis detection to clients." },
]

const PLANS = [
  {
    name: "Lite",
    price: "1.5M",
    desc: "For small teams starting to listen.",
    features: ["1 keyword group", "1 platform", "Weekly alerts", "Basic AI summaries"],
    highlighted: false,
  },
  {
    name: "Pro",
    price: "5M",
    desc: "For brands that need to react in real time.",
    features: ["All platforms", "Real-time WhatsApp / Email alerts", "AI summary & suggested replies", "Monthly crisis report"],
    highlighted: true,
  },
  {
    name: "Enterprise",
    price: "10M",
    desc: "For organizations with complex risk.",
    features: ["Unlimited keyword groups", "API + media pipelines", "SLA support", "Dedicated analyst support"],
    highlighted: false,
  },
]

export default function Page() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* ------------------------------------------------------------ */}
      {/* Navigation                                                   */}
      {/* ------------------------------------------------------------ */}
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-300",
          scrolled || mobileMenuOpen
            ? "border-b border-slate-200/70 bg-white/80 backdrop-blur-xl"
            : "border-b border-transparent bg-transparent"
        )}
      >
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link href="/" aria-label="SENTRA home">
            <SentraLogo inverted={!scrolled && !mobileMenuOpen} />
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                  scrolled ? "text-slate-600 hover:bg-slate-100 hover:text-slate-900" : "text-white/70 hover:text-white"
                )}
              >
                {l.label}
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <a
              href="#contact"
              className={cn(
                "rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                scrolled ? "text-slate-700 hover:text-slate-900" : "text-white/80 hover:text-white"
              )}
            >
              Contact sales
            </a>
            <Button asChild className="h-9 rounded-lg bg-brand-600 px-4 text-white shadow-sm hover:bg-brand-700">
              <Link href="/setup">
                Try demo <ArrowRight />
              </Link>
            </Button>
          </div>

          <button
            className={cn(
              "rounded-lg p-2 md:hidden",
              scrolled || mobileMenuOpen ? "text-slate-900" : "text-white"
            )}
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-6 pb-6 pt-2 md:hidden">
            <div className="flex flex-col">
              {NAV_LINKS.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="border-b border-slate-100 py-3 text-sm font-medium text-slate-700"
                >
                  {l.label}
                </a>
              ))}
              <Button asChild className="mt-4 bg-brand-600 text-white hover:bg-brand-700">
                <Link href="/setup">Try demo</Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* ------------------------------------------------------------ */}
      {/* Hero                                                         */}
      {/* ------------------------------------------------------------ */}
      <section className="relative overflow-hidden bg-slate-950 pb-24 pt-32 text-white md:pb-32 md:pt-40">
        <div className="bg-grid-dark mask-radial pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-brand-600/30 blur-[120px]" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-[300px] w-[500px] rounded-full bg-brand-900/40 blur-[100px]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-6 lg:grid-cols-[1.05fr_1fr]">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-3 text-xs font-medium text-white/80 backdrop-blur">
              <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                New
              </span>
              IndoBERT engine for Bahasa Indonesia
            </span>

            <h1 className="mt-6 text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Detect fast.{" "}
              <span className="bg-gradient-to-r from-brand-300 via-brand-400 to-brand-500 bg-clip-text text-transparent">
                Respond right.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
              SENTRA monitors digital conversations in real time, detects negative sentiment spikes, and guides your team
              with AI-powered crisis insights — built for the Indonesian market.
            </p>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="h-12 rounded-xl bg-brand-600 px-6 text-base text-white shadow-[0_8px_30px_-6px_rgba(177,1,0,0.7)] hover:bg-brand-500"
              >
                <Link href="/setup">
                  Start free demo <ArrowRight />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 rounded-xl border-white/15 bg-white/5 px-6 text-base text-white hover:bg-white/10 hover:text-white"
              >
                <a href="#how-it-works">See how it works</a>
              </Button>
            </div>

            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
              {[
                { k: "3", v: "AI engines" },
                { k: "4", v: "Live platforms" },
                { k: "< 1 min", v: "Time to insight" },
              ].map((s) => (
                <div key={s.v}>
                  <dt className="text-2xl font-bold tracking-tight text-white">{s.k}</dt>
                  <dd className="mt-1 text-sm text-slate-400">{s.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Product preview */}
          <HeroPreview />
        </div>
      </section>

      {/* Platforms strip */}
      <section className="border-b border-slate-100 bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-6 md:flex-row md:justify-between">
          <p className="text-sm font-medium text-slate-500">Listening to real conversations on</p>
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {["youtube", "instagram", "twitter", "google"].map((p) => (
              <div key={p} className="flex items-center gap-2.5 text-slate-500 transition-colors hover:text-slate-900">
                <PlatformIcon platform={p} size="md" className="h-5 w-5" />
                <span className="text-sm font-semibold">
                  {p === "twitter" ? "X (Twitter)" : p === "google" ? "Google Maps" : p.charAt(0).toUpperCase() + p.slice(1)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* About / pillars                                              */}
      {/* ------------------------------------------------------------ */}
      <section id="about" className="py-24">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading
            eyebrow="About SENTRA"
            title="Your early-warning system for brand reputation"
            desc="An AI command center that turns noisy public conversations into clear, actionable signals."
          />
          <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Radar, title: "Real-time monitoring", desc: "Across social media & review platforms." },
              { icon: Languages, title: "Local sentiment AI", desc: "Trained on Bahasa Indonesia, slang and dialects." },
              { icon: BellRing, title: "Instant alerts", desc: "Via WhatsApp, Webhook & Email notifications." },
              { icon: Sparkles, title: "AI summaries", desc: "Crisis classification and recommendations." },
            ].map((item) => (
              <div key={item.title} className="bg-white p-8">
                <IconBadge icon={item.icon} />
                <h3 className="mt-5 font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Problems                                                     */}
      {/* ------------------------------------------------------------ */}
      <section className="bg-slate-50 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading
            eyebrow="The problem"
            title="Reputation crises move faster than your team"
            desc="Most brands discover a crisis only after it trends. These are the gaps SENTRA closes."
          />
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {PROBLEMS.map((p, i) => (
              <div
                key={p.title}
                className="group relative rounded-2xl border border-slate-200 bg-white p-8 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-200/60"
              >
                <span className="absolute right-6 top-6 font-mono text-xs font-semibold text-slate-300">0{i + 1}</span>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                  <p.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-6 text-lg font-semibold text-slate-900">{p.title}</h3>
                <p className="mt-2 leading-relaxed text-slate-500">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Features                                                     */}
      {/* ------------------------------------------------------------ */}
      <section id="features" className="py-24">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading
            eyebrow="Key features"
            title="Everything you need to stay ahead of a crisis"
            desc="From data collection to the final press statement — in one focused workflow."
          />
          <div className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-5">
                <IconBadge icon={f.icon} />
                <div>
                  <h3 className="font-semibold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* How it works                                                 */}
      {/* ------------------------------------------------------------ */}
      <section id="how-it-works" className="relative overflow-hidden bg-slate-950 py-24 text-white">
        <div className="bg-grid-dark mask-radial pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-7xl px-6">
          <SectionHeading
            dark
            eyebrow="How it works"
            title="From raw comments to a clear action plan"
            desc="Three steps. No data science team required."
          />
          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="relative rounded-2xl border border-white/10 bg-white/[0.03] p-8 backdrop-blur">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white shadow-lg shadow-brand-900/50">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-sm text-white/30">Step {i + 1}</span>
                </div>
                <h3 className="mt-6 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Audiences                                                    */}
      {/* ------------------------------------------------------------ */}
      <section className="py-24">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading eyebrow="Who uses SENTRA" title="Built for teams that own public perception" />
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {AUDIENCES.map((a) => (
              <div
                key={a.title}
                className="rounded-2xl border border-slate-200 p-6 transition-colors hover:border-brand-200 hover:bg-brand-50/30"
              >
                <a.icon className="h-6 w-6 text-brand-600" />
                <h3 className="mt-4 font-semibold text-slate-900">{a.title}</h3>
                <p className="mt-1.5 text-sm text-slate-500">{a.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Pricing                                                      */}
      {/* ------------------------------------------------------------ */}
      <section id="pricing" className="bg-slate-50 py-24">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading
            eyebrow="Pricing"
            title="Plans for every scale of risk"
            desc="Simple monthly pricing in IDR. Start with the demo — no credit card required."
          />
          <div className="mx-auto mt-14 grid max-w-6xl items-stretch gap-6 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={cn(
                  "relative flex flex-col rounded-2xl p-8",
                  plan.highlighted
                    ? "bg-slate-950 text-white shadow-2xl shadow-slate-900/20 ring-1 ring-slate-900 lg:-my-4 lg:py-12"
                    : "border border-slate-200 bg-white"
                )}
              >
                {plan.highlighted && (
                  <span className="absolute -top-3 left-8 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white shadow">
                    Most popular
                  </span>
                )}
                <h3 className={cn("text-lg font-semibold", plan.highlighted ? "text-white" : "text-slate-900")}>
                  {plan.name}
                </h3>
                <p className={cn("mt-1 text-sm", plan.highlighted ? "text-slate-400" : "text-slate-500")}>{plan.desc}</p>
                <p className="mt-6 flex items-baseline gap-1">
                  <span className={cn("text-sm font-medium", plan.highlighted ? "text-slate-400" : "text-slate-500")}>IDR</span>
                  <span className="text-4xl font-bold tracking-tight">{plan.price}</span>
                  <span className={cn("text-sm", plan.highlighted ? "text-slate-400" : "text-slate-500")}>/month</span>
                </p>
                <ul className="mt-8 flex-1 space-y-3.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-3 text-sm">
                      <span
                        className={cn(
                          "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                          plan.highlighted ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-600"
                        )}
                      >
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      <span className={plan.highlighted ? "text-slate-200" : "text-slate-600"}>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  asChild
                  className={cn(
                    "mt-10 h-11 w-full rounded-xl",
                    plan.highlighted
                      ? "bg-brand-600 text-white hover:bg-brand-500"
                      : "border border-slate-200 bg-white text-slate-900 hover:bg-slate-50"
                  )}
                >
                  <Link href="/setup">Try demo</Link>
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* CTA                                                          */}
      {/* ------------------------------------------------------------ */}
      <section id="contact" className="py-24">
        <div className="mx-auto max-w-7xl px-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 px-8 py-16 text-center text-white sm:px-16">
            <div className="bg-grid-dark mask-radial pointer-events-none absolute inset-0" />
            <div className="relative">
              <h2 className="mx-auto max-w-2xl text-balance text-3xl font-bold tracking-tight sm:text-4xl">
                Know about the next crisis before it trends.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-lg text-white/70">
                Set up your brand in under two minutes and see real sentiment data from your own channels.
              </p>
              <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
                <Button asChild size="lg" className="h-12 rounded-xl bg-white px-6 text-base text-brand-700 hover:bg-white/90">
                  <Link href="/setup">
                    Start free demo <ArrowRight />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-xl border-white/25 bg-transparent px-6 text-base text-white hover:bg-white/10 hover:text-white"
                >
                  <a href="mailto:hello@roxvest.com">Contact sales</a>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ */}
      {/* Footer                                                       */}
      {/* ------------------------------------------------------------ */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <SentraLogo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-500">
              AI-powered sentiment monitoring and crisis detection for modern Indonesian brands.
            </p>
          </div>
          <FooterCol
            title="Product"
            links={[
              { href: "#features", label: "Features" },
              { href: "#pricing", label: "Pricing" },
              { href: "/setup", label: "Try demo" },
            ]}
          />
          <FooterCol
            title="Company"
            links={[
              { href: "#about", label: "About" },
              { href: "#contact", label: "Contact" },
            ]}
          />
        </div>
        <div className="border-t border-slate-100">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-6 py-6 text-sm text-slate-400 sm:flex-row">
            <p>&copy; {new Date().getFullYear()} SENTRA by Roxvest. All rights reserved.</p>
            <p>Made in Indonesia 🇮🇩</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                     */
/* ------------------------------------------------------------------ */

function SectionHeading({
  eyebrow,
  title,
  desc,
  dark = false,
}: {
  eyebrow: string
  title: string
  desc?: string
  dark?: boolean
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className={cn("eyebrow", dark && "text-brand-400")}>{eyebrow}</span>
      <h2
        className={cn(
          "mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl",
          dark ? "text-white" : "text-slate-900"
        )}
      >
        {title}
      </h2>
      {desc && <p className={cn("mt-4 text-lg", dark ? "text-slate-400" : "text-slate-500")}>{desc}</p>}
    </div>
  )
}

function IconBadge({ icon: Icon }: { icon: React.ComponentType<{ className?: string }> }) {
  return (
    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-brand-600 shadow-sm">
      <Icon className="h-5 w-5" />
    </span>
  )
}

function FooterCol({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      <ul className="mt-4 space-y-2.5">
        {links.map((l) => (
          <li key={l.label}>
            <a href={l.href} className="text-sm text-slate-500 transition-colors hover:text-slate-900">
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

function HeroPreview() {
  return (
    <div className="relative animate-fade-up [animation-delay:120ms]">
      <div className="absolute -inset-4 rounded-[28px] bg-gradient-to-b from-white/10 to-transparent blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 shadow-2xl backdrop-blur">
        {/* window chrome */}
        <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="ml-3 rounded-md bg-white/5 px-2.5 py-0.5 font-mono text-[11px] text-white/40">
            sentra.app/dashboard
          </span>
        </div>

        <div className="space-y-4 p-5">
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Alert level", value: "High", tone: "text-brand-400" },
              { label: "Mentions", value: "1,248", tone: "text-white" },
              { label: "Sentiment", value: "−42%", tone: "text-brand-400" },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-white/5 bg-white/[0.03] p-3">
                <p className="text-[11px] text-white/40">{k.label}</p>
                <p className={cn("mt-1 text-lg font-semibold tabular", k.tone)}>{k.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-white/5 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-white/60">Negative sentiment · last 24h</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-600/20 px-2 py-0.5 text-[10px] font-semibold text-brand-300">
                <TrendingDown className="h-3 w-3 rotate-180" /> Spike
              </span>
            </div>
            <svg viewBox="0 0 320 90" className="mt-3 h-24 w-full" preserveAspectRatio="none">
              <defs>
                <linearGradient id="heroArea" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#DB2B2B" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#DB2B2B" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 72 L30 68 L60 70 L90 62 L120 66 L150 58 L180 60 L210 44 L240 30 L270 18 L300 22 L320 12 L320 90 L0 90 Z"
                fill="url(#heroArea)"
              />
              <path
                d="M0 72 L30 68 L60 70 L90 62 L120 66 L150 58 L180 60 L210 44 L240 30 L270 18 L300 22 L320 12"
                fill="none"
                stroke="#F35F5F"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="320" cy="12" r="4" fill="#F35F5F" />
            </svg>
          </div>

          <div className="rounded-xl border border-brand-500/20 bg-brand-600/10 p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-300">
              <Sparkles className="h-3.5 w-3.5" /> AI recommendation
            </p>
            <p className="mt-2 text-sm leading-relaxed text-white/80">
              Negative spike detected around the product launch. Recommend an official statement from the PR team
              within 2 hours.
            </p>
          </div>
        </div>
      </div>

      {/* floating alert */}
      <div className="absolute -bottom-6 -left-6 hidden w-64 rounded-xl border border-slate-200 bg-white p-3.5 text-slate-900 shadow-2xl sm:block">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <BellRing className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-semibold">Crisis alert sent</p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
              Negative ratio crossed 25% on Instagram · WhatsApp
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
