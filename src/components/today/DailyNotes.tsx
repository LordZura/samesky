'use client'

import { useActionState, useEffect, useState } from 'react'
import Link from 'next/link'
import { addNote, deleteNote } from '@/server/actions/today'
import { idle, type ActionResult } from '@/lib/action-result'
import { relativeDay, formatClock } from '@/lib/date'
import { Panel } from '@/components/ui/Panel'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { CharCount, Field, TextArea } from '@/components/ui/Field'
import { DangerAction } from '@/components/ui/DangerAction'
import { EmptyState } from '@/components/ui/EmptyState'
import { limits } from '@/config/site'
import { cn } from '@/lib/cn'

export type NoteView = {
  id: string
  body: string
  authorId: string
  authorName: string
  authorHue: number
  createdAt: string
}

/**
 * Small things left for each other during the day.
 *
 * Deliberately not one-per-day: the name describes the habit, not a
 * constraint. Leave three in an afternoon if that is how the afternoon went.
 */
export function DailyNotes({
  notes,
  viewerId,
  serverNow,
  timeZone,
  total,
}: {
  notes: NoteView[]
  viewerId: string
  serverNow: string
  timeZone: string
  total: number
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(addNote, idle)
  const [body, setBody] = useState('')
  const now = new Date(serverNow)

  const saved = state.ok && state.data !== undefined
  useEffect(() => {
    if (saved) setBody('')
  }, [saved])

  return (
    <Panel
      label="little notes"
      action={
        total > notes.length ? (
          <Link
            href="/today/notes"
            className="text-xs text-mist-400 underline decoration-dotted underline-offset-4 transition-colors hover:text-mist-200"
          >
            all {total}
          </Link>
        ) : null
      }
    >
      <form action={formAction} className="flex flex-col gap-3">
        <Field
          label="leave a note"
          htmlFor="note-body"
          hideLabel
          hint={body.length > 0 ? <CharCount value={body} max={limits.note.body} /> : undefined}
          error={state.ok === false ? state.error : null}
        >
          <TextArea
            id="note-body"
            name="body"
            required
            maxLength={limits.note.body}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            className="min-h-20"
            placeholder="leave something small"
            aria-label="leave a note"
          />
        </Field>
        <div>
          <SubmitButton size="sm" pendingLabel="leaving it...">
            leave it
          </SubmitButton>
        </div>
      </form>

      <div className="mt-5">
        {notes.length === 0 ? (
          <EmptyState title="nothing yet today" className="border-night-400/40 py-7">
            whatever gets left here stays, so it is worth leaving something.
          </EmptyState>
        ) : (
          <ul className="flex flex-col gap-3">
            {notes.map((note, index) => (
              <NoteItem
                key={note.id}
                note={note}
                mine={note.authorId === viewerId}
                now={now}
                timeZone={timeZone}
                tilt={index % 2 === 0 ? -0.3 : 0.3}
              />
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}

export function NoteItem({
  note,
  mine,
  now,
  timeZone,
  tilt = 0,
}: {
  note: NoteView
  mine: boolean
  now: Date
  timeZone: string
  tilt?: number
}) {
  const created = new Date(note.createdAt)

  return (
    <li>
      <article
        className={cn('paper paper-grain rounded-xl px-4 py-3')}
        style={tilt ? { rotate: `${tilt}deg` } : undefined}
      >
        <p className="whitespace-pre-line text-pretty leading-relaxed text-ink-soft">{note.body}</p>
        <footer className="mt-2.5 flex items-center justify-between gap-3">
          <span className="annotation flex items-center gap-1.5 text-ink-faint">
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ background: `hsl(${note.authorHue} 65% 55%)` }}
            />
            {mine ? 'you' : note.authorName}
            <span aria-hidden="true">·</span>
            <time dateTime={note.createdAt}>
              {relativeDay(created, now, timeZone)} {formatClock(created, timeZone)}
            </time>
          </span>

          {mine ? (
            <DangerAction
              action={deleteNote}
              id={note.id}
              tone="paper"
              label="delete"
              confirmLabel="delete?"
              iconOnly
            />
          ) : null}
        </footer>
      </article>
    </li>
  )
}
