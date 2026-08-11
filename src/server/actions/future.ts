'use server'

import { revalidatePath } from 'next/cache'
import { requireSpaceOrThrow, supabaseForRequest } from '@/lib/session'
import { type ActionResult, cleanOptional, cleanText, describeError, fail, ok } from '@/lib/action-result'
import { parseCalendarDate } from '@/lib/date'
import { limits } from '@/config/site'

export async function addFutureItem(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()

    const title = cleanText(formData.get('title'), limits.future.title)
    if (title.length === 0) return fail('what is it?')

    const targetDate = cleanOptional(formData.get('target_date'), 10)
    if (targetDate && !parseCalendarDate(targetDate)) return fail('that date does not look right')

    const supabase = await supabaseForRequest()
    const { error } = await supabase.from('future_items').insert({
      created_by: viewer.id,
      title,
      description: cleanOptional(formData.get('description'), limits.future.description),
      target_date: targetDate,
      status: 'want',
    })

    if (error) return fail(describeError(error, 'could not add that'))

    revalidatePath('/future')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

/**
 * Tick something off, or put it back.
 *
 * Either of us can do either - it is a shared list. Nothing is ever removed by
 * completing it: the row just moves from one section to the other, keeping who
 * finished it and when.
 */
export async function setFutureStatus(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()

    const id = cleanText(formData.get('id'), 40)
    if (!id) return fail('which one?')

    const done = cleanText(formData.get('done'), 5) === 'true'
    const supabase = await supabaseForRequest()

    // The table's CHECK constraint requires both completion columns to be
    // null when the status goes back to 'want'.
    const patch = done
      ? { status: 'done' as const, completed_at: new Date().toISOString(), completed_by: viewer.id }
      : { status: 'want' as const, completed_at: null, completed_by: null }

    const { error } = await supabase.from('future_items').update(patch).eq('id', id)
    if (error) return fail(describeError(error, 'could not change that'))

    revalidatePath('/future')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

export async function deleteFutureItem(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    const id = cleanText(formData.get('id'), 40)
    if (!id) return fail('nothing to remove')

    const supabase = await supabaseForRequest()
    const { data: item } = await supabase
      .from('future_items')
      .select('id, created_by')
      .eq('id', id)
      .maybeSingle()

    if (!item) return fail('that is already gone')
    // Only whoever added it may take it away, so nothing vanishes from under
    // the other person. RLS enforces the same rule.
    if (item.created_by !== viewer.id) return fail('only the one who added it can remove it')

    const { error } = await supabase.from('future_items').delete().eq('id', id)
    if (error) return fail(describeError(error, 'could not remove that'))

    revalidatePath('/future')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}
