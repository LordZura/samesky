'use server'

import { revalidatePath } from 'next/cache'
import { requireSpaceOrThrow, supabaseForRequest } from '@/lib/session'
import { type ActionResult, cleanOptional, cleanText, describeError, fail, ok } from '@/lib/action-result'
import { BUCKETS, removeObjects } from '@/lib/storage'
import { parseCalendarDate } from '@/lib/date'
import { limits } from '@/config/site'
import type { DatePrecision } from '@/types/database'

type ImagePayload = { path: string; width: number | null; height: number | null }

/** The uploader posts its results as one JSON field; parse it defensively. */
function readImages(raw: FormDataEntryValue | null): ImagePayload[] {
  if (typeof raw !== 'string' || raw.length === 0) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is ImagePayload => {
        if (typeof item !== 'object' || item === null) return false
        const path = (item as ImagePayload).path
        return typeof path === 'string' && path.length > 0 && path.length <= 400
      })
      .slice(0, limits.memory.images)
      .map((item) => ({
        path: item.path,
        width: typeof item.width === 'number' && item.width > 0 ? Math.round(item.width) : null,
        height: typeof item.height === 'number' && item.height > 0 ? Math.round(item.height) : null,
      }))
  } catch {
    return []
  }
}

export async function createMemory(
  _prev: ActionResult<{ monthKey: string } | undefined>,
  formData: FormData,
): Promise<ActionResult<{ monthKey: string } | undefined>> {
  const images = readImages(formData.get('images'))
  const paths = images.map((image) => image.path)

  try {
    const { viewer } = await requireSpaceOrThrow()

    const title = cleanText(formData.get('title'), limits.memory.title)
    if (title.length === 0) return fail('give it a name')

    const body = cleanText(formData.get('body'), limits.memory.body)
    if (body.length === 0) return fail('write something about it')

    const happenedOn = cleanText(formData.get('happened_on'), 10)
    if (!parseCalendarDate(happenedOn)) return fail('pick a real date')

    const precisionRaw = cleanText(formData.get('date_precision'), 10)
    const date_precision: DatePrecision = precisionRaw === 'month' ? 'month' : 'day'

    const futureItemId = cleanOptional(formData.get('future_item_id'), 40)

    const supabase = await supabaseForRequest()
    const { data: memory, error } = await supabase
      .from('memories')
      .insert({
        author_id: viewer.id,
        title,
        body,
        happened_on: happenedOn,
        date_precision,
        future_item_id: futureItemId,
      })
      .select('id, month_key')
      .single()

    if (error || !memory) {
      if (paths.length > 0) await removeObjects(BUCKETS.memoryImages, paths)
      return fail(describeError(error, 'could not keep that'))
    }

    if (images.length > 0) {
      const { error: imageError } = await supabase.from('memory_images').insert(
        images.map((image, index) => ({
          memory_id: memory.id,
          storage_path: image.path,
          width: image.width,
          height: image.height,
          sort_order: index,
        })),
      )

      // The words are the memory; a failed picture row should not throw them
      // away. Clean up the orphaned objects and keep going.
      if (imageError) await removeObjects(BUCKETS.memoryImages, paths)
    }

    revalidatePath('/memories')
    revalidatePath('/')
    if (futureItemId) revalidatePath('/future')

    return ok({ monthKey: memory.month_key })
  } catch (error) {
    if (paths.length > 0) await removeObjects(BUCKETS.memoryImages, paths)
    return fail(describeError(error))
  }
}

export async function deleteMemory(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    const id = cleanText(formData.get('id'), 40)
    if (!id) return fail('nothing to remove')

    const supabase = await supabaseForRequest()

    const { data: memory } = await supabase
      .from('memories')
      .select('id, author_id')
      .eq('id', id)
      .maybeSingle()

    if (!memory) return fail('that is already gone')
    if (memory.author_id !== viewer.id) return fail('you are not allowed to do that')

    // Collect the object paths first: the rows disappear with the memory
    // through the cascade, and storage has no idea that happened.
    const { data: imageRows } = await supabase
      .from('memory_images')
      .select('storage_path')
      .eq('memory_id', id)

    const { error } = await supabase.from('memories').delete().eq('id', id)
    if (error) return fail(describeError(error, 'could not remove that'))

    const paths = (imageRows ?? []).map((row) => row.storage_path)
    if (paths.length > 0) await removeObjects(BUCKETS.memoryImages, paths)

    revalidatePath('/memories')
    revalidatePath('/')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}
