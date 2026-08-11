'use client'

import { useActionState, useEffect, useMemo, useState, useTransition } from 'react'
import { updateProfile } from '@/server/actions/profile'
import { clearSchedule, saveSchedule } from '@/server/actions/schedule'
import { idle, type ActionResult } from '@/lib/action-result'
import { commonTimeZones, formatClock } from '@/lib/date'
import { validateSchedule, type WallSchedule } from '@/lib/schedule'
import { Sheet } from '@/components/ui/Sheet'
import { Field, Select, TextInput } from '@/components/ui/Field'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { SignOutIcon } from '@/components/marks/Icons'
import { switchProfile } from '@/server/actions/session'
import { cn } from '@/lib/cn'
import type { Profile } from '@/types/database'

/**
 * Everything a person needs to maintain about themselves, behind one button:
 * name, nickname, timezone, their colour, their day, and the way out.
 *
 * The contents only mount once the sheet opens, which keeps ~400 timezone
 * options out of the HTML of every single page.
 *
 * The two forms are siblings rather than one big form: profile and schedule
 * are separate actions with separate validation, and nesting forms is invalid
 * HTML. Neither closes the sheet on save, so you can set your name and your
 * day in one sitting.
 */
export function AccountMenu({
  viewer,
  schedule,
}: {
  viewer: Profile
  schedule: WallSchedule | null
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full p-1 pr-1 transition-opacity duration-200 hover:opacity-80 focus-visible:outline-2"
      >
        <span className="sr-only">your profile and settings</span>
        <Avatar profile={viewer} size="md" />
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="you"
        description="how you show up in here"
      >
        {open ? (
          <div className="flex flex-col gap-5 pb-2">
            <ProfileForm viewer={viewer} />

            <hr className="hairline border-t" />

            <ScheduleForm schedule={schedule} timeZone={viewer.timezone} />

            <hr className="hairline border-t" />

            {/* Outside both forms, pointed at the hidden one in the layout. */}
            <div>
              <Button
                type="submit"
                form="switch-form"
                variant="quiet"
                size="sm"
                className="gap-2 text-mist-400"
              >
                <SignOutIcon className="size-4" />
                not you? switch
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  )
}

/** "saved", briefly, so a save that changes nothing visible still confirms. */
function SavedFlag({ state }: { state: ActionResult }) {
  const [shown, setShown] = useState(false)
  const saved = state.ok && state.data !== undefined

  useEffect(() => {
    if (!saved) return
    setShown(true)
    const timer = setTimeout(() => setShown(false), 2600)
    return () => clearTimeout(timer)
  }, [saved, state])

  if (state.ok === false) {
    return (
      <p role="alert" className="text-sm text-danger-300">
        {state.error}
      </p>
    )
  }
  if (!shown) return null
  return (
    <p role="status" className="text-sm text-iris-300">
      saved
    </p>
  )
}

function ProfileForm({ viewer }: { viewer: Profile }) {
  const [state, formAction] = useActionState<ActionResult, FormData>(updateProfile, idle)
  const [hue, setHue] = useState(viewer.hue)
  const [timezone, setTimezone] = useState(viewer.timezone)
  const zones = useMemo(() => commonTimeZones(), [])

  // The browser knows where it is; offer that rather than making someone
  // hunt through a list of four hundred cities.
  const detected = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone
    } catch {
      return null
    }
  }, [])

  const options = useMemo(() => {
    const set = new Set(zones)
    set.add(viewer.timezone)
    if (detected) set.add(detected)
    return [...set].sort()
  }, [zones, viewer.timezone, detected])

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="name" htmlFor="display_name">
        <TextInput
          id="display_name"
          name="display_name"
          defaultValue={viewer.display_name}
          maxLength={40}
          required
          autoComplete="name"
        />
      </Field>

      <Field label="nickname" htmlFor="nickname" hint="what you get called in here">
        <TextInput
          id="nickname"
          name="nickname"
          defaultValue={viewer.nickname ?? ''}
          maxLength={40}
          placeholder="optional"
        />
      </Field>

      <Field
        label="timezone"
        htmlFor="timezone"
        hint={
          <>
            it is <span className="tabular">{formatClock(new Date(), timezone)}</span> there
            {detected && detected !== timezone ? (
              <>
                {' - '}
                <button
                  type="button"
                  onClick={() => setTimezone(detected)}
                  className="text-iris-300 underline underline-offset-2"
                >
                  use {detected}
                </button>
              </>
            ) : null}
          </>
        }
      >
        <Select
          id="timezone"
          name="timezone"
          value={timezone}
          onChange={(event) => setTimezone(event.target.value)}
        >
          {options.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="your colour" htmlFor="hue" hint="the light that means you across the site">
        <div className="flex items-center gap-3">
          <input
            id="hue"
            name="hue"
            type="range"
            min={0}
            max={360}
            step={1}
            value={hue}
            onChange={(event) => setHue(Number(event.target.value))}
            className="h-11 w-full cursor-pointer appearance-none bg-transparent [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-mist-100 [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-mist-100"
            style={{
              backgroundImage:
                'linear-gradient(90deg, hsl(0 80% 60%), hsl(60 80% 60%), hsl(120 80% 60%), hsl(180 80% 60%), hsl(240 80% 60%), hsl(300 80% 60%), hsl(360 80% 60%))',
              backgroundSize: '100% 0.375rem',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              borderRadius: '9999px',
            }}
          />
          <span
            aria-hidden="true"
            className="size-8 shrink-0 rounded-full"
            style={{
              background: `radial-gradient(circle at 35% 25%, hsl(${hue} 85% 68%), hsl(${hue} 70% 42%))`,
              boxShadow: `0 0 16px -2px hsl(${hue} 85% 60% / 0.7)`,
            }}
          />
        </div>
      </Field>

      <SavedFlag state={state} />

      <div className="flex items-center gap-3">
        <SubmitButton pendingLabel="saving...">save</SubmitButton>
      </div>
    </form>
  )
}

const DEFAULT_SCHEDULE = {
  sleepStart: '23:00',
  sleepEnd: '07:00',
  workStart: '09:00',
  workEnd: '17:00',
}

/**
 * "your day" - the repeating shape that drives the shared timeline on the
 * homepage.
 *
 * Everything is entered as your own wall clock; the homepage does the work of
 * placing it on shared, absolute time. The same pure validator the server uses
 * also runs here as you type, so an overlap is caught before you press save
 * rather than after.
 */
function ScheduleForm({
  schedule,
  timeZone,
}: {
  schedule: WallSchedule | null
  timeZone: string
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(saveSchedule, idle)
  const [clearing, startClearing] = useTransition()

  const [sleepStart, setSleepStart] = useState(schedule?.sleepStart ?? DEFAULT_SCHEDULE.sleepStart)
  const [sleepEnd, setSleepEnd] = useState(schedule?.sleepEnd ?? DEFAULT_SCHEDULE.sleepEnd)
  const [hasWork, setHasWork] = useState(schedule?.hasWork ?? false)
  const [workStart, setWorkStart] = useState(
    schedule?.workStart ?? DEFAULT_SCHEDULE.workStart,
  )
  const [workEnd, setWorkEnd] = useState(schedule?.workEnd ?? DEFAULT_SCHEDULE.workEnd)

  const liveError = useMemo(() => {
    const result = validateSchedule({ sleepStart, sleepEnd, hasWork, workStart, workEnd })
    return result.ok ? null : result.error
  }, [sleepStart, sleepEnd, hasWork, workStart, workEnd])

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div>
        <h3 className="font-display text-lg lowercase text-mist-100">your day</h3>
        <p className="mt-1 text-sm text-mist-400">
          set this in your own local time ({timeZone}). it repeats every day, and everything
          outside sleep and work counts as free.
        </p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-mist-300">sleep</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field label="from" htmlFor="sleep_start">
            <TextInput
              id="sleep_start"
              name="sleep_start"
              type="time"
              required
              value={sleepStart}
              onChange={(event) => setSleepStart(event.target.value)}
            />
          </Field>
          <Field label="until" htmlFor="sleep_end">
            <TextInput
              id="sleep_end"
              name="sleep_end"
              type="time"
              required
              value={sleepEnd}
              onChange={(event) => setSleepEnd(event.target.value)}
            />
          </Field>
        </div>
        <p className="text-xs text-mist-500">crossing midnight is fine - 23:30 until 07:30.</p>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">work</legend>

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-mist-300">
          <input
            type="checkbox"
            name="has_work"
            checked={hasWork}
            onChange={(event) => setHasWork(event.target.checked)}
            className="size-4 shrink-0 accent-iris-500"
          />
          i have work hours
        </label>

        <div
          className={cn(
            'grid grid-cols-2 gap-3 transition-opacity duration-200',
            !hasWork && 'pointer-events-none opacity-40',
          )}
        >
          <Field label="from" htmlFor="work_start">
            <TextInput
              id="work_start"
              name="work_start"
              type="time"
              disabled={!hasWork}
              required={hasWork}
              value={workStart}
              onChange={(event) => setWorkStart(event.target.value)}
            />
          </Field>
          <Field label="until" htmlFor="work_end">
            <TextInput
              id="work_end"
              name="work_end"
              type="time"
              disabled={!hasWork}
              required={hasWork}
              value={workEnd}
              onChange={(event) => setWorkEnd(event.target.value)}
            />
          </Field>
        </div>
      </fieldset>

      {liveError ? (
        <p role="status" className="text-sm text-ember-400">
          {liveError}
        </p>
      ) : (
        <SavedFlag state={state} />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="saving..." disabled={Boolean(liveError)}>
          save my day
        </SubmitButton>

        {schedule ? (
          <button
            type="button"
            disabled={clearing}
            onClick={() => startClearing(() => void clearSchedule())}
            className="text-xs text-mist-500 underline decoration-dotted underline-offset-4 transition-colors hover:text-mist-300 disabled:opacity-50"
          >
            {clearing ? 'removing...' : 'remove my day'}
          </button>
        ) : null}
      </div>
    </form>
  )
}

/** Bound to the hidden form in the layout, so the switch control can live
 *  inside the sheet without nesting one form in another. */
export function SwitchProfileForm() {
  return <form id="switch-form" action={switchProfile} className="hidden" />
}
