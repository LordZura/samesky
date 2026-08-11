'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { isRedirectError } from '@/lib/redirect-error'
import { requireSpaceOrThrow, supabaseForRequest } from '@/lib/session'
import { type ActionResult, cleanOptional, cleanText, describeError, fail, ok } from '@/lib/action-result'
import { BUCKETS, removeObjects } from '@/lib/storage'
import { toMessageView, type MessageView } from '@/server/queries/messages'
import { parseCalendarDate, zonedTimeToUtc } from '@/lib/date'
import { can } from '@/lib/permissions'
import { limits, RANDOM_MESSAGE_MEMORY } from '@/config/site'

/**
 * One random message, excluding the ones already shown this session.
 *
 * The selection happens in Postgres (see the random_message function), so this
 * is a genuine random draw rather than "fetch a page and pick from it", and it
 * cannot loop on the same row. When the exclusion list has covered everything,
 * the function drops it and starts again rather than returning nothing.
 */
export async function drawRandomMessage(
  excludeIds: string[],
): Promise<ActionResult<MessageView | null>> {
  try {
    const { members } = await requireSpaceOrThrow()
    const supabase = await supabaseForRequest()

    const clean = excludeIds
      .filter((id) => /^[0-9a-f-]{36}$/i.test(id))
      .slice(-RANDOM_MESSAGE_MEMORY)

    const { data, error } = await supabase.rpc('random_message', { exclude_ids: clean })
    if (error) return fail(describeError(error, 'could not find one'))

    const message = data?.[0]
    if (!message) return ok(null)

    return ok(toMessageView(message, members))
  } catch (error) {
    return fail(describeError(error))
  }
}

export async function createMessage(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const imagePath = cleanOptional(formData.get('image_path'), 400)

  try {
    const { viewer } = await requireSpaceOrThrow()
    if (!can(viewer, 'write-message')) return fail('you are not allowed to do that')

    const body = cleanText(formData.get('body'), limits.message.body)
    if (body.length === 0) return fail('there is nothing written yet')

    // Optional backdating, entered on the author's own clock.
    let writtenAt: string | undefined
    const dateField = cleanOptional(formData.get('written_on'), 10)
    if (dateField) {
      if (!parseCalendarDate(dateField)) return fail('that date does not look right')
      const time = cleanText(formData.get('written_time'), 5) || '12:00'
      const instant = zonedTimeToUtc(dateField, time, viewer.timezone)
      if (!instant) return fail('that date does not look right')
      if (instant.getTime() > Date.now() + 60_000) return fail('that is in the future')
      writtenAt = instant.toISOString()
    }

    const supabase = await supabaseForRequest()
    const { error } = await supabase.from('messages').insert({
      author_id: viewer.id,
      title: cleanOptional(formData.get('title'), limits.message.title),
      body,
      image_path: imagePath,
      ...(writtenAt ? { written_at: writtenAt } : {}),
    })

    if (error) {
      // The picture is already in storage; do not leave it stranded there.
      if (imagePath) await removeObjects(BUCKETS.messageImages, [imagePath])
      return fail(describeError(error, 'could not save that'))
    }

    revalidatePath('/messages')
    revalidatePath('/')
    return ok(undefined)
  } catch (error) {
    if (imagePath) await removeObjects(BUCKETS.messageImages, [imagePath])
    return fail(describeError(error))
  }
}

export async function deleteMessage(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    const id = cleanText(formData.get('id'), 40)
    if (!id) return fail('nothing to remove')

    const supabase = await supabaseForRequest()

    // Read the path first so the object can be cleaned up, and confirm
    // ownership before touching storage. RLS enforces this again on delete.
    const { data: existing } = await supabase
      .from('messages')
      .select('id, image_path, author_id')
      .eq('id', id)
      .maybeSingle()

    if (!existing) return fail('that is already gone')
    if (existing.author_id !== viewer.id) return fail('you are not allowed to do that')

    const { error } = await supabase.from('messages').delete().eq('id', id)
    if (error) return fail(describeError(error, 'could not remove that'))

    if (existing.image_path) await removeObjects(BUCKETS.messageImages, [existing.image_path])

    revalidatePath('/messages')
    revalidatePath('/')

    // Deleting from a message's own page has nowhere to go back to.
    const back = cleanOptional(formData.get('redirect_to'), 200)
    if (back && back.startsWith('/') && !back.startsWith('//')) redirect(back)

    return ok(undefined)
  } catch (error) {
    if (isRedirectError(error)) throw error
    return fail(describeError(error))
  }
}
