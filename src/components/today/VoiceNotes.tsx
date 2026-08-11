'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createVoiceNote } from '@/server/actions/today'
import { objectPath, uploadBlob, UploadRejected } from '@/lib/upload'
import { BUCKET_VOICE_NOTES } from '@/lib/buckets'
import { removeUploadedObjects } from '@/lib/storage-client'
import { Panel } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import {
  VoiceNoteArchiveItem,
  formatDuration,
  type VoiceNoteItem,
} from '@/components/today/VoiceNoteArchiveItem'
import { MicIcon } from '@/components/marks/Icons'
import { limits } from '@/config/site'
import { cn } from '@/lib/cn'
import { useRouter } from 'next/navigation'

export type { VoiceNoteItem }

/** Containers worth trying, best first. Safari only does mp4. */
const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/ogg;codecs=opus',
  'audio/webm',
  'audio/mp4',
]

function pickMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  for (const candidate of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported?.(candidate)) return candidate
  }
  return ''
}

export function VoiceNotes({
  notes,
  viewerId,
  profileId,
  serverNow,
  timeZone,
  total,
}: {
  notes: VoiceNoteItem[]
  viewerId: string
  profileId: string
  serverNow: string
  timeZone: string
  total: number
}) {
  const now = new Date(serverNow)

  return (
    <Panel
      label="voice notes"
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
      <Recorder profileId={profileId} />

      {notes.length > 0 ? (
        <ul className="mt-5 flex flex-col gap-2.5">
          {notes.map((note) => (
            <VoiceNoteArchiveItem
              key={note.id}
              note={note}
              mine={note.authorId === viewerId}
              now={now}
              timeZone={timeZone}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-mist-500">
          nothing recorded yet. a few seconds of a voice keeps better than a paragraph.
        </p>
      )}
    </Panel>
  )
}

/* --- recording -------------------------------------------------------------- */

type RecorderPhase =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'recording' }
  | { kind: 'saving'; progress: number }
  | { kind: 'denied' }
  | { kind: 'error'; message: string }

function Recorder({ profileId }: { profileId: string }) {
  const router = useRouter()
  const [phase, setPhase] = useState<RecorderPhase>({ kind: 'idle' })
  const [elapsed, setElapsed] = useState(0)
  const [level, setLevel] = useState(0)
  const [supported, setSupported] = useState(true)

  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const audioContext = useRef<AudioContext | null>(null)
  const chunks = useRef<Blob[]>([])
  const startedAt = useRef(0)
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  const meterFrame = useRef(0)
  const stoppedByUs = useRef(false)

  useEffect(() => {
    setSupported(
      typeof MediaRecorder !== 'undefined' &&
        typeof navigator !== 'undefined' &&
        Boolean(navigator.mediaDevices?.getUserMedia),
    )
  }, [])

  const teardown = useCallback(() => {
    if (timer.current) clearInterval(timer.current)
    timer.current = undefined
    cancelAnimationFrame(meterFrame.current)
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    void audioContext.current?.close().catch(() => {})
    audioContext.current = null
    recorder.current = null
    setLevel(0)
  }, [])

  // Never leave the microphone open if the page goes away mid-recording.
  useEffect(() => teardown, [teardown])

  const finish = useCallback(
    async (blob: Blob, durationMs: number) => {
      // Strip codec parameters: the bucket allow-list holds base types only.
      const mimeType = (blob.type || 'audio/webm').split(';')[0]!.trim()

      if (blob.size === 0) {
        setPhase({ kind: 'error', message: 'nothing was recorded' })
        return
      }
      if (blob.size > limits.audio.maxBytes) {
        setPhase({ kind: 'error', message: 'that recording is too big' })
        return
      }

      setPhase({ kind: 'saving', progress: 0 })
      const path = objectPath(profileId, mimeType)

      try {
        await uploadBlob(BUCKET_VOICE_NOTES, path, blob, mimeType, (fraction) =>
          setPhase({ kind: 'saving', progress: fraction }),
        )
      } catch (error) {
        setPhase({
          kind: 'error',
          message: error instanceof UploadRejected ? error.message : 'that did not upload',
        })
        return
      }

      const result = await createVoiceNote({
        path,
        durationMs,
        mimeType,
        sizeBytes: blob.size,
      })

      if (!result.ok) {
        // The row failed, so the object should not linger either.
        await removeUploadedObjects(BUCKET_VOICE_NOTES, [path])
        setPhase({ kind: 'error', message: result.error })
        return
      }

      setPhase({ kind: 'idle' })
      setElapsed(0)
      router.refresh()
    },
    [profileId, router],
  )

  const stop = useCallback(() => {
    stoppedByUs.current = true
    if (recorder.current?.state === 'recording') recorder.current.stop()
  }, [])

  const start = useCallback(async () => {
    const mimeType = pickMimeType()
    if (mimeType === null) {
      setSupported(false)
      return
    }

    setPhase({ kind: 'requesting' })

    let media: MediaStream
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (error) {
      const name = (error as { name?: string }).name
      if (name === 'NotAllowedError' || name === 'SecurityError') setPhase({ kind: 'denied' })
      else setPhase({ kind: 'error', message: 'no microphone was available' })
      return
    }

    stream.current = media
    chunks.current = []
    stoppedByUs.current = false

    let instance: MediaRecorder
    try {
      instance = new MediaRecorder(media, mimeType ? { mimeType } : undefined)
    } catch {
      teardown()
      setPhase({ kind: 'error', message: 'this browser cannot record here' })
      return
    }

    recorder.current = instance

    instance.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.current.push(event.data)
    }

    instance.onstop = () => {
      const duration = Date.now() - startedAt.current
      const blob = new Blob(chunks.current, { type: mimeType || 'audio/webm' })
      teardown()
      void finish(blob, Math.min(duration, limits.audio.maxMs))
    }

    instance.onerror = () => {
      teardown()
      setPhase({ kind: 'error', message: 'the recording stopped unexpectedly' })
    }

    startedAt.current = Date.now()
    instance.start()
    setPhase({ kind: 'recording' })
    setElapsed(0)

    timer.current = setInterval(() => {
      const ms = Date.now() - startedAt.current
      setElapsed(ms)
      if (ms >= limits.audio.maxMs && !stoppedByUs.current) stop()
    }, 200)

    // A live level meter, so it is obvious the microphone is actually hearing.
    try {
      const context = new AudioContext()
      audioContext.current = context
      const source = context.createMediaStreamSource(media)
      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      source.connect(analyser)
      const buffer = new Uint8Array(analyser.frequencyBinCount)

      const sample = () => {
        analyser.getByteTimeDomainData(buffer)
        let sum = 0
        for (const value of buffer) {
          const centred = (value - 128) / 128
          sum += centred * centred
        }
        setLevel(Math.min(1, Math.sqrt(sum / buffer.length) * 3.2))
        meterFrame.current = requestAnimationFrame(sample)
      }
      meterFrame.current = requestAnimationFrame(sample)
    } catch {
      // No meter is a cosmetic loss; recording continues regardless.
    }
  }, [finish, stop, teardown])

  if (!supported) {
    return (
      <p className="text-sm text-mist-500">
        this browser cannot record audio. everything else still works.
      </p>
    )
  }

  const remaining = limits.audio.maxMs - elapsed
  const nearLimit = elapsed >= limits.audio.warnMs

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {phase.kind === 'recording' ? (
          <>
            <Button variant="danger" onClick={stop} className="gap-2">
              <span className="size-2.5 rounded-[2px] bg-danger-300" aria-hidden="true" />
              stop
            </Button>
            <LevelMeter level={level} />
            <span className={cn('tabular text-sm', nearLimit ? 'text-ember-400' : 'text-mist-300')}>
              {formatDuration(elapsed)}
              {nearLimit ? ` (${Math.ceil(remaining / 1000)}s left)` : ''}
            </span>
          </>
        ) : (
          <Button
            onClick={() => void start()}
            disabled={phase.kind === 'requesting' || phase.kind === 'saving'}
            className="gap-2"
          >
            <MicIcon className="size-4" />
            {phase.kind === 'requesting'
              ? 'waiting for the microphone...'
              : phase.kind === 'saving'
                ? `saving ${Math.round(phase.progress * 100)}%`
                : 'record something'}
          </Button>
        )}
      </div>

      <div aria-live="polite" className="empty:hidden">
        {phase.kind === 'denied' ? (
          <p className="text-sm text-mist-400">
            the microphone was refused. you can turn it back on in your browser settings for this
            site - nothing here will ask again on its own.
          </p>
        ) : null}
        {phase.kind === 'error' ? (
          <p className="text-sm text-danger-300">{phase.message}</p>
        ) : null}
      </div>

      {phase.kind === 'idle' ? (
        <p className="text-xs text-mist-500">
          up to {Math.round(limits.audio.maxMs / 60000)} minutes. nothing plays on its own.
        </p>
      ) : null}
    </div>
  )
}

function LevelMeter({ level }: { level: number }) {
  const bars = [0.35, 0.7, 1, 0.7, 0.35]
  return (
    <span className="flex h-6 items-center gap-1" aria-hidden="true">
      {bars.map((weight, index) => (
        <span
          key={index}
          className="w-1 rounded-full bg-iris-400 transition-[height] duration-75"
          style={{ height: `${Math.max(4, level * weight * 24)}px` }}
        />
      ))}
    </span>
  )
}
