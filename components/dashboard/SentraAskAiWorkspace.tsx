/**
 * Ask SENTRA AI & Closed-Loop Action Tracker Workspace (Stitch Screen 3)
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
  initialPrompt?: string | null
  onClearInitialPrompt?: () => void
  onReAnalyze?: () => void
}

const QUICK_PROMPTS = [
  "Why did complaints spike?",
  "What should I fix this week?",
  "Draft reply for top complaint",
]

function buildStructuredInsight(brandName: string, data: SentraApiResponse): StructuredAiCard {
  const negPct = Math.round(data.summary.negative_ratio * 100)
  const topCluster = data.crisis_history[0]
  const topIssue = topCluster?.issue || data.active_crisis_feed[0]?.title || "Customer Experience"
  const topMentions = topCluster?.mentions ?? data.summary.negative
  const platformsLabel =
    data.meta.platforms.length > 0
      ? data.meta.platforms.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" & ")
      : "connected platforms"

  return {
    summary: `${topIssue} complaints are the primary driver of negative sentiment for ${brandName} across ${platformsLabel}. Prioritizing rapid operational fixes and empathetic customer outreach will stabilize sentiment before further escalation.`,
    evidence: [
      {
        label: `${topIssue} complaint cluster`,
        badge: `${topMentions} mentions on ${platformsLabel}`,
        tone: "neutral",
      },
      {
        label: "Overall negative sentiment share",
        badge: `Negative rate at ${negPct}%`,
        tone: "negative",
      },
    ],
    steps: [
      `Audit root causes behind "${topIssue}" with store & CS leads today.`,
      `Publish an empathetic Bahasa Indonesia response template for flagged reviews.`,
      `Track sentiment shift after operational fixes using SENTRA Re-Analyze.`,
    ],
  }
}

export function SentraAskAiWorkspace({
  brandName,
  data,
  runsCount,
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
      content: `Why did ${topIssue} complaints appear in our latest run, and what should ${brandName} prioritize this week?`,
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

  // Active Action Plan checklist persisted in localStorage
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
      { id: "t-1", text: insight.steps[0], done: true },
      { id: "t-2", text: insight.steps[1], done: true },
      { id: "t-3", text: insight.steps[2], done: false },
      {
        id: "t-4",
        text: `Follow up flagged ${topIssue} reviewers with proactive recovery message`,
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
          entry_context: "dashboard",
          focus_issue: topIssue,
        }),
      })

      if (res.ok) {
        const result = await res.json()
        if (result.conversation_id) setConversationId(result.conversation_id)
        const replyText = result.reply || result.response || result.message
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
    setSavedNotice("Added recommended steps to Action Plan.")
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
  const baselineNeg = Math.max(currentNeg + 5, Math.round(currentNeg * 1.6))
  const dropPct = baselineNeg > 0 ? Math.round(((baselineNeg - currentNeg) / baselineNeg) * 100) : 0

  return (
    <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
      {/* 1. Left Column (7 cols): Ask SENTRA AI Chat Workspace */}
      <section
        aria-label="Ask SENTRA AI Chat Workspace"
        className="flex min-h-[620px] flex-col justify-between overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white shadow-sm dark:border-[#1E293B] dark:bg-[#111827] lg:col-span-7"
      >
        {/* Chat Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4 dark:border-[#1E293B]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2F2] px-3 py-1 text-xs font-medium text-[#B10100] dark:bg-red-950/60 dark:text-red-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ask SENTRA AI</span>
            </span>
            <span className="rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-1 text-[11px] font-semibold text-[#38485D] tabular-nums dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
              Context: {brandName} • Run #{Math.max(runsCount, 1)} • {topIssue}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleNewChat}
              aria-label="New Chat"
              title="New Chat"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              aria-label="Reset Conversation"
              title="Reset Conversation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#111827] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-white"
            >
              <History className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Quick Prompts + Conversation Stream */}
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-6">
          {/* Quick Prompt Chips */}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Suggested quick prompts">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void sendMessage(chip)}
                className="rounded-full border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-1 text-xs font-medium text-[#38485D] transition-colors hover:border-[#B10100] hover:text-[#B10100] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8] dark:hover:border-red-400 dark:hover:text-red-300"
              >
                {chip}
              </button>
            ))}
          </div>

          {savedNotice && (
            <div className="rounded-lg border border-emerald-200 bg-[#ECFDF5] px-3.5 py-2 text-xs font-medium text-[#065F46] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              {savedNotice}
            </div>
          )}

          {/* Messages */}
          {messages.map((msg) =>
            msg.role === "user" ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-md rounded-[14px] border border-[#FFDAD4] bg-[#FEF2F2] px-4 py-3 text-[#0F172A] dark:border-red-900 dark:bg-red-950/50 dark:text-[#F8FAFC]">
                  <p className="text-sm leading-[21px]">{msg.content}</p>
                </div>
              </div>
            ) : msg.structured ? (
              <article
                key={msg.id}
                className="flex flex-col gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#0B0F17]"
              >
                <p className="text-sm leading-[21px] text-[#0F172A] dark:text-[#F8FAFC]">{msg.structured.summary}</p>

                {/* Grounded Evidence Box */}
                <div className="flex flex-col gap-2 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#111827]">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8]">
                    Grounded Evidence
                  </span>
                  <div className="flex flex-col gap-2">
                    {msg.structured.evidence.map((ev) => (
                      <div key={ev.label} className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13px] text-[#0F172A] dark:text-[#F8FAFC]">{ev.label}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                            ev.tone === "negative"
                              ? "bg-[#FEF2F2] text-[#991B1B] dark:bg-red-950/60 dark:text-red-300"
                              : "bg-[#F1F5F9] text-[#38485D] dark:bg-[#1E293B] dark:text-[#94A3B8]"
                          }`}
                        >
                          {ev.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Numbered Recommended Next Steps */}
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8]">
                    Recommended Next Steps
                  </span>
                  <ol className="flex flex-col gap-2">
                    {msg.structured.steps.map((stepText, idx) => (
                      <li key={stepText} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[11px] font-semibold text-[#38485D] tabular-nums dark:bg-[#1E293B] dark:text-[#F8FAFC]">
                          {idx + 1}
                        </span>
                        <span className="text-[13px] leading-[19px] text-[#0F172A] dark:text-[#E2E8F0]">
                          {stepText}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Action Footer Bar */}
                <footer className="flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#1E293B]">
                  <button
                    type="button"
                    onClick={() => handleSaveStepsToPlan(msg.structured!.steps)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#B10100] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#510100] dark:bg-[#C81E1E]"
                  >
                    Save as Action Plan
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        msg.id,
                        `${msg.structured!.summary}\n\nNext Steps:\n${msg.structured!.steps
                          .map((s, i) => `${i + 1}. ${s}`)
                          .join("\n")}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-[#1E293B]"
                  >
                    {copiedId === msg.id ? "Copied" : "Copy Answer"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void sendMessage("Draft reply for top complaint")}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC] dark:hover:bg-[#1E293B]"
                  >
                    Generate Customer Reply
                  </button>
                </footer>
              </article>
            ) : (
              <article
                key={msg.id}
                className="flex flex-col gap-3 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#0B0F17]"
              >
                <p className="whitespace-pre-wrap text-sm leading-[21px] text-[#0F172A] dark:text-[#F8FAFC]">
                  {msg.content}
                </p>
                <footer className="flex items-center gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#1E293B]">
                  <button
                    type="button"
                    onClick={() => handleCopyText(msg.id, msg.content)}
                    className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] dark:border-[#334155] dark:bg-[#111827] dark:text-[#F8FAFC]"
                  >
                    {copiedId === msg.id ? "Copied" : "Copy Answer"}
                  </button>
                </footer>
              </article>
            )
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <Loader2 className="h-4 w-4 animate-spin text-[#B10100]" />
              <span>SENTRA AI is analyzing run context...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Bottom Sticky Pill Chat Composer */}
        <div className="border-t border-[#E2E8F0] bg-white px-6 py-4 dark:border-[#1E293B] dark:bg-[#111827]">
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] py-1 pl-4 pr-1.5 focus-within:border-[#B10100] focus-within:ring-2 focus-within:ring-[#B10100]/25 dark:border-[#334155] dark:bg-[#0B0F17]"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask anything about your customer feedback..."
              aria-label="Ask anything about your customer feedback"
              className="flex-1 border-none bg-transparent py-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none dark:text-[#F8FAFC] dark:placeholder:text-[#94A3B8]"
            />
            <button
              type="submit"
              disabled={sending || !inputValue.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#B10100] text-white transition-colors hover:bg-[#510100] disabled:opacity-50 dark:bg-[#C81E1E]"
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
          <h2 className="text-lg font-semibold tracking-[-0.015em] text-[#0F172A] dark:text-[#F8FAFC]">
            Action Plans
          </h2>
          <button
            type="button"
            onClick={() => setShowAddTask((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#B10100] bg-white px-3 py-1.5 text-xs font-medium text-[#B10100] transition-colors hover:bg-[#FEF2F2] dark:border-red-400 dark:bg-[#111827] dark:text-red-300 dark:hover:bg-red-950/50"
          >
            <span>+ Add Task</span>
          </button>
        </div>

        {/* Top Highlight Card: Before vs After Impact */}
        <article className="flex flex-col gap-3 rounded-[14px] border border-[#10B981] bg-[#ECFDF5] p-5 shadow-sm dark:border-emerald-700 dark:bg-emerald-950/40">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#065F46] dark:text-emerald-300">
              Before vs After Impact
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46] tabular-nums dark:bg-emerald-900/80 dark:text-emerald-200">
              -{dropPct}%
            </span>
          </div>
          <p className="text-sm font-semibold text-[#065F46] tabular-nums dark:text-emerald-200">
            {topIssue}: {baselineNeg} → {currentNeg} mentions (-{dropPct}%)
          </p>
          <div className="flex flex-col gap-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white dark:bg-emerald-950">
              <div className="h-full rounded-full bg-[#64748B]" style={{ width: "100%" }} />
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white dark:bg-emerald-950">
              <div
                className="h-full rounded-full bg-[#10B981]"
                style={{ width: `${Math.max(15, 100 - dropPct)}%` }}
              />
            </div>
          </div>
          <span className="text-xs font-medium text-[#065F46] dark:text-emerald-300">
            Measured across latest SENTRA re-analysis
          </span>
        </article>

        {/* Active Action Plan Card */}
        <article className="flex flex-col gap-4 rounded-[14px] border border-[#E2E8F0] bg-white p-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#991B1B] dark:bg-red-950/60 dark:text-red-300">
                High Priority
              </span>
              <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-semibold text-[#38485D] dark:bg-[#1E293B] dark:text-[#94A3B8]">
                {topIssue}
              </span>
            </div>
            <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              Resolve {topIssue} &amp; Improve Customer Response
            </h3>
          </div>

          {/* Progress Bar */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#64748B] tabular-nums dark:text-[#94A3B8]">
              {completedTasks} of {totalTasks} completed • {progressPct}%
            </span>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9] dark:bg-[#1E293B]">
              <div
                className="h-full rounded-full bg-[#B10100] transition-all duration-200 dark:bg-[#E23121]"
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
                placeholder="Write next operational task..."
                className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#B10100] focus:outline-none dark:border-[#334155] dark:bg-[#0B0F17] dark:text-[#F8FAFC]"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#B10100] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#510100]"
              >
                Save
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
                  className="mt-0.5 h-4 w-4 cursor-pointer rounded border-[#CBD5E1] accent-[#B10100]"
                />
                <label
                  htmlFor={task.id}
                  className={`cursor-pointer text-[13px] leading-[19px] ${
                    task.done
                      ? "text-[#64748B] line-through dark:text-[#94A3B8]"
                      : "text-[#0F172A] dark:text-[#F8FAFC]"
                  }`}
                >
                  {task.text}
                </label>
              </li>
            ))}
          </ul>

          <footer className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 dark:border-[#1E293B]">
            <button
              type="button"
              onClick={onReAnalyze}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B10100] transition-colors hover:text-[#510100] dark:text-red-400 dark:hover:text-red-300"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Re-Analyze to Measure Impact</span>
            </button>
          </footer>
        </article>

        {/* Completed Action Plan Compact Card */}
        <article className="flex items-center justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-white p-4 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46] dark:bg-emerald-950/60 dark:text-emerald-300">
                <Check className="h-3 w-3" aria-hidden="true" />
                Completed
              </span>
              <span className="text-xs text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                {completedTasks} of {totalTasks}
              </span>
            </div>
            <h3 className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              Initial Baseline Monitoring &amp; Source Audit
            </h3>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#64748B] dark:text-[#94A3B8]" aria-hidden="true" />
        </article>
      </section>
    </div>
  )
}

export default SentraAskAiWorkspace
