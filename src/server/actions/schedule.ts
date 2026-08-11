'use server'

import { revalidatePath } from 'next/cache'
import { requireSpaceOrThrow, supabaseForRequest } from '@/lib/session'
import { type ActionResult, cleanText, describeError, fail, ok } from '@/lib/action-result'
import { validateSchedule } from '@/lib/schedule'

/**
 * Saves the viewer's own daily shape.
 *
 * The row is keyed on the profile id taken from the session, never from the
 * form, so this can only ever write your own schedule - there is no field an
 * edited request could set to point it at the other person.
 *
 * Validation runs here and not only in the browser: the same pure function the
 * form uses decides, so a rejected schedule gives the identical sentence
 * whichever side caught it.
 */
export async function saveSchedule(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()

    const hasWork = formData.get('has_work') === 'on' || formData.get('has_work') === 'true'

    const result = validateSchedule({
      sleepStart: cleanText(formData.get('sleep_start'), 8),
      sleepEnd: cleanText(formData.get('sleep_end'), 8),
      hasWork,
      workStart: cleanText(formData.get('work_start'), 8),
      workEnd: cleanText(formData.get('work_end'), 8),
    })

    if (!result.ok) return fail(result.error)

    const supabase = await supabaseForRequest()
    const { error } = await supabase.from('profile_schedules').upsert(
      {
        profile_id: viewer.id,
        sleep_start: result.value.sleepStart,
        sleep_end: result.value.sleepEnd,
        has_work: result.value.hasWork,
        work_start: result.value.workStart,
        work_end: result.value.workEnd,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'profile_id' },
    )

    if (error) return fail(describeError(error, 'could not save your day'))

    revalidatePath('/', 'layout')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

/** Removes the viewer's schedule, putting their row back to "not set". */
export async function clearSchedule(): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    const supabase = await supabaseForRequest()

    const { error } = await supabase
      .from('profile_schedules')
      .delete()
      .eq('profile_id', viewer.id)

    if (error) return fail(describeError(error, 'could not clear your day'))

    revalidatePath('/', 'layout')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}
