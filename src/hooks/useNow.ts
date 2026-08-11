'use client'

import { useEffect, useLayoutEffect, useState } from 'react'

/** useLayoutEffect warns during SSR; useEffect is the correct stand-in there. */
export const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

/**
 * A ticking clock that hydrates cleanly.
 *
 * The first render uses the instant the server rendered with, so the server
 * HTML and the client's first pass are identical and React never complains.
 * An effect then corrects any clock skew and starts the interval.
 *
 * Ticking pauses while the tab is hidden and catches up on return, so a phone
 * left in a pocket is not running a one-second timer all afternoon.
 */
export function useNow(intervalMs: number, serverNow: string | number | Date): Date {
  const [now, setNow] = useState(() => new Date(serverNow))

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined

    const tick = () => setNow(new Date())

    const start = () => {
      tick()
      timer = setInterval(tick, intervalMs)
    }

    const stop = () => {
      if (timer) clearInterval(timer)
      timer = undefined
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        stop()
        start()
      } else {
        stop()
      }
    }

    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [intervalMs])

  return now
}

/** True when the visitor asked the OS for less movement. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(query.matches)
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  return reduced
}
