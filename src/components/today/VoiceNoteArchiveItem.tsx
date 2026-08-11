'use client'

import { useRef, useState } from 'react'
import { deleteVoiceNote } from '@/server/actions/today'
import { formatClock, relativeDay } from '@/lib/date'
import { DangerAction } from '@/components/ui/DangerAction'
import { PauseIcon, PlayIcon } from '@/components/marks/Icons'

export type VoiceNoteItem = {
  id: string
  url: string
  authorId: string
  authorName: string
  authorHue: number
  durationMs: number
  createdAt: string
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/**
 * A voice note with a small custom player.
 *
 * Native <audio controls> would work, but it drags a piece of browser chrome
 * into the middle of the page. This is the same element underneath, with
 * preload="none" so a list of them costs nothing until one is asked for, and
 * absolutely no autoplay.
 */
export function VoiceNoteArchiveItem({
  note,
  mine,
  now,
  timeZone,
}: {
  note: VoiceNoteItem
  mine: boolean
  now: Date
  timeZone: string
}) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [failed, setFailed] = useState(false)
  const created = new Date(note.createdAt)

  const toggle = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      void audio.play().catch(() => {
        setPlaying(false)
        setFailed(true)
      })
    } else {
      audio.pause()
    }
  }

  const seconds = note.durationMs / 1000
  const fraction = seconds > 0 ? Math.min(1, position / seconds) : 0

  return (
    <li className="flex items-center gap-3 rounded-xl border border-night-400/60 bg-night-900/50 px-3 py-2.5">
      <audio
        ref={audioRef}
        src={note.url}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setPosition(0)
        }}
        onError={() => setFailed(true)}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
      />

      <button
        type="button"
        onClick={toggle}
        className="grid size-10 shrink-0 place-items-center rounded-full bg-iris-500/18 text-iris-100 transition-colors duration-200 hover:bg-iris-500/30"
      >
        {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
        <span className="sr-only">
          {playing ? 'pause' : 'play'} the voice note from {mine ? 'you' : note.authorName}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full"
            style={{ background: `hsl(${note.authorHue} 80% 68%)` }}
          />
          <span className="truncate text-sm lowercase text-mist-300">
            {mine ? 'you' : note.authorName}
          </span>
          <span className="tabular ml-auto shrink-0 text-xs text-mist-500">
            {formatDuration(note.durationMs)}
          </span>
        </div>

        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-night-600">
          <div
            className="h-full rounded-full bg-iris-400 transition-[width] duration-150"
            style={{ width: `${fraction * 100}%` }}
          />
        </div>

        <p className="annotation mt-1 text-mist-500">
          {failed ? (
            <span className="text-ember-400">this one would not play</span>
          ) : (
            <>
              {relativeDay(created, now, timeZone)} {formatClock(created, timeZone)}
            </>
          )}
        </p>
      </div>

      {mine ? (
        <DangerAction
          action={deleteVoiceNote}
          id={note.id}
          label="delete"
          confirmLabel="delete?"
          iconOnly
        />
      ) : null}
    </li>
  )
}
