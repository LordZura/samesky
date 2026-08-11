/**
 * `redirect()` works by throwing a sentinel error that Next catches further
 * up. Any server action with a try/catch around a redirect has to let that
 * particular error through, or the navigation silently turns into a form
 * error message instead.
 */
const REDIRECT_DIGEST = 'NEXT_REDIRECT'
const NOT_FOUND_DIGEST = 'NEXT_NOT_FOUND'

export function isRedirectError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const digest = (error as { digest?: unknown }).digest
  if (typeof digest !== 'string') return false
  return digest.startsWith(REDIRECT_DIGEST) || digest.startsWith(NOT_FOUND_DIGEST)
}
