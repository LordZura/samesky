import 'server-only'

import { supabaseForRequest } from '@/lib/session'
import { BUCKETS } from '@/lib/storage'
import { publicUrl } from '@/lib/storage-url'
import type { DailyNote, Profile, Question, QuestionAnswer, Status, VoiceNote } from '@/types/database'
import type { NoteView } from '@/components/today/DailyNotes'

/** Attaches the author's name and colour to a note row. */
export function toNoteView(note: DailyNote, members: Profile[]): NoteView {
  const author = members.find((member) => member.id === note.author_id)
  return {
    id: note.id,
    body: note.body,
    authorId: note.author_id,
    authorName: (author?.nickname || author?.display_name || 'someone').toLowerCase(),
    authorHue: author?.hue ?? 270,
    createdAt: note.created_at,
  }
}

export async function getStatuses(): Promise<Map<string, Status>> {
  const supabase = await supabaseForRequest()
  const { data } = await supabase.from('statuses').select('*')
  return new Map((data ?? []).map((row) => [row.profile_id, row]))
}

/**
 * The question for a given day.
 *
 * `todays_question` returns the one already assigned to that date, or promotes
 * the oldest unasked question and assigns it. It is idempotent, which is what
 * makes it safe to call while rendering: the first visit of the day picks the
 * question and every later visit gets the same one back.
 *
 * The day is resolved in the owner's timezone so both people are always
 * answering the same question, whoever opens the site first.
 */
export async function getTodaysQuestion(day: string): Promise<Question | null> {
  const supabase = await supabaseForRequest()
  const { data, error } = await supabase.rpc('todays_question', { p_day: day })
  if (error || !data || !data.id) return null
  return data
}

export async function getAnswers(questionId: string): Promise<QuestionAnswer[]> {
  const supabase = await supabaseForRequest()
  const { data } = await supabase
    .from('question_answers')
    .select('*')
    .eq('question_id', questionId)
  return data ?? []
}

export async function countQueuedQuestions(): Promise<number> {
  const supabase = await supabaseForRequest()
  const { count } = await supabase
    .from('questions')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'queued')
  return count ?? 0
}

/** Past questions with every answer, for the archive page. */
export async function getQuestionArchive(
  limit: number,
  excludeId?: string,
): Promise<Array<{ question: Question; answers: QuestionAnswer[] }>> {
  const supabase = await supabaseForRequest()

  let query = supabase
    .from('questions')
    .select('*')
    .not('asked_on', 'is', null)
    .order('asked_on', { ascending: false })
    .limit(limit)

  if (excludeId) query = query.neq('id', excludeId)

  const { data: questions } = await query
  if (!questions || questions.length === 0) return []

  const { data: answers } = await supabase
    .from('question_answers')
    .select('*')
    .in(
      'question_id',
      questions.map((q) => q.id),
    )

  const byQuestion = new Map<string, QuestionAnswer[]>()
  for (const answer of answers ?? []) {
    const list = byQuestion.get(answer.question_id) ?? []
    list.push(answer)
    byQuestion.set(answer.question_id, list)
  }

  return questions.map((question) => ({
    question,
    answers: byQuestion.get(question.id) ?? [],
  }))
}

export async function listDailyNotes(
  limit: number,
  offset = 0,
): Promise<{ items: DailyNote[]; total: number }> {
  const supabase = await supabaseForRequest()
  const { data, count } = await supabase
    .from('daily_notes')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  return { items: data ?? [], total: count ?? 0 }
}

export type VoiceNoteView = {
  id: string
  authorId: string
  url: string
  durationMs: number
  mimeType: string
  createdAt: string
}

export async function listVoiceNotes(
  limit: number,
  offset = 0,
): Promise<{ items: VoiceNoteView[]; total: number }> {
  const supabase = await supabaseForRequest()
  const { data, count } = await supabase
    .from('voice_notes')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  const rows: VoiceNote[] = data ?? []

  const items = rows
    .map((row) => {
      const url = publicUrl(BUCKETS.voiceNotes, row.storage_path)
      if (!url) return null
      return {
        id: row.id,
        authorId: row.author_id,
        url,
        durationMs: row.duration_ms,
        mimeType: row.mime_type,
        createdAt: row.created_at,
      }
    })
    .filter((item): item is VoiceNoteView => item !== null)

  return { items, total: count ?? 0 }
}
