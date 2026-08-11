import 'server-only'

import { supabaseForRequest } from '@/lib/session'
import { BUCKETS } from '@/lib/storage'
import { publicUrl } from '@/lib/storage-url'
import type { Message, Profile } from '@/types/database'

/** What a message looks like once it is ready to render. */
export type MessageView = {
  id: string
  title: string | null
  body: string
  writtenAt: string
  authorId: string
  authorName: string
  authorHue: number
  imageUrl: string | null
}

export function toMessageView(message: Message, profiles: Profile[]): MessageView {
  const author = profiles.find((p) => p.id === message.author_id)
  return {
    id: message.id,
    title: message.title,
    body: message.body,
    writtenAt: message.written_at,
    authorId: message.author_id,
    authorName: (author?.nickname || author?.display_name || 'someone').toLowerCase(),
    authorHue: author?.hue ?? 270,
    imageUrl: publicUrl(BUCKETS.messageImages, message.image_path),
  }
}

export async function listMessages(
  page: number,
  pageSize: number,
): Promise<{ items: Message[]; total: number }> {
  const supabase = await supabaseForRequest()
  const from = Math.max(0, (page - 1) * pageSize)

  const { data, count, error } = await supabase
    .from('messages')
    .select('*', { count: 'exact' })
    .order('written_at', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, from + pageSize - 1)

  if (error) throw error
  return { items: data ?? [], total: count ?? 0 }
}

export async function countMessages(): Promise<number> {
  const supabase = await supabaseForRequest()
  const { count } = await supabase.from('messages').select('id', { count: 'exact', head: true })
  return count ?? 0
}
