'use server'

import { revalidatePath } from 'next/cache'
import { requireSpaceOrThrow, supabaseForRequest } from '@/lib/session'
import { type ActionResult, cleanOptional, cleanText, describeError, fail, ok } from '@/lib/action-result'
import { zonedTimeToUtc } from '@/lib/date'
import { limits } from '@/config/site'

/**
 * Create or move the next meeting.
 *
 * The form collects a date and a time as the person sees them on their own
 * clock; the timezone comes from their profile, and everything is stored as a
 * real instant so both people count down to the same moment.
 */
export async function saveMeeting(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    const supabase = await supabaseForRequest()

    const id = cleanOptional(formData.get('id'), 40)
    const date = cleanText(formData.get('date'), 10)
    const time = cleanText(formData.get('time'), 5) || '12:00'
    const endDate = cleanOptional(formData.get('end_date'), 10)
    const endTime = cleanText(formData.get('end_time'), 5) || '12:00'

    const startsAt = zonedTimeToUtc(date, time, viewer.timezone)
    if (!startsAt) return fail('pick a real date and time')

    let endsAt: Date | null = null
    if (endDate) {
      endsAt = zonedTimeToUtc(endDate, endTime, viewer.timezone)
      if (!endsAt) return fail('that end date does not look right')
      if (endsAt.getTime() < startsAt.getTime()) return fail('it cannot end before it starts')
    }

    const payload = {
      starts_at: startsAt.toISOString(),
      ends_at: endsAt ? endsAt.toISOString() : null,
      title: cleanOptional(formData.get('title'), limits.meeting.title),
      place: cleanOptional(formData.get('place'), limits.meeting.place),
    }

    const { error } = id
      ? await supabase.from('meetings').update(payload).eq('id', id)
      : await supabase.from('meetings').insert({ ...payload, created_by: viewer.id })

    if (error) return fail(describeError(error, 'could not save that'))

    revalidatePath('/')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

export async function deleteMeeting(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  try {
    await requireSpaceOrThrow()
    const id = cleanText(formData.get('id'), 40)
    if (!id) return fail('nothing to remove')

    const supabase = await supabaseForRequest()
    const { error } = await supabase.from('meetings').delete().eq('id', id)
    if (error) return fail(describeError(error, 'could not remove that'))

    revalidatePath('/')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}
