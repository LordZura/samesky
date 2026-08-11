'use client'

import { useActionState, useEffect, useState } from 'react'
import { setStatus } from '@/server/actions/today'
import { idle, type ActionResult } from '@/lib/action-result'
import { timeAgo } from '@/lib/date'
import { useNow } from '@/hooks/useNow'
import { Panel } from '@/components/ui/Panel'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { Field, TextInput } from '@/components/ui/Field'
import { EditIcon } from '@/components/marks/Icons'
import { limits } from '@/config/site'
import type { Profile } from '@/types/database'

export type StatusEntry = {
  profileId: string
  body: string
  song: string | null
  updatedAt: string
}

/**
 * One small line each. Not a feed, not a history - the current thing, and
 * when it was last changed.
 */
export function StatusPair({
  members,
  viewerId,
  statuses,
  serverNow,
  timeZone,
}: {
  members: Profile[]
  viewerId: string
  statuses: StatusEntry[]
  serverNow: string
  timeZone: string
}) {
  const now = useNow(60_000, serverNow)

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {members.map((profile) => {
        const status = statuses.find((entry) => entry.profileId === profile.id) ?? null
        const isViewer = profile.id === viewerId
        return (
          <StatusCard
            key={profile.id}
            profile={profile}
            status={status}
            editable={isViewer}
            now={now}
            timeZone={timeZone}
          />
        )
      })}
    </div>
  )
}

function StatusCard({
  profile,
  status,
  editable,
  now,
  timeZone,
}: {
  profile: Profile
  status: StatusEntry | null
  editable: boolean
  now: Date
  timeZone: string
}) {
  const [editing, setEditing] = useState(false)
  const [state, formAction] = useActionState<ActionResult, FormData>(setStatus, idle)

  const saved = state.ok && state.data !== undefined
  useEffect(() => {
    if (saved) setEditing(false)
  }, [saved])

  const name = (profile.nickname || profile.display_name).toLowerCase()

  return (
    <Panel
      label={editable ? 'you' : name}
      action={
        editable && !editing ? (
          <Button size="sm" variant="quiet" onClick={() => setEditing(true)} className="gap-1.5">
            <EditIcon className="size-3.5" />
            {status ? 'change' : 'set'}
          </Button>
        ) : null
      }
    >
      {editing ? (
        <form action={formAction} className="flex flex-col gap-3">
          <Field label="right now" htmlFor={`status-${profile.id}`} hideLabel>
            <TextInput
              id={`status-${profile.id}`}
              name="body"
              defaultValue={status?.body ?? ''}
              maxLength={limits.status.body}
              autoFocus
              placeholder="what you are up to"
            />
          </Field>
          <Field label="and listening to" htmlFor={`song-${profile.id}`} hideLabel>
            <TextInput
              id={`song-${profile.id}`}
              name="song"
              defaultValue={status?.song ?? ''}
              maxLength={limits.status.song}
              placeholder="a song, if there is one"
            />
          </Field>

          {state.ok === false ? (
            <p role="alert" className="text-sm text-danger-300">
              {state.error}
            </p>
          ) : null}

          <div className="flex items-center gap-2">
            <SubmitButton size="sm" pendingLabel="saving...">
              save
            </SubmitButton>
            <Button size="sm" variant="quiet" onClick={() => setEditing(false)}>
              cancel
            </Button>
          </div>
          <p className="text-xs text-mist-500">leave it empty to take it down</p>
        </form>
      ) : (
        <div className="flex items-start gap-3">
          <Avatar profile={profile} size="md" />
          <div className="min-w-0 flex-1">
            {status ? (
              <>
                <p className="text-pretty leading-snug text-mist-100">{status.body}</p>
                {status.song ? (
                  <p className="annotation mt-1.5 flex items-center gap-1.5 text-mist-400">
                    <NoteGlyph />
                    {status.song}
                  </p>
                ) : null}
                <p className="annotation mt-2 text-mist-500">
                  {timeAgo(new Date(status.updatedAt), now, timeZone)}
                </p>
              </>
            ) : (
              <p className="text-sm text-mist-500">
                {editable ? 'nothing set - say what you are up to' : 'nothing right now'}
              </p>
            )}
          </div>
        </div>
      )}
    </Panel>
  )
}

function NoteGlyph() {
  return (
    <svg viewBox="0 0 12 12" className="size-3 shrink-0" fill="currentColor" aria-hidden="true">
      <path d="M10.5 1.2v6.1a2 2 0 1 1-1-1.73V3.1L5.5 4v4.6a2 2 0 1 1-1-1.73V2.6z" />
    </svg>
  )
}
