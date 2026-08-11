'use client'

/**
 * Removing objects from the browser.
 *
 * Used when someone abandons a compose sheet after a picture has already
 * uploaded, or when the database row that was meant to point at a file fails
 * to save. The storage policies only allow deleting inside your own folder,
 * so this cannot reach anyone else's files.
 *
 * The Supabase client is imported lazily for the same reason as in
 * lib/upload.ts: it is a large dependency that most page views never need.
 */
export async function removeUploadedObjects(bucket: string, paths: string[]): Promise<void> {
  const wanted = paths.filter(Boolean)
  if (wanted.length === 0) return

  try {
    const { createBrowserSupabase } = await import('@/lib/supabase/client')
    await createBrowserSupabase().storage.from(bucket).remove(wanted)
  } catch {
    // Not worth surfacing: an orphaned object is invisible, and the README
    // documents the query that sweeps them up.
  }
}
