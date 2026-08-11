/**
 * Date and timezone helpers.
 *
 * Rules this file follows:
 *   - an *instant* is always a Date / ISO string in UTC
 *   - a *calendar date* is always a 'YYYY-MM-DD' string, never a Date
 *   - anything rendered for a person is formatted with an explicit IANA
 *     timezone, so the server and the browser produce identical output and
 *     React never reports a hydration mismatch
 */

export type CalendarDate = { year: number; month: number; day: number }
export type Duration = { years: number; months: number; days: number }

const DAY_MS = 86_400_000

/* --- timezone-aware primitives -------------------------------------------- */

function safeTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat('en', { timeZone }).format(0)
    return timeZone
  } catch {
    return 'UTC'
  }
}

const partsCache = new Map<string, Intl.DateTimeFormat>()

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  const key = safeTimeZone(timeZone)
  let fmt = partsCache.get(key)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: key,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      // h23 explicitly: `hour12: false` lets some engines fall back to h24,
      // which renders midnight as "24" and quietly breaks day arithmetic.
      hourCycle: 'h23',
    })
    partsCache.set(key, fmt)
  }
  return fmt
}

type ZonedParts = CalendarDate & { hour: number; minute: number; second: number }

/** Wall-clock reading of `instant` in `timeZone`. */
export function zonedParts(instant: Date, timeZone: string): ZonedParts {
  const parts = partsFormatter(timeZone).formatToParts(instant)
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const found = parts.find((p) => p.type === type)
    return found ? Number(found.value) : 0
  }
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  }
}

/** 'YYYY-MM-DD' for `instant` as seen in `timeZone`. */
export function dayKey(instant: Date, timeZone: string): string {
  const { year, month, day } = zonedParts(instant, timeZone)
  return `${year}-${pad(month)}-${pad(day)}`
}

export function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

/** Parses 'YYYY-MM-DD'. Returns null for anything malformed. */
export function parseCalendarDate(value: string | null | undefined): CalendarDate | null {
  if (!value) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  if (month < 1 || month > 12) return null
  if (day < 1 || day > daysInMonth(year, month)) return null
  return { year, month, day }
}

export function formatCalendarDate(d: CalendarDate): string {
  return `${d.year}-${pad(d.month)}-${pad(d.day)}`
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * Calendar arithmetic on a 'YYYY-MM-DD' string, with no timezone involved.
 *
 * Deliberately not "add 24 hours to an instant": a local day is 23 or 25 hours
 * long either side of a daylight-saving change, so anything that walks dates
 * has to walk *dates*.
 */
export function addCalendarDays(value: string, days: number): string {
  const parsed = parseCalendarDate(value)
  if (!parsed) return value
  const shifted = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + days))
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`
}

/** Day number since the epoch, used for exact whole-day arithmetic. */
function dayNumber(d: CalendarDate): number {
  return Math.floor(Date.UTC(d.year, d.month - 1, d.day) / DAY_MS)
}

function addMonthsClamped(d: CalendarDate, n: number): CalendarDate {
  const total = d.year * 12 + (d.month - 1) + n
  const year = Math.floor(total / 12)
  const month = (((total % 12) + 12) % 12) + 1
  return { year, month, day: Math.min(d.day, daysInMonth(year, month)) }
}

/**
 * Calendar difference between two dates, as whole years, months and days.
 *
 * Anchoring on `addMonthsClamped` is what makes the awkward cases right:
 * 31 Jan -> 1 Mar is "1 month, 1 day", not "1 month, -1 day".
 * Returns zeroes if `to` is before `from`.
 */
export function calendarDiff(from: CalendarDate, to: CalendarDate): Duration {
  if (dayNumber(to) < dayNumber(from)) return { years: 0, months: 0, days: 0 }

  let totalMonths = (to.year - from.year) * 12 + (to.month - from.month)
  if (dayNumber(to) < dayNumber(addMonthsClamped(from, totalMonths))) totalMonths -= 1

  const anchor = addMonthsClamped(from, totalMonths)
  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days: dayNumber(to) - dayNumber(anchor),
  }
}

export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return dayNumber(to) - dayNumber(from)
}

/* --- countdowns ------------------------------------------------------------ */

export type Countdown = {
  totalMs: number
  days: number
  hours: number
  minutes: number
  seconds: number
  /** true once the target instant has passed */
  elapsed: boolean
}

export function countdown(target: Date, now: Date): Countdown {
  const totalMs = target.getTime() - now.getTime()
  const clamped = Math.max(0, totalMs)
  const totalSeconds = Math.floor(clamped / 1000)
  return {
    totalMs,
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    elapsed: totalMs <= 0,
  }
}

/* --- formatting ------------------------------------------------------------ */

const cache = new Map<string, Intl.DateTimeFormat>()

function formatter(timeZone: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const tz = safeTimeZone(timeZone)
  const key = `${tz}|${JSON.stringify(options)}`
  let fmt = cache.get(key)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...options })
    cache.set(key, fmt)
  }
  return fmt
}

/** "14:32" — 24-hour everywhere, so no am/pm noise in the layout. */
export function formatClock(instant: Date, timeZone: string): string {
  return formatter(timeZone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(
    instant,
  )
}

/** "sat 10 aug" */
export function formatShortDay(instant: Date, timeZone: string): string {
  return formatter(timeZone, { weekday: 'short', day: 'numeric', month: 'short' })
    .format(instant)
    .replace(/,/g, '')
    .toLowerCase()
}

/** "10 august 2026, 14:32" */
export function formatStamp(instant: Date, timeZone: string): string {
  return formatter(timeZone, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(instant)
    .toLowerCase()
}

/** "10 august 2026" */
export function formatLongDate(instant: Date, timeZone: string): string {
  return formatter(timeZone, { day: 'numeric', month: 'long', year: 'numeric' })
    .format(instant)
    .toLowerCase()
}

/** Formats a calendar date without ever touching a timezone. */
export function formatCalendarLong(value: string, precision: 'day' | 'month' = 'day'): string {
  const d = parseCalendarDate(value)
  if (!d) return value
  const at = new Date(Date.UTC(d.year, d.month - 1, d.day))
  const options: Intl.DateTimeFormatOptions =
    precision === 'month'
      ? { month: 'long', year: 'numeric' }
      : { day: 'numeric', month: 'long', year: 'numeric' }
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options })
    .format(at)
    .toLowerCase()
}

/** '2026-08' -> "august 2026" */
export function formatMonthKey(monthKey: string, withYear = true): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!m) return monthKey
  const at = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1))
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    month: 'long',
    ...(withYear ? { year: 'numeric' } : {}),
  })
    .format(at)
    .toLowerCase()
}

export function monthKeyOf(value: string): string {
  return value.slice(0, 7)
}

/** "just now" / "12m ago" / "3h ago", falling back to a date after a week. */
export function timeAgo(instant: Date, now: Date, timeZone: string): string {
  const diff = now.getTime() - instant.getTime()
  if (diff < 60_000) return 'just now'

  const minutes = Math.floor(diff / 60_000)
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`

  return formatShortDay(instant, timeZone)
}

/** "today" / "yesterday" / "sat 10 aug" — for note and voice-note stamps. */
export function relativeDay(instant: Date, now: Date, timeZone: string): string {
  const a = dayKey(instant, timeZone)
  const b = dayKey(now, timeZone)
  if (a === b) return 'today'
  const yesterday = new Date(now.getTime() - DAY_MS)
  if (a === dayKey(yesterday, timeZone)) return 'yesterday'
  return formatShortDay(instant, timeZone)
}

/**
 * Offset label such as "+2h" / "-5h30" describing `timeZone` relative to
 * `baseZone` at a given instant. Computed from real wall-clock readings, so
 * daylight saving is handled without a timezone database.
 */
export function zoneOffsetLabel(instant: Date, timeZone: string, baseZone: string): string {
  const minutes = zoneOffsetMinutes(instant, timeZone) - zoneOffsetMinutes(instant, baseZone)
  if (minutes === 0) return 'same time'
  const sign = minutes > 0 ? '+' : '−'
  const abs = Math.abs(minutes)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return m === 0 ? `${sign}${h}h` : `${sign}${h}h${pad(m)}`
}

/** Minutes that `timeZone` is ahead of UTC at `instant`, DST included. */
export function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const p = zonedParts(instant, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  // zonedParts resolves to whole seconds, so compare against a truncated base.
  const base = Math.floor(instant.getTime() / 1000) * 1000
  return Math.round((asUtc - base) / 60_000)
}

/**
 * Turns a wall-clock date and time in a given timezone into a real instant.
 *
 * Two passes, because the offset we need depends on the answer: guess by
 * treating the input as UTC, look up what offset that lands in, apply it, then
 * re-check in case the correction crossed a daylight-saving boundary. The only
 * case this cannot resolve is the hour that happens twice when clocks go back,
 * where it settles on one of the two valid instants.
 *
 * Returns null for anything that is not a real date and time.
 */
export function zonedTimeToUtc(
  date: string,
  time: string,
  timeZone: string,
): Date | null {
  if (!parseCalendarDate(date)) return null
  if (!/^\d{2}:\d{2}$/.test(time)) return null

  const guess = Date.parse(`${date}T${time}:00.000Z`)
  if (Number.isNaN(guess)) return null

  const firstOffset = zoneOffsetMinutes(new Date(guess), timeZone)
  let result = guess - firstOffset * 60_000

  const secondOffset = zoneOffsetMinutes(new Date(result), timeZone)
  if (secondOffset !== firstOffset) result = guess - secondOffset * 60_000

  return new Date(result)
}

/** The inverse: the 'YYYY-MM-DD' and 'HH:MM' an instant shows in a zone. */
export function utcToZonedFields(
  instant: Date,
  timeZone: string,
): { date: string; time: string } {
  const p = zonedParts(instant, timeZone)
  return {
    date: `${p.year}-${pad(p.month)}-${pad(p.day)}`,
    time: `${pad(p.hour)}:${pad(p.minute)}`,
  }
}

/** Whether `timeZone` is currently in its night hours — used for a small
 *  "probably asleep" hint next to the other person's clock. */
export function isNightTime(instant: Date, timeZone: string): boolean {
  const { hour } = zonedParts(instant, timeZone)
  return hour >= 23 || hour < 7
}

/** Common IANA zones offered in the profile editor, plus whatever the
 *  browser reports, so nobody has to type one by hand. */
export function commonTimeZones(): string[] {
  const supported = (
    Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
  ).supportedValuesOf
  if (typeof supported === 'function') {
    try {
      return supported('timeZone')
    } catch {
      /* fall through */
    }
  }
  return [
    'UTC',
    'Europe/London',
    'Europe/Berlin',
    'Europe/Madrid',
    'Europe/Warsaw',
    'Europe/Kyiv',
    'Europe/Istanbul',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Sao_Paulo',
    'Asia/Dubai',
    'Asia/Karachi',
    'Asia/Kolkata',
    'Asia/Bangkok',
    'Asia/Jakarta',
    'Asia/Manila',
    'Asia/Singapore',
    'Asia/Hong_Kong',
    'Asia/Tokyo',
    'Asia/Seoul',
    'Australia/Sydney',
    'Pacific/Auckland',
  ]
}
