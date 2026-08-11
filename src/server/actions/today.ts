'use server'

import { revalidatePath } from 'next/cache'
import { requireSpaceOrThrow, spaceTimeZone, supabaseForRequest } from '@/lib/session'
import { type ActionResult, cleanOptional, cleanText, describeError, fail, ok } from '@/lib/action-result'
import { BUCKETS, removeObjects } from '@/lib/storage'
import { dayKey } from '@/lib/date'
import { limits } from '@/config/site'

/* --- status ---------------------------------------------------------------- */

export async function setStatus(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    const supabase = await supabaseForRequest()

    const body = cleanText(formData.get('body'), limits.status.body)

    // An empty status is how you take it down.
    if (body.length === 0) {
      const { error } = await supabase.from('statuses').delete().eq('profile_id', viewer.id)
      if (error) return fail(describeError(error, 'could not clear that'))
      revalidatePath('/today')
      return ok(undefined)
    }

    const { error } = await supabase.from('statuses').upsert(
      {
        profile_id: viewer.id,
        body,
        song: cleanOptional(formData.get('song'), limits.status.song),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'profile_id' },
    )

    if (error) return fail(describeError(error, 'could not save that'))

    revalidatePath('/today')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

/* --- question of the day --------------------------------------------------- */

/**
 * Your answer, and only ever yours.
 *
 * The row is keyed on (question, author) with a unique constraint, and the
 * update is scoped to your own author id, so there is no path - through this
 * action or straight through the API - by which one of us could land on top of
 * the other's answer.
 */
export async function answerQuestion(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()

    const questionId = cleanText(formData.get('question_id'), 40)
    if (!questionId) return fail('which question?')

    const body = cleanText(formData.get('body'), limits.question.answer)
    if (body.length === 0) return fail('write something first')

    const supabase = await supabaseForRequest()
    const { error } = await supabase.from('question_answers').upsert(
      { question_id: questionId, author_id: viewer.id, body },
      { onConflict: 'question_id,author_id' },
    )

    if (error) return fail(describeError(error, 'could not save your answer'))

    revalidatePath('/today')
    revalidatePath('/today/questions')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

/** Adds to the queue. Questions are ours to write, never generated. */
export async function addQuestion(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()

    const prompt = cleanText(formData.get('prompt'), limits.question.prompt)
    if (prompt.length === 0) return fail('a question, please')

    const supabase = await supabaseForRequest()
    const { error } = await supabase
      .from('questions')
      .insert({ prompt, created_by: viewer.id, status: 'queued' })

    if (error) return fail(describeError(error, 'could not add that'))

    revalidatePath('/today')
    revalidatePath('/today/questions')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

/* --- notes ------------------------------------------------------------------ */

export async function addNote(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()

    const body = cleanText(formData.get('body'), limits.note.body)
    if (body.length === 0) return fail('nothing to leave')

    const supabase = await supabaseForRequest()
    const { error } = await supabase.from('daily_notes').insert({ author_id: viewer.id, body })
    if (error) return fail(describeError(error, 'could not leave that'))

    revalidatePath('/today')
    revalidatePath('/today/notes')
    revalidatePath('/')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

export async function deleteNote(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  try {
    await requireSpaceOrThrow()
    const id = cleanText(formData.get('id'), 40)
    if (!id) return fail('nothing to remove')

    const supabase = await supabaseForRequest()
    const { error } = await supabase.from('daily_notes').delete().eq('id', id)
    if (error) return fail(describeError(error, 'could not remove that'))

    revalidatePath('/today')
    revalidatePath('/today/notes')
    revalidatePath('/')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

/* --- voice notes ------------------------------------------------------------ */

export async function createVoiceNote(input: {
  path: string
  durationMs: number
  mimeType: string
  sizeBytes: number
}): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()

    const path = input.path.trim()
    // The storage policies enforce this too; check it here so a bad client
    // gets a sentence rather than a policy violation.
    if (!path.startsWith(`${viewer.id}/`)) return fail('that file is not yours')

    const durationMs = Math.round(input.durationMs)
    if (!Number.isFinite(durationMs) || durationMs <= 0 || durationMs > limits.audio.maxMs) {
      await removeObjects(BUCKETS.voiceNotes, [path])
      return fail('that recording is too long')
    }

    if (input.sizeBytes <= 0 || input.sizeBytes > limits.audio.maxBytes) {
      await removeObjects(BUCKETS.voiceNotes, [path])
      return fail('that recording is too big')
    }

    const supabase = await supabaseForRequest()
    const { error } = await supabase.from('voice_notes').insert({
      author_id: viewer.id,
      storage_path: path,
      duration_ms: durationMs,
      mime_type: input.mimeType.slice(0, 80),
      size_bytes: Math.round(input.sizeBytes),
    })

    if (error) {
      await removeObjects(BUCKETS.voiceNotes, [path])
      return fail(describeError(error, 'could not keep that'))
    }

    revalidatePath('/today')
    revalidatePath('/today/notes')
    revalidatePath('/')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

export async function deleteVoiceNote(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    const id = cleanText(formData.get('id'), 40)
    if (!id) return fail('nothing to remove')

    const supabase = await supabaseForRequest()
    const { data: note } = await supabase
      .from('voice_notes')
      .select('id, author_id, storage_path')
      .eq('id', id)
      .maybeSingle()

    if (!note) return fail('that is already gone')
    if (note.author_id !== viewer.id) return fail('you are not allowed to do that')

    const { error } = await supabase.from('voice_notes').delete().eq('id', id)
    if (error) return fail(describeError(error, 'could not remove that'))

    await removeObjects(BUCKETS.voiceNotes, [note.storage_path])

    revalidatePath('/today')
    revalidatePath('/today/notes')
    revalidatePath('/')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}

/** The day the whole space agrees on, used for the question of the day. */
export async function currentDayKey(): Promise<string> {
  const space = await requireSpaceOrThrow()
  return dayKey(new Date(), spaceTimeZone(space))
}
