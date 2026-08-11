/**
 * Bucket names, importable from both sides.
 *
 * `lib/storage.ts` is server-only (it signs URLs), so the plain strings live
 * here for the client components that upload into them.
 */
export const BUCKET_MEMORY_IMAGES = 'memory-images'
export const BUCKET_MESSAGE_IMAGES = 'message-images'
export const BUCKET_VOICE_NOTES = 'voice-notes'
