import { cn } from "@/lib/utils"

interface LogoProps {
  className?: string
  /** Show the "by Roxvest" tag next to the wordmark */
  withTag?: boolean
  /** Use light text for dark backgrounds */
  inverted?: boolean
}

/** SENTRA logomark: radar pulse inside a rounded square. */
export function SentraMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-800 shadow-[0_4px_12px_-2px_rgba(177,1,0,0.45)] ring-1 ring-inset ring-white/15",
        className
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-[60%] w-[60%]">
        <path
          d="M2.5 12h4l2.2-5.5L13 18l2.6-6H21.5"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

export function SentraLogo({ className, withTag = true, inverted = false }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <SentraMark />
      <span className="flex items-baseline gap-2">
        <span
          className={cn(
            "text-[17px] font-bold tracking-[0.08em]",
            inverted ? "text-white" : "text-slate-900"
          )}
        >
          SENTRA
        </span>
        {withTag && (
          <span
            className={cn(
              "hidden text-xs font-medium sm:inline",
              inverted ? "text-white/50" : "text-slate-400"
            )}
          >
            by Roxvest
          </span>
        )}
      </span>
    </span>
  )
}

export default SentraLogo
