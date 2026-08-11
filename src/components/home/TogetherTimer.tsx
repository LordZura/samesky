'use client'

import { useActionState, useEffect, useState } from 'react'
import { setRelationshipStart } from '@/server/actions/profile'
import { idle, type ActionResult } from '@/lib/action-result'
import { calendarDiff, dayKey, daysBetween, parseCalendarDate, zonedParts } from '@/lib/date'
import { useNow } from '@/hooks/useNow'
import { CountUp } from '@/components/ui/CountUp'
import { Panel } from '@/components/ui/Panel'
import { Field, TextInput } from '@/components/ui/Field'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { Button } from '@/components/ui/Button'

/**
 * How long we have been together, in calendar units.
 *
 * "Today" is resolved in the viewer's own timezone, so the day rolls over
 * when their day does. The arithmetic itself lives in lib/date and is anchored
 * on clamped month addition, which is what makes 31 Jan -> 1 Mar read as
 * "1 month, 1 day" instead of going negative.
 */
export function TogetherTimer({
  startDate,
  timeZone,
  serverNow,
  canEdit,
}: {
  startDate: string | null
  timeZone: string
  serverNow: string
  canEdit: boolean
}) {
  // Half a minute is plenty: this only needs to notice midnight passing.
  const now = useNow(30_000, serverNow)
  const [editing, setEditing] = useState(false)
  const start = parseCalendarDate(startDate)

  // `now` begins life as the server's instant, so this date bound matches
  // between the server and the client's first render.
  const today = dayKey(now, timeZone)

  if (editing) {
    return (
      <Panel label="together">
        <StartDateForm
          today={today}
          current={startDate}
          onDone={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      </Panel>
    )
  }

  if (!start) {
    return (
      <Panel label="together">
        {canEdit ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-mist-400">
              this counts from the day it started. it just needs the date.
            </p>
            <Button size="sm" onClick={() => setEditing(true)}>
              set the day
            </Button>
          </div>
        ) : (
          <p className="text-sm text-mist-400">the first day has not been set yet.</p>
        )}
      </Panel>
    )
  }

  const parts = zonedParts(now, timeZone)
  const { years, months, days } = calendarDiff(start, parts)
  const total = daysBetween(start, parts)

  const units: Array<{ value: number; label: string }> = [
    { value: years, label: years === 1 ? 'year' : 'years' },
    { value: months, label: months === 1 ? 'month' : 'months' },
    { value: days, label: days === 1 ? 'day' : 'days' },
  ]
  // Drop leading zeroes so a two-week-old relationship does not read "0 years".
  const firstMeaningful = units.findIndex((u) => u.value > 0)
  const shown = firstMeaningful === -1 ? units.slice(2) : units.slice(firstMeaningful)

  return (
    <Panel
      label="together"
      action={
        canEdit ? (
          <Button size="sm" variant="quiet" onClick={() => setEditing(true)}>
            change
          </Button>
        ) : null
      }
    >
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        {shown.map((unit) => (
          <span key={unit.label} className="flex items-baseline gap-1.5">
            <span className="tabular font-display text-3xl leading-none text-mist-100 sm:text-4xl">
              {unit.value}
            </span>
            <span className="text-sm lowercase text-mist-400">{unit.label}</span>
          </span>
        ))}
      </div>

      <p className="annotation mt-3 text-mist-400">
        <CountUp value={total} /> days, and counting
      </p>
    </Panel>
  )
}

function StartDateForm({
  today,
  current,
  onDone,
  onCancel,
}: {
  today: string
  current: string | null
  onDone: () => void
  onCancel: () => void
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(setRelationshipStart, idle)

  const saved = state.ok && state.data !== undefined
  useEffect(() => {
    if (saved) onDone()
  }, [saved, onDone])

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Field
        label="the first day"
        htmlFor="relationship_start"
        error={state.ok === false ? state.error : null}
      >
        <TextInput
          id="relationship_start"
          name="relationship_start"
          type="date"
          required
          max={today}
          defaultValue={current ?? ''}
          autoFocus
        />
      </Field>
      <div className="flex items-center gap-2">
        <SubmitButton size="sm" pendingLabel="saving...">
          save
        </SubmitButton>
        <Button size="sm" variant="quiet" onClick={onCancel}>
          cancel
        </Button>
      </div>
    </form>
  )
}
