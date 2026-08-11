'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'

/**
 * Keeps a page in step with the other person, by asking the server again.
 *
 * Rather than patching a client-side copy of the data from realtime payloads,
 * a change simply triggers router.refresh(): the server components re-run and
 * the page re-renders with whatever is actually in the database. There is only
 * ever one source of truth, so there is no cache to drift.
 *
 * Long distance means unreliable networks, so it also refetches whenever the
 * channel (re)subscribes and whenever the tab comes back to the foreground -
 * which is what covers events missed while the connection was down.
 *
 * Only used on the two pages where seeing the other person move matters. The
 * Supabase client is imported lazily so its weight lands in a separate chunk
 * after the page is already interactive.
 */
export function useRealtimeRefresh(tables: readonly string[], channelName: string): void {
  const router = useRouter()
  const key = tables.join(',')
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    let client: SupabaseClient | undefined
    let channel: RealtimeChannel | undefined

    // A single change often arrives as several events; coalesce them.
    const refresh = () => {
      if (pending.current) clearTimeout(pending.current)
      pending.current = setTimeout(() => router.refresh(), 250)
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }

    void (async () => {
      const { createBrowserSupabase } = await import('@/lib/supabase/client')
      if (cancelled) return

      client = createBrowserSupabase()
      const subscription = client.channel(channelName)
      for (const table of key.split(',')) {
        subscription.on('postgres_changes', { event: '*', schema: 'public', table }, refresh)
      }
      subscription.subscribe((status) => {
        if (status === 'SUBSCRIBED') refresh()
      })
      channel = subscription
    })()

    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      if (pending.current) clearTimeout(pending.current)
      document.removeEventListener('visibilitychange', onVisible)
      if (client && channel) void client.removeChannel(channel)
    }
  }, [router, channelName, key])
}
