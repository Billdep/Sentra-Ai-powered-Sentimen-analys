/**
 * Shared presentational primitives for the SENTRA dashboard.
 * Keeps panels, headings, pills and empty states visually consistent.
 */
import type React from "react"
import { cn } from "@/lib/utils"

/* ------------------------------------------------------------------ */
/* Layout                                                             */
/* ------------------------------------------------------------------ */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode
  description?: React.ReactNode
  icon?: React.ComponentType<{ className?: string }>
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
  bodyClassName?: string
}) {
  const hasHeader = title || actions
  return (
    <section className={cn("panel", className)}>
      {hasHeader && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-100">
                <Icon className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>}
              {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
            </div>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn("p-5 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  )
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "slate",
  children,
}: {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  icon?: React.ComponentType<{ className?: string }>
  tone?: "slate" | "emerald" | "red" | "amber" | "brand" | "blue"
  children?: React.ReactNode
}) {
  const toneMap = {
    slate: "bg-slate-100 text-slate-600",
    emerald: "bg-emerald-50 text-emerald-600",
    red: "bg-red-50 text-red-600",
    amber: "bg-amber-50 text-amber-600",
    brand: "bg-brand-50 text-brand-600",
    blue: "bg-blue-50 text-blue-600",
  } as const
  return (
    <div className="panel p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-slate-500">{label}</p>
        {Icon && (
          <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-lg", toneMap[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="mt-2 text-[28px] font-semibold leading-none tracking-tight text-slate-900 tabular">{value}</div>
      {hint && <div className="mt-2 text-xs text-slate-500">{hint}</div>}
      {children}
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>
  title: string
  description?: string
  className?: string
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      {Icon && (
        <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <Icon className="h-5 w-5" />
        </span>
      )}
      <p className="text-sm font-medium text-slate-700">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>}
    </div>
  )
}

export function Notice({
  tone = "success",
  children,
  className,
}: {
  tone?: "success" | "error" | "info" | "warning"
  children: React.ReactNode
  className?: string
}) {
  const map = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    error: "border-red-200 bg-red-50 text-red-800",
    info: "border-blue-200 bg-blue-50 text-blue-800",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
  } as const
  return <div className={cn("rounded-xl border px-4 py-3 text-sm", map[tone], className)}>{children}</div>
}

/* ------------------------------------------------------------------ */
/* Pills                                                              */
/* ------------------------------------------------------------------ */

export function sentimentPill(sentiment: string) {
  if (sentiment === "Positive") return "bg-emerald-50 text-emerald-700 ring-emerald-200"
  if (sentiment === "Negative") return "bg-red-50 text-red-700 ring-red-200"
  return "bg-slate-50 text-slate-600 ring-slate-200"
}

export function severityPill(severity: string) {
  if (severity === "High" || severity === "Critical") return "bg-red-50 text-red-700 ring-red-200"
  if (severity === "Medium") return "bg-amber-50 text-amber-700 ring-amber-200"
  return "bg-emerald-50 text-emerald-700 ring-emerald-200"
}

export function statusPill(status: string) {
  switch (status) {
    case "Resolved":
    case "sent":
    case "ok":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200"
    case "In Progress":
      return "bg-blue-50 text-blue-700 ring-blue-200"
    case "empty":
      return "bg-amber-50 text-amber-700 ring-amber-200"
    case "failed":
    case "error":
    case "unsupported":
      return "bg-red-50 text-red-700 ring-red-200"
    default:
      return "bg-slate-50 text-slate-600 ring-slate-200"
  }
}

export function Pill({ className, children, dot }: { className?: string; children: React.ReactNode; dot?: boolean }) {
  return (
    <span className={cn("pill whitespace-nowrap", className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Table                                                              */
/* ------------------------------------------------------------------ */

export function DataTable({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/70 text-left">
            {head.map((h) => (
              <th
                key={h}
                className="whitespace-nowrap px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 first:pl-5 sm:first:pl-6 last:pr-5 sm:last:pr-6"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 [&_td]:px-5 [&_td]:py-3 sm:[&_td:first-child]:pl-6 sm:[&_td:last-child]:pr-6">
          {children}
        </tbody>
      </table>
    </div>
  )
}
