/**
 * Environment access, in one place.
 *
 * Public values are read through literal `process.env.NEXT_PUBLIC_*` lookups
 * so Next can inline them into the client bundle. Server-only values live
 * behind functions that are never imported from a client component.
 *
 * The service-role key is intentionally absent from this file and from the
 * whole application: every query runs as the signed-in user, so there is no
 * code path that could leak it.
 */

function required(name: string, value: string | undefined): string {
  if (!value || value.length === 0) {
    throw new Error(
      `Missing environment variable ${name}. Copy .env.example to .env.local and fill it in.`,
    )
  }
  return value
}

/* --- public (safe in the browser) ---------------------------------------- */

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''

/** Throws with a readable message instead of a cryptic Supabase error. */
export function publicSupabaseConfig(): { url: string; anonKey: string } {
  return {
    url: required('NEXT_PUBLIC_SUPABASE_URL', SUPABASE_URL),
    anonKey: required('NEXT_PUBLIC_SUPABASE_ANON_KEY', SUPABASE_ANON_KEY),
  }
}

/** True when both public Supabase values are present. Used to render a
 *  helpful setup screen rather than crashing on a fresh clone. */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

/**
 * Fallback relationship start date, used only when `space_settings.
 * relationship_start` is still null in the database. The database always wins.
 * Format: YYYY-MM-DD.
 */
export const RELATIONSHIP_START_FALLBACK =
  process.env.NEXT_PUBLIC_RELATIONSHIP_START?.trim() || null

/* --- server only ---------------------------------------------------------- */

/**
 * Nominatim asks every application to identify itself with a contact address.
 * Optional: without it the geocoder is simply disabled and the app falls back
 * to "save my point without a city label".
 */
export function geocodingContact(): string | null {
  const value = process.env.GEOCODING_CONTACT_EMAIL?.trim()
  return value && value.includes('@') ? value : null
}

export function siteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : 'http://localhost:3000')
  )
}
