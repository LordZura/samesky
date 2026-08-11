'use client'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { publicSupabaseConfig } from '@/lib/env'

let cached: SupabaseClient<Database> | null = null

/**
 * Browser Supabase client.
 *
 * Memoised because every realtime hook and upload call asks for one, and a
 * second client would open a second websocket.
 */
export function createBrowserSupabase(): SupabaseClient<Database> {
  if (cached) return cached
  const { url, anonKey } = publicSupabaseConfig()

  cached = createClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
  return cached
}
