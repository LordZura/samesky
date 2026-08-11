import { addCalendarDays, dayKey, pad, zonedTimeToUtc } from '@/lib/date'

/**
 * The maths behind "our day".
 *
 * Everything here is pure and works in absolute time. A person's schedule is
 * written as wall-clock times in *their* timezone; the shared timeline is a
 * span of real instants. The whole job of this file is converting the first
 * into the second, so that two people in different zones can be laid out on
 * one axis and compared honestly.
 *
 * The rule that keeps it correct: a segment's position is always derived from
 * its real UTC start and end relative to the window. Never from a raw local
 * hour, which would silently draw both people on their own private axis and
 * make the comparison meaningless.
 */

export type ScheduleState = 'asleep' | 'working' | 'free'

/** A schedule as a person entered it: wall-clock, repeating every day. */
export type WallSchedule = {
  sleepStart: string
  sleepEnd: string
  hasWork: boolean
  workStart: string | null
  workEnd: string | null
}

/** Half-open span of absolute time, in epoch milliseconds. */
export type Span = { start: number; end: number }
export type Segment = Span & { state: ScheduleState }

/**
 * The shared window: one local calendar day of the *viewer*, as instants.
 * Not necessarily 86,400,000 ms long - a daylight-saving day is 23 or 25 hours,
 * and every position in the UI is a fraction of this real duration.
 */
export type DayWindow = { start: number; end: number }

const MINUTES_PER_DAY = 1440

/* --- wall-clock times ------------------------------------------------------ */

/**
 * 'HH:MM' (or 'HH:MM:SS', which some browsers submit) to minutes past
 * midnight. Null for anything malformed.
 */
export function parseWallTime(value: string | null | undefined): number | null {
  if (typeof value !== 'string') return null
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

export function formatWallTime(minutes: number): string {
  const normalised = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  return `${pad(Math.floor(normalised / 60))}:${pad(normalised % 60)}`
}

/**
 * A daily period as one or two spans on the 24-hour clock face.
 *
 * 09:00-17:00 is one span; 23:30-07:30 wraps midnight and is two. This is what
 * makes overlap checking work for overnight periods.
 */
export function clockSpans(startMinutes: number, endMinutes: number): Span[] {
  if (startMinutes < endMinutes) return [{ start: startMinutes, end: endMinutes }]
  return [
    { start: startMinutes, end: MINUTES_PER_DAY },
    { start: 0, end: endMinutes },
  ]
}

export function spansOverlap(a: Span[], b: Span[]): boolean {
  return a.some((one) => b.some((two) => one.start < two.end && two.start < one.end))
}

/* --- validation ------------------------------------------------------------ */

export type ScheduleInput = {
  sleepStart: string | null | undefined
  sleepEnd: string | null | undefined
  hasWork: boolean
  workStart?: string | null
  workEnd?: string | null
}

export type ValidationResult =
  | { ok: true; value: WallSchedule }
  | { ok: false; error: string }

/**
 * Rejects rather than guesses.
 *
 * A zero-length period and an overlap between sleep and work are both real
 * mistakes with no sensible interpretation - deciding which one "wins" would
 * quietly draw a day that is not the one the person described.
 */
export function validateSchedule(input: ScheduleInput): ValidationResult {
  const sleepStart = parseWallTime(input.sleepStart)
  const sleepEnd = parseWallTime(input.sleepEnd)

  if (sleepStart === null || sleepEnd === null) {
    return { ok: false, error: 'sleep needs a start and an end' }
  }
  if (sleepStart === sleepEnd) {
    return { ok: false, error: 'sleep cannot start and end at the same time' }
  }

  if (!input.hasWork) {
    return {
      ok: true,
      value: {
        sleepStart: formatWallTime(sleepStart),
        sleepEnd: formatWallTime(sleepEnd),
        hasWork: false,
        workStart: null,
        workEnd: null,
      },
    }
  }

  const workStart = parseWallTime(input.workStart)
  const workEnd = parseWallTime(input.workEnd)

  if (workStart === null || workEnd === null) {
    return { ok: false, error: 'work needs a start and an end' }
  }
  if (workStart === workEnd) {
    return { ok: false, error: 'work cannot start and end at the same time' }
  }

  if (spansOverlap(clockSpans(sleepStart, sleepEnd), clockSpans(workStart, workEnd))) {
    return { ok: false, error: 'sleep and work overlap - one of them has to move' }
  }

  return {
    ok: true,
    value: {
      sleepStart: formatWallTime(sleepStart),
      sleepEnd: formatWallTime(sleepEnd),
      hasWork: true,
      workStart: formatWallTime(workStart),
      workEnd: formatWallTime(workEnd),
    },
  }
}

/* --- the shared window ----------------------------------------------------- */

/** The viewer's own calendar day, 00:00 to the next 00:00, as real instants. */
export function dayWindow(now: Date, timeZone: string): DayWindow {
  const today = dayKey(now, timeZone)
  const start = zonedTimeToUtc(today, '00:00', timeZone)
  const end = zonedTimeToUtc(addCalendarDays(today, 1), '00:00', timeZone)

  // Only reachable if a zone has no midnight at all on this date; a plain
  // 24 hours is a sane last resort rather than a broken layout.
  if (!start || !end || end.getTime() <= start.getTime()) {
    const fallback = start ? start.getTime() : now.getTime()
    return { start: fallback, end: fallback + 24 * 60 * 60 * 1000 }
  }

  return { start: start.getTime(), end: end.getTime() }
}

/* --- projection ------------------------------------------------------------ */

function clip(segment: Segment, window: DayWindow): Segment | null {
  const start = Math.max(segment.start, window.start)
  const end = Math.min(segment.end, window.end)
  return end > start ? { start, end, state: segment.state } : null
}

/**
 * One occurrence of a daily period, anchored on a local date in the owner's
 * timezone and resolved to absolute time.
 *
 * Both ends are converted independently, so a period that straddles a
 * daylight-saving change comes out as its true length (23:00-07:00 across a
 * spring forward really is seven hours, not eight).
 */
function occurrence(
  localDate: string,
  startTime: string,
  endTime: string,
  state: ScheduleState,
  timeZone: string,
): Segment | null {
  const startMinutes = parseWallTime(startTime)
  const endMinutes = parseWallTime(endTime)
  if (startMinutes === null || endMinutes === null) return null

  // Ending at or before it starts means it ran past midnight into the next day.
  const endDate = endMinutes <= startMinutes ? addCalendarDays(localDate, 1) : localDate

  const startAt = zonedTimeToUtc(localDate, formatWallTime(startMinutes), timeZone)
  const endAt = zonedTimeToUtc(endDate, formatWallTime(endMinutes), timeZone)
  if (!startAt || !endAt) return null

  const start = startAt.getTime()
  const end = endAt.getTime()
  return end > start ? { start, end, state } : null
}

/**
 * Every sleep and work block that touches the window.
 *
 * Walks the local date before, of, and after the window start. The day before
 * matters: an overnight block that began yesterday evening is still running
 * when the window opens, and looking only at today would lose its first half.
 */
export function projectBusy(
  schedule: WallSchedule,
  timeZone: string,
  window: DayWindow,
): Segment[] {
  const anchor = dayKey(new Date(window.start), timeZone)
  const segments: Segment[] = []

  for (const offset of [-1, 0, 1]) {
    const localDate = addCalendarDays(anchor, offset)

    const sleep = occurrence(localDate, schedule.sleepStart, schedule.sleepEnd, 'asleep', timeZone)
    if (sleep) segments.push(sleep)

    if (schedule.hasWork && schedule.workStart && schedule.workEnd) {
      const work = occurrence(localDate, schedule.workStart, schedule.workEnd, 'working', timeZone)
      if (work) segments.push(work)
    }
  }

  return segments
    .map((segment) => clip(segment, window))
    .filter((segment): segment is Segment => segment !== null)
    .sort((a, b) => a.start - b.start)
}

/** Merges overlapping and touching spans into a flat, sorted cover. */
export function unionSpans(spans: Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start)
  const merged: Span[] = []

  for (const span of sorted) {
    const last = merged[merged.length - 1]
    if (last && span.start <= last.end) last.end = Math.max(last.end, span.end)
    else merged.push({ start: span.start, end: span.end })
  }

  return merged
}

/** Everything in the window that is neither sleep nor work. */
export function freeSpans(busy: Span[], window: DayWindow): Span[] {
  const covered = unionSpans(busy)
  const gaps: Span[] = []
  let cursor = window.start

  for (const span of covered) {
    if (span.start > cursor) gaps.push({ start: cursor, end: span.start })
    cursor = Math.max(cursor, span.end)
  }
  if (cursor < window.end) gaps.push({ start: cursor, end: window.end })

  return gaps
}

/** A full, gapless cover of the window: busy blocks plus the free time. */
export function projectDay(
  schedule: WallSchedule,
  timeZone: string,
  window: DayWindow,
): Segment[] {
  const busy = projectBusy(schedule, timeZone, window)
  const free = freeSpans(busy, window).map(
    (span): Segment => ({ ...span, state: 'free' }),
  )
  return [...busy, ...free].sort((a, b) => a.start - b.start)
}

/** Where two sets of spans genuinely coincide in real time. */
export function intersectSpans(a: Span[], b: Span[]): Span[] {
  const left = unionSpans(a)
  const right = unionSpans(b)
  const out: Span[] = []

  let i = 0
  let j = 0
  while (i < left.length && j < right.length) {
    const start = Math.max(left[i]!.start, right[j]!.start)
    const end = Math.min(left[i]!.end, right[j]!.end)
    if (end > start) out.push({ start, end })
    if (left[i]!.end < right[j]!.end) i += 1
    else j += 1
  }

  return out
}

/* --- positioning ----------------------------------------------------------- */

/** An instant as a percentage across the window. The single source of truth
 *  for every horizontal position in the visualisation. */
export function percentIn(instant: number, window: DayWindow): number {
  const span = window.end - window.start
  if (span <= 0) return 0
  return Math.min(100, Math.max(0, ((instant - window.start) / span) * 100))
}

export function stateAt(segments: Segment[], instant: number): ScheduleState | null {
  const found = segments.find(
    (segment) => instant >= segment.start && instant < segment.end,
  )
  return found ? found.state : null
}

/**
 * The instant the owner's local date rolls over inside the window, if it does.
 *
 * Used to mark the point where the other person's row stops being "today" for
 * them - without it, a row reading 22:00 then 01:00 looks like a mistake.
 */
export function localDayChange(timeZone: string, window: DayWindow): number | null {
  const startDate = dayKey(new Date(window.start), timeZone)
  const next = zonedTimeToUtc(addCalendarDays(startDate, 1), '00:00', timeZone)
  if (!next) return null

  const instant = next.getTime()
  return instant > window.start && instant < window.end ? instant : null
}
