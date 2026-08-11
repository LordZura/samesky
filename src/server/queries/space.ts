import 'server-only'

import { cache } from 'react'
import { supabaseForRequest } from '@/lib/session'
import type { Meeting, ProfileLocation, ProfileSchedule } from '@/types/database'
import type { WallSchedule } from '@/lib/schedule'

/** PostgREST splits `column.op.value` on dots, so drop the milliseconds. */
function filterTime(instant: Date): string {
  return instant.toISOString().replace(/\.\d{3}Z$/, 'Z')
}

export const getLocations = cache(async (): Promise<Map<string, ProfileLocation>> => {
  const supabase = await supabaseForRequest()
  const { data } = await supabase.from('profile_locations').select('*')
  return new Map((data ?? []).map((row) => [row.profile_id, row]))
})

/** Postgres hands back 'HH:MM:SS'; the UI and the maths both want 'HH:MM'. */
function toWallTime(value: string | null): string | null {
  return value ? value.slice(0, 5) : null
}

/**
 * Both people's daily shapes, keyed by profile.
 *
 * A profile with no row simply has no entry - the homepage says so rather than
 * inventing a nine-to-five for them.
 */
export const getSchedules = cache(async (): Promise<Map<string, WallSchedule>> => {
  const supabase = await supabaseForRequest()
  const { data } = await supabase.from('profile_schedules').select('*')

  const out = new Map<string, WallSchedule>()
  for (const row of (data ?? []) as ProfileSchedule[]) {
    const sleepStart = toWallTime(row.sleep_start)
    const sleepEnd = toWallTime(row.sleep_end)
    if (!sleepStart || !sleepEnd) continue

    const workStart = toWallTime(row.work_start)
    const workEnd = toWallTime(row.work_end)
    const hasWork = row.has_work && Boolean(workStart) && Boolean(workEnd)

    out.set(row.profile_id, {
      sleepStart,
      sleepEnd,
      hasWork,
      workStart: hasWork ? workStart : null,
      workEnd: hasWork ? workEnd : null,
    })
  }
  return out
})

export type SpaceCounts = {
  messages: number
  memories: number
  notes: number
  voiceNotes: number
}

/** Everything kept in here, counted in one round trip. Drives how full the
 *  homepage sky is: the archive grows, the sky fills up. */
export const getSpaceCounts = cache(async (): Promise<SpaceCounts> => {
  const supabase = await supabaseForRequest()
  const { data } = await supabase.rpc('space_counts')
  const row = data?.[0]
  return {
    messages: row?.message_count ?? 0,
    memories: row?.memory_count ?? 0,
    notes: row?.note_count ?? 0,
    voiceNotes: row?.voice_note_count ?? 0,
  }
})

/**
 * A meeting counts as "not over yet" until its end time, or until twelve
 * hours after it starts when no end was given.
 *
 * This is why the homepage countdown can never sit on a negative number
 * forever: "next" is a query against the clock, not a flag someone has to
 * remember to clear. Once a meeting passes it simply stops matching, and it
 * turns up in the archive below instead.
 */
export async function getNextMeeting(now: Date): Promise<Meeting | null> {
  const supabase = await supabaseForRequest()
  const cutoff = filterTime(now)
  const graceCutoff = filterTime(new Date(now.getTime() - 12 * 60 * 60 * 1000))

  const { data } = await supabase
    .from('meetings')
    .select('*')
    .or(`ends_at.gte.${cutoff},and(ends_at.is.null,starts_at.gte.${graceCutoff})`)
    .order('starts_at', { ascending: true })
    .limit(1)

  return data?.[0] ?? null
}

/** Meetings that have already happened, newest first. */
export async function getPastMeetings(now: Date, limit = 12): Promise<Meeting[]> {
  const supabase = await supabaseForRequest()
  const cutoff = filterTime(now)
  const graceCutoff = filterTime(new Date(now.getTime() - 12 * 60 * 60 * 1000))

  const { data } = await supabase
    .from('meetings')
    .select('*')
    .or(`ends_at.lt.${cutoff},and(ends_at.is.null,starts_at.lt.${graceCutoff})`)
    .order('starts_at', { ascending: false })
    .limit(limit)

  return data ?? []
}

/** True while we are actually together, rather than counting down to it. */
export function meetingIsHappening(meeting: Meeting, now: Date): boolean {
  const start = new Date(meeting.starts_at).getTime()
  const end = meeting.ends_at
    ? new Date(meeting.ends_at).getTime()
    : start + 12 * 60 * 60 * 1000
  const t = now.getTime()
  return t >= start && t <= end
}
