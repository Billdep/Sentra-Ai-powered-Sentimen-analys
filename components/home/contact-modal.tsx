"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, CheckCircle2, Mail, Send, ShieldCheck, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SentraLogo } from "@/components/sentra-logo"

interface ContactModalProps {
  open: boolean
  defaultPlan?: string
  onClose: () => void
}

const PLAN_OPTIONS = [
  "Lite (IDR 1.5M / month)",
  "Pro (IDR 5M / month)",
  "Enterprise (IDR 10M / month)",
  "Custom / Consultation",
]

let supportsDisplayTransitionCache: boolean | undefined

function canTransitionDisplay(): boolean {
  if (supportsDisplayTransitionCache !== undefined) return supportsDisplayTransitionCache
  if (typeof window === "undefined" || !window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
    return false
  }
  const probe = document.createElement("div")
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;"
  document.body.appendChild(probe)
  getComputedStyle(probe).display
  probe.style.display = "none"
  supportsDisplayTransitionCache = getComputedStyle(probe).display === "block"
  probe.remove()
  return supportsDisplayTransitionCache
}

function supportsTopLayerExit(): boolean {
  return typeof window !== "undefined" && Boolean(window.CSS?.supports?.("overlay", "auto")) && canTransitionDisplay()
}

async function closeTopLayerDialog(dialog: HTMLDialogElement) {
  if (!dialog.open) return

  if (!supportsTopLayerExit()) {
    dialog.setAttribute("data-closing", "")
    const animations = dialog.getAnimations({ subtree: true })
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ])
    }
    if (!dialog.hasAttribute("data-closing")) return
    dialog.removeAttribute("data-closing")
  }

  if (dialog.open) {
    dialog.close()
  }
}

export function ContactModal({ open, defaultPlan = "Pro (IDR 5M / month)", onClose }: ContactModalProps) {
  const router = useRouter()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const isClosingRef = useRef(false)

  const [name, setName] = useState("")
  const [company, setCompany] = useState("")
  const [contact, setContact] = useState("")
  const [plan, setPlan] = useState(defaultPlan)
  const [message, setMessage] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    if (open) {
      setPlan(defaultPlan)
      setError(null)
    }
  }, [open, defaultPlan])

  const handleClose = useCallback(async () => {
    const dialog = dialogRef.current
    if (!dialog || isClosingRef.current) return
    isClosingRef.current = true
    try {
      await closeTopLayerDialog(dialog)
      onClose()
    } finally {
      isClosingRef.current = false
    }
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) {
      dialog.removeAttribute("data-closing")
      dialog.showModal()
    } else if (!open && dialog.open && !isClosingRef.current) {
      void closeTopLayerDialog(dialog)
    }
  }, [open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const onCancel = (event: Event) => {
      event.preventDefault()
      void handleClose()
    }

    dialog.addEventListener("cancel", onCancel)
    return () => dialog.removeEventListener("cancel", onCancel)
  }, [handleClose])

  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) {
      void handleClose()
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || !company.trim() || !contact.trim()) {
      setError("Please fill in your name, brand/company, and email or WhatsApp contact.")
      return
    }
    setError(null)
    setSubmitted(true)
  }

  const handleResetAndClose = () => {
    setSubmitted(false)
    setName("")
    setCompany("")
    setContact("")
    setMessage("")
    setError(null)
    void handleClose()
  }

  return (
    <dialog
      ref={dialogRef}
      onClick={handleBackdropClick}
      aria-labelledby="sentra-contact-title"
      className="sentra-dialog m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-[#151B2B] dark:text-slate-50"
    >
      <div className="p-6 sm:p-7">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-700/80">
          <div>
            <SentraLogo size="sm" showSubBadge={false} className="mb-2" />
            <h2 id="sentra-contact-title" className="text-xl font-bold text-slate-900 dark:text-white">
              Schedule a Live Consultation
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Connect with our team to tailor crisis monitoring for your brand.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleClose()}
            aria-label="Close modal"
            className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-700 transition-colors hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B10100] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-6 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Request Received</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              Thank you, <span className="font-semibold text-slate-900 dark:text-white">{name}</span>. Our team will reach
              out via <span className="font-semibold text-slate-900 dark:text-white">{contact}</span> regarding{" "}
              <span className="font-semibold text-[#990000] dark:text-red-300">{plan}</span>.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Button
                type="button"
                onClick={() => {
                  handleResetAndClose()
                  router.push("/setup")
                }}
                className="bg-[#B10100] text-white hover:bg-[#8C0100] dark:bg-[#C81E1E] dark:hover:bg-[#A81616]"
              >
                Try Interactive Demo
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleResetAndClose}
                className="border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                Close
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
              >
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Full Name *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rina Wijaya"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-slate-600 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
                />
              </div>

              <div>
                <label htmlFor="contact-company" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Brand / Company *
                </label>
                <input
                  id="contact-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Roxvest Media"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-slate-600 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-email" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Email or WhatsApp *
                </label>
                <input
                  id="contact-email"
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="name@company.com / +62..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-slate-600 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
                />
              </div>

              <div>
                <label htmlFor="contact-plan" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Interested Plan
                </label>
                <select
                  id="contact-plan"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                >
                  {PLAN_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="contact-message" className="mb-1.5 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                Monitoring Needs
              </label>
              <textarea
                id="contact-message"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us which platforms or crisis workflows you want to monitor..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#B10100] focus:outline-none focus:ring-2 focus:ring-[#B10100]/25 dark:border-slate-600 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
              />
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 dark:border-slate-700/80 sm:flex-row sm:items-center sm:justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Response within 1 business day
              </span>

              <div className="flex gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleClose()}
                  className="border-slate-300 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-[#B10100] text-white hover:bg-[#8C0100] dark:bg-[#C81E1E] dark:hover:bg-[#A81616]"
                >
                  <Send className="h-4 w-4" />
                  Send Request
                </Button>
              </div>
            </div>
          </form>
        )}

        <div className="mt-4 flex items-center justify-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <Mail className="h-3.5 w-3.5" />
          <span>Direct sales inquiry: sales@roxvest.com</span>
        </div>
      </div>
    </dialog>
  )
}
