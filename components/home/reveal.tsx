"use client"

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { cn } from "@/lib/utils"

interface RevealProps {
  children: ReactNode
  delay?: number
  className?: string
}

/**
 * Scroll-triggered smooth pop-up reveal container.
 * Respects prefers-reduced-motion and reveals elements once when entering the viewport.
 */
export function Reveal({ children, delay = 0, className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      setIsVisible(true)
      return
    }

    const rect = el.getBoundingClientRect()
    if (rect.top <= window.innerHeight * 0.94 && rect.bottom >= 0) {
      setIsVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true)
            observer.disconnect()
            break
          }
        }
      },
      {
        threshold: 0.1,
        rootMargin: "0px 0px -32px 0px",
      },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const style = { "--reveal-delay": `${delay}ms` } as CSSProperties

  return (
    <div
      ref={ref}
      data-reveal={isVisible ? "visible" : "hidden"}
      style={style}
      className={cn("sentra-reveal", className)}
    >
      {children}
    </div>
  )
}
