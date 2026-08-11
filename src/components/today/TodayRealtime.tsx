'use client'

import { useRealtimeRefresh } from '@/hooks/useRealtime'

/**
 * The only realtime subscription in the app, and only on this page.
 *
 * These four tables are the ones where seeing the other person move as it
 * happens is the point. Everything else - messages, memories, the map - is
 * read on navigation, because a live subscription would cost a socket and buy
 * nothing.
 */
const TABLES = ['statuses', 'daily_notes', 'question_answers'] as const

export function TodayRealtime() {
  useRealtimeRefresh(TABLES, 'today')
  return null
}
