import { useId } from "react"
import { cn } from "@/lib/utils"

interface SentraLogoProps {
  variant?: "auto" | "dark"
  showSubBadge?: boolean
  size?: "sm" | "md" | "lg"
  className?: string
}

const SIZE_MAP = {
  sm: {
    mark: "h-8 w-8",
    title: "text-lg",
    badge: "px-2.5 py-0.5 text-[11px]",
  },
  md: {
    mark: "h-9 w-9",
    title: "text-xl sm:text-2xl",
    badge: "px-3 py-0.5 text-xs",
  },
  lg: {
    mark: "h-11 w-11",
    title: "text-2xl sm:text-3xl",
    badge: "px-3 py-1 text-xs",
  },
} as const

/**
 * Custom geometric SENTRA sentinel-radar emblem paired with wordmark and optional "by Roxvest" pill.
 */
export function SentraLogo({
  variant = "auto",
  showSubBadge = true,
  size = "md",
  className,
}: SentraLogoProps) {
  const uid = useId().replace(/:/g, "")
  const gradId = `sentra-grad-${uid}`
  const glowId = `sentra-glow-${uid}`
  const styles = SIZE_MAP[size]

  const isDarkSurface = variant === "dark"

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={cn(styles.mark, "shrink-0 drop-shadow-sm")}
      >
        <defs>
          <linearGradient id={gradId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DC2626" />
            <stop offset="55%" stopColor="#B10100" />
            <stop offset="100%" stopColor="#680100" />
          </linearGradient>
          <linearGradient id={glowId} x1="8" y1="8" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#FECACA" stopOpacity="0.88" />
          </linearGradient>
        </defs>

        {/* Rounded shield/badge backdrop */}
        <rect x="2" y="2" width="36" height="36" rx="10" fill={`url(#${gradId})`} />
        <rect
          x="2.75"
          y="2.75"
          width="34.5"
          height="34.5"
          rx="9.25"
          stroke="#FFFFFF"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />

        {/* Outer sentinel radar arc */}
        <path
          d="M11.5 14.5C13.8 11.4 17.5 9.5 21.6 9.5C27.9 9.5 32.5 14.1 32.5 20"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Stylized SENTRA pulse + signal crest */}
        <path
          d="M8.5 22.5H13L16 14.5L20 27.5L23.7 17.5L26.2 22.5H31.5"
          stroke={`url(#${glowId})`}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Live detection beacon node */}
        <circle cx="29.5" cy="11.5" r="2.75" fill="#FFFFFF" />
        <circle cx="29.5" cy="11.5" r="4.5" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.2" />
      </svg>

      <span className="inline-flex items-center gap-2">
        <span
          className={cn(
            styles.title,
            "font-extrabold tracking-tight leading-none",
            isDarkSurface ? "text-white" : "text-slate-900 dark:text-white",
          )}
        >
          SENTRA
        </span>
        {showSubBadge && (
          <span
            className={cn(
              styles.badge,
              "rounded-full font-semibold tracking-wide leading-none",
              isDarkSurface
                ? "bg-white text-[#510100]"
                : "bg-[#510100] text-white dark:bg-red-950 dark:text-red-100 dark:border dark:border-red-800/80",
            )}
          >
            by Roxvest
          </span>
        )}
      </span>
    </span>
  )
}

/**
 * Clean vector Indonesia badge emblem replacing raw flag emoji,
 * with crisp ring border for high visibility on light and dark cards.
 */
export function IndonesiaBadgeIcon({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "")
  const clipId = `id-flag-clip-${uid}`

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("h-7 w-7 shrink-0", className)}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="16" cy="16" r="12" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="4" y="4" width="24" height="12" fill="#C81E1E" />
        <rect x="4" y="16" width="24" height="12" fill="#FFFFFF" />
      </g>
      <circle cx="16" cy="16" r="12" stroke="#CBD5E1" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="14.5" stroke="#B10100" strokeOpacity="0.2" strokeWidth="1" />
    </svg>
  )
}
