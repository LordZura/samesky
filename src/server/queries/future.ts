import 'server-only'

import { supabaseForRequest } from '@/lib/session'
import type { FutureItem } from '@/types/database'

export async function listFutureItems(): Promise<{ want: FutureItem[]; done: FutureItem[] }> {
  const supabase = await supabaseForRequest()
  const { data, error } = await supabase
    .from('future_items')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error

  const items = data ?? []
  return {
    // Anything with a date on it floats to the top of the wishlist.
    want: items
      .filter((item) => item.status === 'want')
      .sort((a, b) => {
        if (a.target_date && b.target_date) return a.target_date.localeCompare(b.target_date)
        if (a.target_date) return -1
        if (b.target_date) return 1
        return b.created_at.localeCompare(a.created_at)
      }),
    // Most recently finished first.
    done: items
      .filter((item) => item.status === 'done')
      .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '')),
  }
}

/**
 * Which completed plans already became a memory.
 *
 * Used to show "make this a memory" only where it has not been done, so the
 * offer never turns into a way to create duplicates.
 */
export async function getLinkedMemories(
  futureItemIds: string[],
): Promise<Map<string, string>> {
  if (futureItemIds.length === 0) return new Map()

  const supabase = await supabaseForRequest()
  const { data } = await supabase
    .from('memories')
    .select('id, future_item_id')
    .in('future_item_id', futureItemIds)

  const map = new Map<string, string>()
  for (const row of data ?? []) {
    if (row.future_item_id) map.set(row.future_item_id, row.id)
  }
  return map
}
