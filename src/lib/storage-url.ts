import { SUPABASE_URL } from '@/lib/env'

/**
 * Public URL for a stored object.
 *
 * The buckets are public (see migration 0004), so this is a plain, permanent
 * URL rather than a signed one. That is simpler and considerably faster: the
 * address never changes, so the browser and next/image can both cache it
 * indefinitely instead of re-fetching a freshly signed link every hour.
 *
 * Pure and synchronous, so it works identically on the server and the client.
 */
export function publicUrl(bucket: string, path: string | null | undefined): string | null {
  if (!path || !SUPABASE_URL) return null
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${encodeURI(path)}`
}
