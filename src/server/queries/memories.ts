import 'server-only'

import { supabaseForRequest } from '@/lib/session'
import { BUCKETS } from '@/lib/storage'
import { publicUrl } from '@/lib/storage-url'
import type { DatePrecision, Memory, MemoryImage, Profile } from '@/types/database'

export type MemoryImageView = {
  id: string
  url: string
  width: number | null
  height: number | null
  alt: string | null
}

export type MemoryView = {
  id: string
  title: string
  body: string
  happenedOn: string
  datePrecision: DatePrecision
  authorId: string
  authorName: string
  authorHue: number
  futureItemId: string | null
  futureTitle: string | null
  images: MemoryImageView[]
}

/** Every month that has something in it, newest first. */
export async function getMemoryMonths(): Promise<Array<{ monthKey: string; count: number }>> {
  const supabase = await supabaseForRequest()
  const { data } = await supabase
    .from('memory_months')
    .select('month_key, memory_count')
    .order('month_key', { ascending: false })

  return (data ?? [])
    .filter((row): row is { month_key: string; memory_count: number } =>
      Boolean(row.month_key) && typeof row.memory_count === 'number',
    )
    .map((row) => ({ monthKey: row.month_key, count: row.memory_count }))
}

/**
 * A month's memories, in the order they happened.
 *
 * Ascending within the month, because reading a month forwards feels like
 * reading a diary; the month list itself runs newest first.
 */
export async function listMemoriesForMonth(monthKey: string): Promise<Memory[]> {
  const supabase = await supabaseForRequest()
  const { data, error } = await supabase
    .from('memories')
    .select('*')
    .eq('month_key', monthKey)
    .order('happened_on', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) throw error
  return data ?? []
}

/**
 * Assembles view models: one query for the images, one for any linked future
 * items, one batch call for the signed URLs. No N+1, and no PostgREST embeds.
 */
export async function toMemoryViews(
  memories: Memory[],
  profiles: Profile[],
): Promise<MemoryView[]> {
  if (memories.length === 0) return []

  const supabase = await supabaseForRequest()
  const memoryIds = memories.map((m) => m.id)
  const futureIds = [
    ...new Set(memories.map((m) => m.future_item_id).filter((id): id is string => Boolean(id))),
  ]

  const [imagesResult, futureResult] = await Promise.all([
    supabase
      .from('memory_images')
      .select('*')
      .in('memory_id', memoryIds)
      .order('sort_order', { ascending: true }),
    futureIds.length > 0
      ? supabase.from('future_items').select('id, title').in('id', futureIds)
      : Promise.resolve({ data: [] as Array<{ id: string; title: string }> }),
  ])

  const imageRows: MemoryImage[] = imagesResult.data ?? []

  const byMemory = new Map<string, MemoryImageView[]>()
  for (const row of imageRows) {
    const url = publicUrl(BUCKETS.memoryImages, row.storage_path)
    if (!url) continue
    const list = byMemory.get(row.memory_id) ?? []
    list.push({ id: row.id, url, width: row.width, height: row.height, alt: row.alt })
    byMemory.set(row.memory_id, list)
  }

  const futureTitles = new Map((futureResult.data ?? []).map((row) => [row.id, row.title]))

  return memories.map((memory) => {
    const author = profiles.find((p) => p.id === memory.author_id)
    return {
      id: memory.id,
      title: memory.title,
      body: memory.body,
      happenedOn: memory.happened_on,
      datePrecision: memory.date_precision,
      authorId: memory.author_id,
      authorName: (author?.nickname || author?.display_name || 'someone').toLowerCase(),
      authorHue: author?.hue ?? 270,
      futureItemId: memory.future_item_id,
      futureTitle: memory.future_item_id
        ? (futureTitles.get(memory.future_item_id) ?? null)
        : null,
      images: byMemory.get(memory.id) ?? [],
    }
  })
}
