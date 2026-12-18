/**
 * Ask SENTRA AI & Closed-Loop Action Tracker Workspace
 * Left 7 cols: Context-aware AI chat with Structured Response Cards (Grounded Evidence + Next Steps + Action Footer)
 * Right 5 cols: Before vs After Impact highlight card + Active Action Plan checklist + Completed Plan card
 */
"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  Check,
  ChevronRight,
  History,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react"
import type { SentraApiResponse } from "@/types/sentra"

interface StructuredAiCard {
  summary: string
  evidence: { label: string; badge: string; tone?: "negative" | "neutral" }[]
  steps: string[]
}

interface ChatMessage {
  id: string
  role: "assistant" | "user"
  content: string
  structured?: StructuredAiCard
}

interface ActionTask {
  id: string
  text: string
  done: boolean
}

interface Props {
  brandName: string
  brandIndustry?: string
  data: SentraApiResponse
  runsCount: number
  previousNegativeCount?: number | null
  initialPrompt?: string | null
  onClearInitialPrompt?: () => void
  onReAnalyze?: () => void
}

const QUICK_PROMPTS = [
  "Kenapa keluhan muncul?",
  "Apa prioritas perbaikan minggu ini?",
  "Buatkan draf balasan untuk keluhan utama",
]

function buildStructuredInsight(brandName: string, data: SentraApiResponse): StructuredAiCard {
  const negPct = Math.round(data.summary.negative_ratio * 100)
  const topCluster = data.crisis_history[0]
  const topIssue = topCluster?.issue || data.active_crisis_feed[0]?.title || "Customer Experience"
  const topMentions = topCluster?.mentions ?? data.summary.negative
  const platformsLabel =
    data.meta.platforms.length > 0
      ? data.meta.platforms.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" & ")
      : "platform terhubung"

  return {
    summary: `Isu "${topIssue}" menjadi perhatian utama untuk ${brandName} di ${platformsLabel}. Memprioritaskan perbaikan operasional dan respons empatik akan menjaga sentimen tetap stabil.`,
    evidence: [
      {
        label: `Klaster isu ${topIssue}`,
        badge: `${topMentions} mentions (${platformsLabel})`,
        tone: "neutral",
      },
      {
        label: "Proporsi sentimen negatif",
        badge: `Negatif ${negPct}% (${data.summary.negative} komen)`,
        tone: negPct >= 20 ? "negative" : "neutral",
      },
    ],
    steps: [
      `Audit akar masalah "${topIssue}" bersama tim operasional/CS hari ini.`,
      `Siapkan template balasan empatik Bahasa Indonesia untuk komentar yang masuk feed krisis.`,
      `Pantau pergeseran skor sentimen setelah perbaikan dengan tombol Re-Analyze.`,
    ],
  }
}

export function SentraAskAiWorkspace({
  brandName,
  data,
  runsCount,
  previousNegativeCount = null,
  initialPrompt,
  onClearInitialPrompt,
  onReAnalyze,
}: Props) {
  const topCluster = data.crisis_history[0]
  const topIssue = topCluster?.issue || data.active_crisis_feed[0]?.title || "General Overview"

  const [conversationId, setConversationId] = useState<string | undefined>(undefined)
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "initial-user",
      role: "user",
      content: `Kenapa keluhan ${topIssue} muncul pada sesi analisis terbaru, dan apa prioritas perbaikan ${brandName} minggu ini?`,
    },
    {
      id: "initial-ai",
      role: "assistant",
      content: "",
      structured: buildStructuredInsight(brandName, data),
    },
  ])
  const [inputValue, setInputValue] = useState("")
  const [sending, setSending] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  // Active Action Plan checklist persisted in localStorage per brand
  const storageKey = `sentra_action_plan_v2_${brandName.toLowerCase().replace(/\s+/g, "_")}`
  const [tasks, setTasks] = useState<ActionTask[]>([])
  const [newTaskText, setNewTaskText] = useState("")
  const [showAddTask, setShowAddTask] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTasks(parsed)
          return
        }
      }
    } catch {
      // ignore storage read error
    }

    const insight = buildStructuredInsight(brandName, data)
    setTasks([
      { id: "t-1", text: insight.steps[0], done: false },
      { id: "t-2", text: insight.steps[1], done: false },
      { id: "t-3", text: insight.steps[2], done: false },
      {
        id: "t-4",
        text: `Tindak lanjuti ulasan terkait ${topIssue} dengan balasan resmi`,
        done: false,
      },
    ])
  }, [storageKey, brandName, data, topIssue])

  useEffect(() => {
    if (tasks.length > 0) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(tasks))
      } catch {
        // ignore storage write error
      }
    }
  }, [tasks, storageKey])

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setInputValue(initialPrompt)
      onClearInitialPrompt?.()
    }
  }, [initialPrompt, onClearInitialPrompt])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const sendMessage = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || sending) return

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", content: trimmed }])
    setInputValue("")
    setSending(true)

    try {
      const res = await fetch("/api/sentiment/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "chat",
          brand_name: brandName,
          message: trimmed,
          conversation_id: conversationId,
          context_run_id: data.run_id,
          entry_context: "action_plan",
          focus_issue: topIssue,
        }),
      })

      if (res.ok) {
        const result = await res.json()
        if (result.conversation_id) setConversationId(result.conversation_id)
        const replyText = result.answer || result.reply || result.response || result.message
        const evidenceList = Array.isArray(result.evidence) ? result.evidence : []
        const recList = Array.isArray(result.recommendations) ? result.recommendations : []
        const planItems = Array.isArray(result.suggested_action_plan?.items)
          ? result.suggested_action_plan.items
          : []
        const stepsList = planItems.length > 0 ? planItems : recList

        if (replyText && (evidenceList.length > 0 || stepsList.length > 0)) {
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant",
              content: "",
              structured: {
                summary: replyText,
                evidence: evidenceList.map((ev: string, i: number) => ({
                  label: ev,
                  badge: `Bukti #${i + 1}`,
                  tone: "neutral" as const,
                })),
                steps: stepsList,
              },
            },
          ])
          return
        }

        if (replyText) {
          setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: "assistant", content: replyText }])
          return
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: "",
          structured: buildStructuredInsight(brandName, data),
        },
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: "",
          structured: buildStructuredInsight(brandName, data),
        },
      ])
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void sendMessage(inputValue)
  }

  const handleNewChat = () => {
    setConversationId(undefined)
    setMessages([
      {
        id: `a-welcome-${Date.now()}`,
        role: "assistant",
        content: "",
        structured: buildStructuredInsight(brandName, data),
      },
    ])
  }

  const handleSaveStepsToPlan = (steps: string[]) => {
    const existingLower = new Set(tasks.map((t) => t.text.toLowerCase()))
    const additions = steps
      .filter((s) => !existingLower.has(s.toLowerCase()))
      .map((s, idx) => ({ id: `ai-step-${Date.now()}-${idx}`, text: s, done: false }))
    if (additions.length > 0) {
      setTasks((prev) => [...prev, ...additions])
    }
    setSavedNotice("Langkah rekomendasi berhasil ditambahkan ke Action Plan.")
    setTimeout(() => setSavedNotice(null), 2500)
  }

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1600)
    } catch {
      // ignore clipboard errors
    }
  }

  const toggleTask = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
  }

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault()
    if (!newTaskText.trim()) return
    setTasks((prev) => [...prev, { id: `task-${Date.now()}`, text: newTaskText.trim(), done: false }])
    setNewTaskText("")
    setShowAddTask(false)
  }

  const completedTasks = tasks.filter((t) => t.done).length
  const totalTasks = tasks.length
  const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  const currentNeg = data.summary.negative
  const hasPreviousRun = previousNegativeCount !== null && previousNegativeCount !== undefined
  const baselineNeg = hasPreviousRun ? previousNegativeCount : currentNeg
  const diffNeg = baselineNeg - currentNeg
  const dropPct =
    hasPreviousRun && baselineNeg > 0 ? Math.round((diffNeg / baselineNeg) * 100) : 0
  const isImproved = hasPreviousRun && diffNeg >= 0

  return (
    <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
      {/* 1. Left Column (7 cols): Ask SENTRA AI Chat Workspace */}
      <section
        aria-label="Ask SENTRA AI Chat Workspace"
        className="panel flex min-h-[600px] flex-col justify-between overflow-hidden lg:col-span-7"
      >
        {/* Chat Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-200">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ask SENTRA AI</span>
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600 tabular">
              Konteks: {brandName} · Sesi #{Math.max(runsCount, 1)} · {topIssue}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleNewChat}
              aria-label="Chat Baru"
              title="Chat Baru"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              aria-label="Reset Percakapan"
              title="Reset Percakapan"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <History className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Quick Prompts + Conversation Stream */}
        <div className="scrollbar-thin flex flex-1 flex-col gap-5 overflow-y-auto p-6">
          {/* Quick Prompt Chips */}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Pertanyaan cepat">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void sendMessage(chip)}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
              >
                {chip}
              </button>
            ))}
          </div>

          {savedNotice && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
              {savedNotice}
            </div>
          )}

          {/* Messages */}
          {messages.map((msg) =>
            msg.role === "user" ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-md rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-slate-900">
                  <p className="text-sm leading-relaxed">{msg.content}</p>
                </div>
              </div>
            ) : msg.structured ? (
              <article
                key={msg.id}
                className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{msg.structured.summary}</p>

                {/* Grounded Evidence Box */}
                {msg.structured.evidence.length > 0 && (
                  <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Bukti Data Nyata
                    </span>
                    <div className="flex flex-col gap-2">
                      {msg.structured.evidence.map((ev, idx) => (
                        <div key={`${ev.label}-${idx}`} className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[13px] text-slate-800">{ev.label}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular ${
                              ev.tone === "negative"
                                ? "bg-red-50 text-red-700"
                                : "bg-slate-200/70 text-slate-700"
                            }`}
                          >
                            {ev.badge}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Numbered Recommended Next Steps */}
                {msg.structured.steps.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Rekomendasi Langkah Berikutnya
                    </span>
                    <ol className="flex flex-col gap-2">
                      {msg.structured.steps.map((stepText, idx) => (
                        <li key={`${stepText}-${idx}`} className="flex items-start gap-2.5">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-700 tabular">
                            {idx + 1}
                          </span>
                          <span className="text-[13px] leading-relaxed text-slate-800">{stepText}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Action Footer Bar */}
                <footer className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  {msg.structured.steps.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSaveStepsToPlan(msg.structured!.steps)}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-700"
                    >
                      Simpan ke Action Plan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        msg.id,
                        `${msg.structured!.summary}\n\nLangkah:\n${msg.structured!.steps
                          .map((s, i) => `${i + 1}. ${s}`)
                          .join("\n")}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    {copiedId === msg.id ? "Tersalin" : "Salin Jawaban"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void sendMessage("Buatkan draf balasan untuk keluhan utama")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    Buat Draf Balasan
                  </button>
                </footer>
              </article>
            ) : (
              <article
                key={msg.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{msg.content}</p>
                <footer className="flex items-center gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleCopyText(msg.id, msg.content)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {copiedId === msg.id ? "Tersalin" : "Salin Jawaban"}
                  </button>
                </footer>
              </article>
            )
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
              <span>SENTRA AI sedang menganalisis konteks data...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Bottom Sticky Pill Chat Composer */}
        <div className="border-t border-slate-100 bg-white px-6 py-4">
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-4 pr-1.5 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Tanyakan apa saja tentang sentimen & keluhan pelanggan..."
              aria-label="Tanyakan apa saja tentang sentimen pelanggan"
              className="flex-1 border-none bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !inputValue.trim()}
              aria-label="Kirim pesan"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </section>

      {/* 2. Right Column (5 cols): Closed-Loop Action Tracker Panel */}
      <section aria-label="Closed-Loop Action Tracker" className="flex flex-col gap-4 lg:col-span-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">Action Plans</h2>
          <button
            type="button"
            onClick={() => setShowAddTask((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-brand-600 bg-white px-3 py-1.5 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50"
          >
            <span>+ Tambah Tugas</span>
          </button>
        </div>

        {/* Top Highlight Card: Before vs After Impact */}
        <article
          className={`flex flex-col gap-3 rounded-xl border p-5 shadow-xs ${
            isImproved || !hasPreviousRun
              ? "border-emerald-200 bg-emerald-50/70"
              : "border-amber-200 bg-amber-50/70"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[11px] font-semibold uppercase tracking-wide ${
                isImproved || !hasPreviousRun ? "text-emerald-800" : "text-amber-800"
              }`}
            >
              Before vs After Impact
            </span>
            <span
              className={`rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold tabular ${
                isImproved || !hasPreviousRun ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {hasPreviousRun ? (diffNeg >= 0 ? `-${dropPct}%` : `+${Math.abs(dropPct)}%`) : "Baseline #1"}
            </span>
          </div>
          <p
            className={`text-sm font-semibold tabular ${
              isImproved || !hasPreviousRun ? "text-emerald-900" : "text-amber-900"
            }`}
          >
            {hasPreviousRun
              ? `${topIssue}: ${baselineNeg} → ${currentNeg} komentar negatif`
              : `${topIssue}: ${currentNeg} komentar negatif (sesi awal)`}
          </p>
          <div className="flex flex-col gap-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-slate-400" style={{ width: "100%" }} />
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white">
              <div
                className={`h-full rounded-full ${isImproved || !hasPreviousRun ? "bg-emerald-500" : "bg-amber-500"}`}
                style={{
                  width: hasPreviousRun
                    ? `${Math.max(15, Math.min(100, baselineNeg > 0 ? Math.round((currentNeg / baselineNeg) * 100) : 100))}%`
                    : "100%",
                }}
              />
            </div>
          </div>
          <span
            className={`text-xs font-medium ${
              isImproved || !hasPreviousRun ? "text-emerald-800" : "text-amber-800"
            }`}
          >
            {hasPreviousRun
              ? "Diukur dari perbandingan sesi analisis sebelumnya di SQLite"
              : "Lakukan Re-Analyze setelah perbaikan untuk melihat perubahan"}
          </span>
        </article>

        {/* Active Action Plan Card */}
        <article className="panel flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
                High Priority
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {topIssue}
              </span>
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              Selesaikan {topIssue} &amp; Tingkatkan Respons Pelanggan
            </h3>
          </div>

          {/* Progress Bar */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-500 tabular">
              {completedTasks} dari {totalTasks} selesai · {progressPct}%
            </span>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand-600 transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {showAddTask && (
            <form onSubmit={handleAddTask} className="flex gap-2">
              <input
                type="text"
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder="Tulis tugas perbaikan baru..."
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-brand-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
              >
                Simpan
              </button>
            </form>
          )}

          {/* Interactive Checklist */}
          <ul className="flex flex-col gap-2.5">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-start gap-2.5">
                <input
                  id={task.id}
                  type="checkbox"
                  checked={task.done}
                  onChange={() => toggleTask(task.id)}
                  className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 accent-brand-600"
                />
                <label
                  htmlFor={task.id}
                  className={`cursor-pointer text-[13px] leading-relaxed ${
                    task.done ? "text-slate-400 line-through" : "text-slate-800"
                  }`}
                >
                  {task.text}
                </label>
              </li>
            ))}
          </ul>

          <footer className="flex items-center justify-between border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onReAnalyze}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 transition-colors hover:text-brand-700"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Re-Analyze untuk Ukur Dampak</span>
            </button>
          </footer>
        </article>

        {/* Completed Action Plan Compact Card */}
        <article className="panel flex items-center justify-between gap-3 p-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <Check className="h-3 w-3" aria-hidden="true" />
                Progres Tugas
              </span>
              <span className="text-xs text-slate-500 tabular">
                {completedTasks} dari {totalTasks}
              </span>
            </div>
            <h3 className="text-[13px] font-semibold text-slate-900">
              Monitoring Awal &amp; Audit Sumber Komentar
            </h3>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        </article>
      </section>
    </div>
  )
}

export default SentraAskAiWorkspace
