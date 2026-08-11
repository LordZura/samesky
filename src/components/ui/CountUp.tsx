'use client'

import { useRef, useState } from 'react'
import { useIsomorphicLayoutEffect, usePrefersReducedMotion } from '@/hooks/useNow'
import { cn } from '@/lib/cn'

/**
 * A number that arrives rather than appears.
 *
 * Renders its final value on the server, so the markup is correct and nothing
 * shifts. The rewind to zero happens in a layout effect - before paint - which
 * is what stops it from flashing the answer and then counting up to it.
 */
export function CountUp({
  value,
  duration = 1100,
  format = (n: number) => Math.round(n).toLocaleString('en-GB'),
  className,
}: {
  value: number
  duration?: number
  format?: (n: number) => string
  className?: string
}) {
  const [display, setDisplay] = useState(value)
  const frame = useRef<number | undefined>(undefined)
  const reduced = usePrefersReducedMotion()

  useIsomorphicLayoutEffect(() => {
    if (reduced || value === 0) {
      setDisplay(value)
      return
    }

    const start = performance.now()
    setDisplay(0)

    const step = (time: number) => {
      const t = Math.min(1, (time - start) / duration)
      // easeOutExpo: fast, then a long settle - reads as "landing on a number"
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
      setDisplay(value * eased)
      if (t < 1) frame.current = requestAnimationFrame(step)
    }

    frame.current = requestAnimationFrame(step)
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current)
    }
  }, [value, duration, reduced])

  return (
    <span className={cn('tabular', className)}>
      {format(display)}
    </span>
  )
}
