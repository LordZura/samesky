/**
 * The single shape every server action returns.
 *
 * Kept in its own module because a file marked 'use server' may only export
 * async functions - types have to live somewhere the client can import them.
 */
export type ActionResult<T = undefined> =
  | { ok: true; data: T; error?: undefined }
  | { ok: false; error: string; data?: undefined }

export const idle: ActionResult<undefined> = { ok: true, data: undefined }

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data }
}

export function fail(error: string): ActionResult<never> {
  return { ok: false, error }
}

/**
 * Turns whatever Supabase threw into something worth showing a person.
 *
 * Postgres error codes are mapped so a constraint doing its job reads as a
 * sentence rather than as "new row violates row-level security policy".
 */
export function describeError(error: unknown, fallback = 'that did not save'): string {
  if (!error) return fallback

  const code = (error as { code?: string }).code
  const message = (error as { message?: string }).message ?? ''

  switch (code) {
    case '23505':
      return 'that already exists'
    case '23503':
      return 'something it was attached to is missing'
    case '23514':
      return 'that value is out of range'
    case '42501':
      return 'you are not allowed to do that'
    case 'PGRST116':
      return 'that is gone'
    default:
      break
  }

  if (/row-level security/i.test(message)) return 'you are not allowed to do that'
  if (/JWT|not authenticated|session/i.test(message)) return 'your session expired - sign in again'
  if (/fetch failed|network|ECONN/i.test(message)) return 'no connection - try again in a moment'

  return fallback
}

/** Trims, collapses whitespace and enforces a maximum length. */
export function cleanText(value: FormDataEntryValue | null, max: number): string {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, max)
}

/** Same, but returns null for empty strings so optional columns stay null. */
export function cleanOptional(value: FormDataEntryValue | null, max: number): string | null {
  const text = cleanText(value, max)
  return text.length > 0 ? text : null
}
