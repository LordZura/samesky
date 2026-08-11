'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { deleteMeeting, saveMeeting } from '@/server/actions/meetings'
import { idle, type ActionResult } from '@/lib/action-result'
import { countdown, formatLongDate, formatStamp, utcToZonedFields } from '@/lib/date'
import { useNow } from '@/hooks/useNow'
import { Panel } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { Field, TextInput } from '@/components/ui/Field'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { limits } from '@/config/site'
import type { Meeting } from '@/types/database'

const TWO_DAYS_MS = 48 * 60 * 60 * 1000

export function NextMeeting({
  meeting,
  pastMeetings,
  timeZone,
  serverNow,
}: {
  meeting: Meeting | null
  pastMeetings: Meeting[]
  timeZone: string
  serverNow: string
}) {
  const [editing, setEditing] = useState(false)

  return (
    <Panel
      label="next time"
      action={
        <Button size="sm" variant="quiet" onClick={() => setEditing(true)}>
          {meeting ? 'change' : 'set a date'}
        </Button>
      }
    >
      {meeting ? (
        <Countdown meeting={meeting} timeZone={timeZone} serverNow={serverNow} />
      ) : (
        <p className="text-sm text-mist-400">
          nothing on the calendar yet. when there is a date, it lives here and counts down.
        </p>
      )}

      {pastMeetings.length > 0 ? (
        <details className="group mt-4">
          <summary className="annotation cursor-pointer list-none text-mist-500 transition-colors hover:text-mist-300">
            <span className="underline decoration-dotted underline-offset-4">
              {pastMeetings.length === 1 ? 'the time before' : `the ${pastMeetings.length} times before`}
            </span>
          </summary>
          <ul className="mt-3 flex flex-col gap-2 border-l border-night-400/60 pl-3.5">
            {pastMeetings.map((past) => (
              <li key={past.id} className="text-sm text-mist-400">
                <span className="text-mist-300">{formatLongDate(new Date(past.starts_at), timeZone)}</span>
                {past.title ? <span className="text-mist-500"> - {past.title}</span> : null}
                {past.place ? <span className="annotation text-mist-500"> {past.place}</span> : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <MeetingSheet
        open={editing}
        onClose={() => setEditing(false)}
        meeting={meeting}
        timeZone={timeZone}
      />
    </Panel>
  )
}

function Countdown({
  meeting,
  timeZone,
  serverNow,
}: {
  meeting: Meeting
  timeZone: string
  serverNow: string
}) {
  const startsAt = new Date(meeting.starts_at)
  const endsAt = meeting.ends_at
    ? new Date(meeting.ends_at)
    : new Date(startsAt.getTime() + 12 * 60 * 60 * 1000)

  // Second-by-second only when it is close enough for that to mean anything.
  const closeIn = startsAt.getTime() - new Date(serverNow).getTime() < TWO_DAYS_MS
  const now = useNow(closeIn ? 1000 : 30_000, serverNow)

  const left = countdown(startsAt, now)
  const started = left.elapsed
  const over = now.getTime() > endsAt.getTime()

  // The server decides what counts as "next". When this one starts or ends,
  // ask it again rather than letting the page drift out of date.
  const router = useRouter()
  const lastPhase = useRef(started ? (over ? 'over' : 'now') : 'future')
  useEffect(() => {
    const phase = over ? 'over' : started ? 'now' : 'future'
    if (phase !== lastPhase.current) {
      lastPhase.current = phase
      router.refresh()
    }
  }, [started, over, router])

  if (started && !over) {
    return (
      <div>
        <p className="font-display text-2xl leading-tight text-ember-300 sm:text-3xl">
          we are in the same place right now
        </p>
        <p className="annotation mt-2 text-mist-400">
          until {formatStamp(endsAt, timeZone)}
        </p>
        <MeetingDetails meeting={meeting} />
      </div>
    )
  }

  if (over) {
    return <p className="text-sm text-mist-400">that one has been and gone. time for the next.</p>
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <Unit value={left.days} label={left.days === 1 ? 'day' : 'days'} />
        <Unit value={left.hours} label="h" tight />
        <Unit value={left.minutes} label="m" tight />
        {closeIn ? <Unit value={left.seconds} label="s" tight muted /> : null}
      </div>

      <p className="annotation mt-3 text-mist-400">{formatStamp(startsAt, timeZone)}</p>
      <MeetingDetails meeting={meeting} />
    </div>
  )
}

function Unit({
  value,
  label,
  tight,
  muted,
}: {
  value: number
  label: string
  tight?: boolean
  muted?: boolean
}) {
  return (
    <span className="flex items-baseline gap-1">
      <span
        className={`tabular font-display leading-none ${
          muted ? 'text-2xl text-mist-300' : 'text-3xl text-mist-100 sm:text-4xl'
        }`}
      >
        {tight ? String(value).padStart(2, '0') : value}
      </span>
      <span className="text-sm lowercase text-mist-400">{label}</span>
    </span>
  )
}

function MeetingDetails({ meeting }: { meeting: Meeting }) {
  if (!meeting.title && !meeting.place) return null
  return (
    <p className="mt-2 text-sm text-mist-300">
      {meeting.title}
      {meeting.title && meeting.place ? <span className="text-mist-500"> - </span> : null}
      {meeting.place ? <span className="text-mist-400">{meeting.place}</span> : null}
    </p>
  )
}

/* --- editor ---------------------------------------------------------------- */

function MeetingSheet({
  open,
  onClose,
  meeting,
  timeZone,
}: {
  open: boolean
  onClose: () => void
  meeting: Meeting | null
  timeZone: string
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(saveMeeting, idle)
  const [removeState, removeAction] = useActionState<ActionResult, FormData>(deleteMeeting, idle)

  useEffect(() => {
    if (state.ok && state.data !== undefined) onClose()
  }, [state, onClose])

  useEffect(() => {
    if (removeState.ok && removeState.data !== undefined) onClose()
  }, [removeState, onClose])

  const start = meeting ? utcToZonedFields(new Date(meeting.starts_at), timeZone) : null
  const end = meeting?.ends_at ? utcToZonedFields(new Date(meeting.ends_at), timeZone) : null

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={meeting ? 'change the date' : 'when do we meet'}
      description={`times are in ${timeZone}`}
    >
      {open ? (
        <>
          <form action={formAction} className="flex flex-col gap-4 pb-2">
            {meeting ? <input type="hidden" name="id" value={meeting.id} /> : null}

            <div className="grid grid-cols-2 gap-3">
              <Field label="date" htmlFor="date">
                <TextInput id="date" name="date" type="date" required defaultValue={start?.date} />
              </Field>
              <Field label="time" htmlFor="time">
                <TextInput id="time" name="time" type="time" defaultValue={start?.time ?? '12:00'} />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="until (optional)" htmlFor="end_date">
                <TextInput id="end_date" name="end_date" type="date" defaultValue={end?.date ?? ''} />
              </Field>
              <Field label="time" htmlFor="end_time" hideLabel>
                <TextInput
                  id="end_time"
                  name="end_time"
                  type="time"
                  defaultValue={end?.time ?? '12:00'}
                  aria-label="end time"
                />
              </Field>
            </div>

            <Field label="what is it" htmlFor="title" hint="optional">
              <TextInput
                id="title"
                name="title"
                maxLength={limits.meeting.title}
                defaultValue={meeting?.title ?? ''}
                placeholder="two weeks"
              />
            </Field>

            <Field label="where" htmlFor="place" hint="optional">
              <TextInput
                id="place"
                name="place"
                maxLength={limits.meeting.place}
                defaultValue={meeting?.place ?? ''}
                placeholder="somewhere"
              />
            </Field>

            {state.ok === false ? (
              <p role="alert" className="text-sm text-danger-300">
                {state.error}
              </p>
            ) : null}

            <div className="mt-1">
              <SubmitButton pendingLabel="saving...">save it</SubmitButton>
            </div>
          </form>

          {meeting ? (
            <form action={removeAction} className="mt-2 border-t border-night-400/60 pt-4">
              <input type="hidden" name="id" value={meeting.id} />
              {removeState.ok === false ? (
                <p role="alert" className="mb-2 text-sm text-danger-300">
                  {removeState.error}
                </p>
              ) : null}
              <SubmitButton variant="danger" size="sm" pendingLabel="removing...">
                remove this date
              </SubmitButton>
            </form>
          ) : null}
        </>
      ) : null}
    </Sheet>
  )
}
