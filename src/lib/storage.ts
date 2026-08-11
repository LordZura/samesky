import 'server-only'

import { supabaseForRequest } from '@/lib/session'
import {
  BUCKET_MEMORY_IMAGES,
  BUCKET_MESSAGE_IMAGES,
  BUCKET_VOICE_NOTES,
} from '@/lib/buckets'

export const BUCKETS = {
  memoryImages: BUCKET_MEMORY_IMAGES,
  messageImages: BUCKET_MESSAGE_IMAGES,
  voiceNotes: BUCKET_VOICE_NOTES,
} as const

export type BucketName = (typeof BUCKETS)[keyof typeof BUCKETS]

/**
 * Removes objects, ignoring "already gone".
 *
 * Callers delete storage *before* the database row so that a failure leaves an
 * orphaned object (harmless, and listed by the cleanup query in the README)
 * rather than a row pointing at nothing (visible, broken UI).
 */
export async function removeObjects(bucket: BucketName, paths: readonly string[]): Promise<void> {
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))]
  if (unique.length === 0) return
  const supabase = await supabaseForRequest()
  await supabase.storage.from(bucket).remove(unique)
}
