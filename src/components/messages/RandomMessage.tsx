'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { drawRandomMessage } from '@/server/actions/messages'
import type { MessageView } from '@/server/queries/messages'
import { MessageCard } from '@/components/messages/MessageCard'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ShuffleIcon } from '@/components/marks/Icons'
import { RANDOM_MESSAGE_MEMORY } from '@/config/site'

const STORE_KEY = 'lissy:seen-messages'

/**
 * "give me one".
 *
 * The draw itself happens in Postgres. What lives here is the memory of what
 * has already come up this session, kept in sessionStorage so a reload does
 * not immediately hand back the message you just read. The list is capped and
 * the database falls back to the full set once everything has been seen, so
 * this can never end up with nothing to give.
 */
export function RandomMessage({
  timeZone,
  hasMessages,
}: {
  timeZone: string
  hasMessages: boolean
}) {
  const [message, setMessage] = useState<MessageView | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const seen = useRef<string[]>([])

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORE_KEY)
      if (raw) seen.current = JSON.parse(raw) as string[]
    } catch {
      // A private-mode browser with no sessionStorage just repeats sooner.
    }
  }, [])

  const draw = useCallback(async () => {
    setLoading(true)
    setError(null)

    const result = await drawRandomMessage(seen.current)

    if (!result.ok) {
      setError(result.error)
      setLoading(false)
      return
    }

    const next = result.data
    if (next) {
      // A repeat means the exclusion list wrapped around; start it over so the
      // next press has the whole archive to choose from again.
      if (seen.current.includes(next.id)) seen.current = []
      seen.current = [...seen.current, next.id].slice(-RANDOM_MESSAGE_MEMORY)
      try {
        sessionStorage.setItem(STORE_KEY, JSON.stringify(seen.current))
      } catch {
        /* not important enough to fail over */
      }
      setMessage(next)
    }

    setLoading(false)
  }, [])

  if (!hasMessages) {
    return (
      <EmptyState title="nothing written yet">
        when there is something here, this is where it comes back to you - one at a time, at random.
      </EmptyState>
    )
  }

  return (
    <div className="flex flex-col items-center">
      <Button
        variant={message ? 'ghost' : 'primary'}
        size="lg"
        onClick={draw}
        disabled={loading}
        aria-busy={loading || undefined}
        className="gap-2.5"
      >
        <ShuffleIcon className="size-[1.125rem]" />
        {loading ? 'looking...' : message ? 'another one' : 'give me one'}
      </Button>

      <div aria-live="polite" className="w-full">
        {error ? (
          <p role="alert" className="mt-6 text-center text-sm text-danger-300">
            {error}
          </p>
        ) : null}

        {message ? (
          // The key restarts the entrance animation on every draw, so each one
          // arrives rather than swapping in place.
          <div
            key={message.id + String(seen.current.length)}
            className="mx-auto mt-8 w-full max-w-2xl animate-[rise_0.75s_var(--ease-out-soft)_both]"
          >
            <ArrivingThread />
            <MessageCard message={message} timeZone={timeZone} tilt={-0.35} className="mt-1" />
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** A short length of thread that draws itself down into the card. */
function ArrivingThread() {
  return (
    <svg
      viewBox="0 0 40 34"
      className="mx-auto h-8 w-10 overflow-visible"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 0C20 12 8 16 8 24a12 12 0 0 0 24 0c0-8-12-12-12-24"
        stroke="hsl(var(--hue-b) 85% 72%)"
        strokeOpacity="0.5"
        strokeWidth="1.2"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray={100}
        className="animate-[draw_0.9s_var(--ease-out-soft)_both] [--draw-length:100]"
      />
      <circle cx="20" cy="32" r="2.2" fill="hsl(var(--hue-b) 90% 80%)" className="animate-[rise_0.5s_0.55s_var(--ease-out-soft)_both]" />
    </svg>
  )
}
