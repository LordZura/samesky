import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { publicSupabaseConfig } from '@/lib/env'

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 *
 * There are no accounts and no sessions in this app - who you are is a cookie
 * holding a profile id, read in lib/session.ts - so this is a plain anon-key
 * client with session handling switched off entirely.
 */
export function createServerSupabase() {
  const { url, anonKey } = publicSupabaseConfig()

  return createClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}
