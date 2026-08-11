'use client'

import { useMemo, type CSSProperties } from 'react'
import { dayKey, formatClock, formatShortDay, zonedTimeToUtc } from '@/lib/date'
import {
  dayWindow,
  intersectSpans,
  localDayChange,
  percentIn,
  projectDay,
  stateAt,
  type ScheduleState,
  type Segment,
  type Span,
  type WallSchedule,
} from '@/lib/schedule'
import { useNow } from '@/hooks/useNow'
import { Panel } from '@/components/ui/Panel'
import { cn } from '@/lib/cn'

export type DayPerson = {
  id: string
  name: string
  hue: number
  timeZone: string
  schedule: WallSchedule | null
  isViewer: boolean
}

/** Half of the track height, so the marker's dots land on the track centres. */
const TRACK_CENTRE = '1.125rem'

/**
 * "our day" - two people's schedules on one shared axis of real time.
 *
 * The whole point is the vertical comparison, so both rows are drawn against
 * a single window: the viewer's own calendar day, as absolute instants. Each
 * person's wall-clock schedule is projected into that window from their own
 * timezone, which is why two people who both "work nine to five" show their
 * work blocks in different places - and why the two current-time dots line up
 * exactly, because there is only one of them, positioned once.
 *
 * Note the window is not assumed to be 24 hours: on a daylight-saving day the
 * viewer's local day really is 23 or 25 hours long, and every position here is
 * a fraction of its true duration.
 */
export function OurDay({
  people,
  viewerTimeZone,
  serverNow,
}: {
  people: DayPerson[]
  viewerTimeZone: string
  serverNow: string
}) {
  // Minute resolution is all this needs, and useNow already pauses in a
  // background tab and hydrates from the server's instant.
  const now = useNow(60_000, serverNow)

  const view = useMemo(() => {
    const window = dayWindow(now, viewerTimeZone)
    const instant = now.getTime()

    const rows = people.map((person) => {
      const segments = person.schedule
        ? projectDay(person.schedule, person.timeZone, window)
        : []
      return {
        person,
        segments,
        free: segments.filter((segment) => segment.state === 'free') as Span[],
        state: person.schedule ? stateAt(segments, instant) : null,
        dayChange: localDayChange(person.timeZone, window),
      }
    })

    const bothScheduled = rows.length === 2 && rows.every((row) => row.person.schedule)
    const mutual = bothScheduled ? intersectSpans(rows[0]!.free, rows[1]!.free) : []

    // Ticks are the viewer's own six-hour marks, resolved to real instants, so
    // their labels read as round numbers while the positions stay honest.
    const tickDate = dayKey(new Date(window.start), viewerTimeZone)
    const ticks = ['00:00', '06:00', '12:00', '18:00']
      .map((time) => zonedTimeToUtc(tickDate, time, viewerTimeZone))
      .filter((date): date is Date => date !== null)
      .map((date) => date.getTime())
      .filter((tick) => tick >= window.start && tick < window.end)

    return { window, rows, mutual, ticks, nowPercent: percentIn(instant, window) }
  }, [now, people, viewerTimeZone])

  const { window, rows, mutual, ticks, nowPercent } = view
  const summary = summarise(rows)

  return (
    <Panel label="our day">
      <p className="mb-4 font-display text-xl leading-snug lowercase text-mist-100 sm:text-2xl">
        {summary}
      </p>

      <div className="relative">
        {rows.map((row, index) => (
          <div key={row.person.id}>
            {/* Row two is mirrored, so both tracks sit against the shared band. */}
            {index === 0 ? <PersonHeader row={row} now={now} /> : null}

            {index === 1 ? (
              <MutualBand mutual={mutual} window={window} />
            ) : null}

            {index === 1 ? <Ticks ticks={ticks} window={window} person={row.person} above /> : null}

            <Track row={row} window={window} />

            {index === 0 ? <Ticks ticks={ticks} window={window} person={row.person} /> : null}

            {index === 1 ? <PersonHeader row={row} now={now} mirrored /> : null}
          </div>
        ))}

        {/*
          One positioned element for the marker, so both dots inherit the same
          `left` rather than each computing its own. They cannot drift apart.
        */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 transition-[left] duration-700 ease-[var(--ease-out-soft)]"
          style={{ left: `${nowPercent}%` }}
        >
          <span
            className="absolute -left-px w-0.5 rounded-full"
            style={{
              top: TRACK_CENTRE,
              bottom: TRACK_CENTRE,
              background:
                'linear-gradient(180deg, hsl(var(--hue-a) 80% 70% / 0.55), hsl(var(--hue-b) 80% 72% / 0.55))',
            }}
          />
          {rows.map((row, index) => (
            <NowDot
              key={row.person.id}
              hue={row.person.hue}
              position={index === 0 ? 'top' : 'bottom'}
            />
          ))}
        </div>
      </div>

      <Legend />
    </Panel>
  )
}

/* --- rows ------------------------------------------------------------------ */

type Row = {
  person: DayPerson
  segments: Segment[]
  free: Span[]
  state: ScheduleState | null
  dayChange: number | null
}

function PersonHeader({ row, now, mirrored }: { row: Row; now: Date; mirrored?: boolean }) {
  const { person, state } = row
  return (
    <div
      className={cn(
        'flex items-baseline justify-between gap-3',
        mirrored ? 'mt-2' : 'mb-2',
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full"
          style={{
            background: `hsl(${person.hue} 85% 72%)`,
            boxShadow: `0 0 8px 1px hsl(${person.hue} 85% 66% / 0.6)`,
          }}
        />
        <span className="truncate text-sm lowercase text-mist-200">
          {person.name}
          {person.isViewer ? <span className="text-mist-500"> (you)</span> : null}
        </span>
        <span className="annotation shrink-0 text-mist-500">
          {state ? stateWord(state) : 'not set'}
        </span>
      </span>

      <time
        dateTime={now.toISOString()}
        className="tabular shrink-0 text-sm text-mist-300"
        title={person.timeZone}
      >
        {formatClock(now, person.timeZone)}
      </time>
    </div>
  )
}

function Track({ row, window }: { row: Row; window: { start: number; end: number } }) {
  const { person, segments, dayChange } = row

  if (!person.schedule) {
    return (
      <div
        className="flex h-9 items-center justify-center rounded-xl border border-dashed border-night-400/60"
        role="img"
        aria-label={
          person.isViewer
            ? 'you have not set your day yet'
            : `${person.name} has not set their day yet`
        }
      >
        <span className="annotation text-mist-500">schedule not set</span>
      </div>
    )
  }

  return (
    <div
      className="relative h-9 overflow-hidden rounded-xl bg-night-900 ring-1 ring-inset ring-night-400/50"
      role="img"
      aria-label={describeRow(person, segments)}
    >
      {segments.map((segment) => {
        const left = percentIn(segment.start, window)
        const width = percentIn(segment.end, window) - left
        if (width <= 0) return null
        return (
          <span
            key={`${segment.state}-${segment.start}`}
            className="absolute inset-y-0"
            style={{ left: `${left}%`, width: `${width}%`, ...stateStyle(segment.state) }}
          />
        )
      })}

      {/* Where this person's own date rolls over inside the shared window. */}
      {dayChange !== null ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 w-px bg-mist-200/45"
          style={{ left: `${percentIn(dayChange, window)}%` }}
        />
      ) : null}
    </div>
  )
}

/**
 * Local clock labels at shared instants.
 *
 * The positions are the same on both rows; the printed times are not, and that
 * difference is the entire point of the panel. Alternate labels drop out on
 * narrow screens rather than overlapping.
 */
function Ticks({
  ticks,
  window,
  person,
  above,
}: {
  ticks: number[]
  window: { start: number; end: number }
  person: DayPerson
  above?: boolean
}) {
  const dayChange = localDayChange(person.timeZone, window)

  return (
    <div className={cn('relative h-4', above ? 'mb-1' : 'mt-1')} aria-hidden="true">
      {ticks.map((tick, index) => {
        const percent = percentIn(tick, window)
        const transform =
          percent <= 0 ? 'translateX(0)' : percent >= 100 ? 'translateX(-100%)' : 'translateX(-50%)'

        // A tick after this person's midnight belongs to their next date.
        const rolled = dayChange !== null && tick >= dayChange

        return (
          <span
            key={tick}
            className={cn(
              'tabular absolute top-0 text-[0.625rem] leading-4 text-mist-500',
              index % 2 === 1 && 'hidden sm:inline',
            )}
            style={{ left: `${percent}%`, transform }}
          >
            {formatClock(new Date(tick), person.timeZone)}
            {rolled ? (
              <span className="ml-1 text-mist-600">
                {formatShortDay(new Date(tick), person.timeZone).slice(0, 3)}
              </span>
            ) : null}
          </span>
        )
      })}
    </div>
  )
}

/** The light between the rows: where both people are free at the same instant. */
function MutualBand({ mutual, window }: { mutual: Span[]; window: { start: number; end: number } }) {
  return (
    <div className="relative h-6" aria-hidden="true">
      {mutual.map((span) => {
        const left = percentIn(span.start, window)
        const width = percentIn(span.end, window) - left
        if (width <= 0) return null
        return (
          <span
            key={span.start}
            className="absolute inset-y-0 rounded-full"
            style={{
              left: `${left}%`,
              width: `${width}%`,
              background:
                'linear-gradient(180deg, hsl(var(--hue-a) 85% 70% / 0.16), hsl(var(--hue-b) 85% 72% / 0.16))',
              boxShadow: '0 0 16px 1px hsl(var(--hue-b) 85% 68% / 0.18)',
            }}
          />
        )
      })}
    </div>
  )
}

function NowDot({ hue, position }: { hue: number; position: 'top' | 'bottom' }) {
  return (
    <>
      <span
        className="motion-only absolute size-4 -translate-x-1/2 rounded-full animate-[pulse-dot_2.8s_ease-in-out_infinite]"
        style={{
          [position]: TRACK_CENTRE,
          transform: `translate(-50%, ${position === 'top' ? '-50%' : '50%'})`,
          border: `1px solid hsl(${hue} 90% 74% / 0.5)`,
        }}
      />
      <span
        className="absolute size-2.5 rounded-full ring-2 ring-night-950"
        style={{
          [position]: TRACK_CENTRE,
          transform: `translate(-50%, ${position === 'top' ? '-50%' : '50%'})`,
          background: `hsl(${hue} 95% 82%)`,
          boxShadow: `0 0 10px 2px hsl(${hue} 90% 68% / 0.75)`,
        }}
      />
    </>
  )
}

function Legend() {
  const states: ScheduleState[] = ['asleep', 'working', 'free']
  return (
    <ul className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      {states.map((state) => (
        <li key={state} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-3 w-6 rounded-[3px] ring-1 ring-inset ring-night-400/60"
            style={stateStyle(state)}
          />
          <span className="text-2xs lowercase text-mist-400">{state}</span>
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-3 w-6 rounded-full"
          style={{
            background:
              'linear-gradient(180deg, hsl(var(--hue-a) 85% 70% / 0.3), hsl(var(--hue-b) 85% 72% / 0.3))',
          }}
        />
        <span className="text-2xs lowercase text-mist-400">both free</span>
      </li>
    </ul>
  )
}

/* --- presentation helpers -------------------------------------------------- */

/**
 * Texture as well as colour.
 *
 * Sleep and work carry stripes at opposing angles and free is flat, so the
 * three states stay tellable apart without relying on hue - which also keeps
 * them distinct from the per-person colours used for names and dots.
 */
function stateStyle(state: ScheduleState): CSSProperties {
  switch (state) {
    case 'asleep':
      return {
        backgroundImage:
          'repeating-linear-gradient(45deg, var(--color-night-500) 0 5px, var(--color-night-600) 5px 10px)',
      }
    case 'working':
      return {
        backgroundImage:
          'repeating-linear-gradient(-45deg, color-mix(in oklab, var(--color-ember-500) 55%, transparent) 0 4px, color-mix(in oklab, var(--color-ember-500) 26%, transparent) 4px 9px)',
      }
    case 'free':
      return {
        backgroundImage:
          'linear-gradient(180deg, color-mix(in oklab, var(--color-iris-400) 46%, transparent), color-mix(in oklab, var(--color-iris-500) 30%, transparent))',
      }
  }
}

function stateWord(state: ScheduleState): string {
  return state === 'free' ? 'free' : state === 'asleep' ? 'asleep' : 'working'
}

function summarise(rows: Row[]): string {
  const [a, b] = rows
  if (!a) return 'nothing to show yet'

  if (!b) {
    if (!a.person.schedule || !a.state) return 'you have not set your day yet'
    return `you are ${stateWord(a.state)}`
  }

  const aSet = Boolean(a.person.schedule) && a.state !== null
  const bSet = Boolean(b.person.schedule) && b.state !== null

  if (!aSet && !bSet) return 'neither of you has set a day yet'
  if (!aSet) return 'you have not set your day yet'
  if (!bSet) return `${b.person.name} has not set their day yet`

  if (a.state === b.state) {
    if (a.state === 'free') return 'both free right now'
    if (a.state === 'asleep') return 'both asleep'
    return 'both working'
  }

  const first = a.person.isViewer
    ? `you are ${stateWord(a.state!)}`
    : `${a.person.name} is ${stateWord(a.state!)}`

  return `${first} · ${b.person.name} is ${stateWord(b.state!)}`
}

/** A row read out as a sentence, in that person's own local time. */
function describeRow(person: DayPerson, segments: Segment[]): string {
  const parts = segments.map((segment) => {
    const from = formatClock(new Date(segment.start), person.timeZone)
    const to = formatClock(new Date(segment.end), person.timeZone)
    return `${stateWord(segment.state)} ${from} to ${to}`
  })

  const who = person.isViewer ? 'your day' : `${person.name}'s day`
  return parts.length > 0
    ? `${who}, in their own time: ${parts.join(', ')}`
    : `${who} is not set`
}
