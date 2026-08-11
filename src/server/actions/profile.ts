'use server'

import { revalidatePath } from 'next/cache'
import { requireSpaceOrThrow, supabaseForRequest } from '@/lib/session'
import { type ActionResult, cleanOptional, cleanText, describeError, fail, ok } from '@/lib/action-result'
import { can } from '@/lib/permissions'
import { parseCalendarDate } from '@/lib/date'

export async function updateProfile(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    const supabase = await supabaseForRequest()

    const display_name = cleanText(formData.get('display_name'), 40)
    if (display_name.length === 0) return fail('a name, please')

    const timezone = cleanText(formData.get('timezone'), 64) || 'UTC'
    const hueRaw = Number(formData.get('hue'))
    const hue = Number.isFinite(hueRaw) ? Math.min(360, Math.max(0, Math.round(hueRaw))) : viewer.hue

    const { error } = await supabase
      .from('profiles')
      .update({
        display_name,
        nickname: cleanOptional(formData.get('nickname'), 40),
        timezone,
        hue,
      })
      .eq('id', viewer.id)

    if (error) return fail(describeError(error, 'could not save your profile'))

    revalidatePath('/', 'layout')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

/**
 * The relationship start date, which drives the together timer.
 *
 * Stored in `space_settings` rather than in code so it can be set from the
 * site itself; NEXT_PUBLIC_RELATIONSHIP_START is only a first-boot fallback.
 */
export async function setRelationshipStart(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    if (!can(viewer, 'edit-space-settings')) return fail('you are not allowed to do that')

    const raw = cleanText(formData.get('relationship_start'), 10)
    const parsed = parseCalendarDate(raw)
    if (!parsed) return fail('use a real date')

    const today = new Date()
    if (Date.UTC(parsed.year, parsed.month - 1, parsed.day) > today.getTime()) {
      return fail('that date has not happened yet')
    }

    const supabase = await supabaseForRequest()
    const { error } = await supabase
      .from('space_settings')
      .update({ relationship_start: raw })
      .eq('id', true)

    if (error) return fail(describeError(error, 'could not save that date'))

    revalidatePath('/', 'layout')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}
