'use client'

import { useActionState, useEffect, useState } from 'react'
import Link from 'next/link'
import { addFutureItem, deleteFutureItem, setFutureStatus } from '@/server/actions/future'
import { idle, type ActionResult } from '@/lib/action-result'
import { formatCalendarLong, formatLongDate } from '@/lib/date'
import { useRealtimeRefresh } from '@/hooks/useRealtime'
import { Panel } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { Field, TextArea, TextInput } from '@/components/ui/Field'
import { DangerAction } from '@/components/ui/DangerAction'
import { EmptyState } from '@/components/ui/EmptyState'
import { Reveal } from '@/components/ui/Reveal'
import { CheckIcon, PlusIcon } from '@/components/marks/Icons'
import { limits } from '@/config/site'
import { cn } from '@/lib/cn'

export type FutureView = {
  id: string
  title: string
  description: string | null
  targetDate: string | null
  completedAt: string | null
  completedByName: string | null
  createdByName: string
  createdById: string
  createdByHue: number
  /** Set when this one has already been turned into a memory. */
  memoryId: string | null
}

const TABLES = ['future_items'] as const

export function FutureBoard({
  want,
  done,
  viewerId,
  timeZone,
}: {
  want: FutureView[]
  done: FutureView[]
  viewerId: string
  timeZone: string
}) {
  useRealtimeRefresh(TABLES, 'future')

  const [adding, setAdding] = useState(false)
  // Remembered so the "turn it into a memory" offer appears right where you
  // just ticked something off, rather than only as a quiet link later.
  const [justFinished, setJustFinished] = useState<string | null>(null)

  return (
    <div className="flex flex-col gap-6">
      <Panel
        label="things we want to do"
        action={
          !adding ? (
            <Button size="sm" variant="quiet" onClick={() => setAdding(true)} className="gap-1.5">
              <PlusIcon className="size-4" />
              add one
            </Button>
          ) : null
        }
      >
        {adding ? <AddForm onDone={() => setAdding(false)} /> : null}

        {want.length === 0 ? (
          <EmptyState
            title="the list is empty"
            className={cn('border-night-400/40 py-8', adding && 'mt-5')}
          >
            anything either of us adds shows up for both. it does not have to be big.
          </EmptyState>
        ) : (
          <ul className={cn('flex flex-col gap-2.5', adding && 'mt-5')}>
            {want.map((item, index) => (
              <Reveal as="li" key={item.id} delay={Math.min(index * 45, 300)}>
                <ItemRow
                  item={item}
                  viewerId={viewerId}
                  timeZone={timeZone}
                  onFinished={() => setJustFinished(item.id)}
                />
              </Reveal>
            ))}
          </ul>
        )}
      </Panel>

      <Panel label={done.length === 0 ? 'done' : `done (${done.length})`}>
        {done.length === 0 ? (
          <p className="text-sm text-mist-400">
            nothing crossed off yet. when something is, it stays here.
          </p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {done.map((item, index) => (
              <Reveal as="li" key={item.id} delay={Math.min(index * 45, 300)}>
                <ItemRow
                  item={item}
                  viewerId={viewerId}
                  timeZone={timeZone}
                  highlightMemoryOffer={justFinished === item.id}
                />
              </Reveal>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}

function ItemRow({
  item,
  viewerId,
  timeZone,
  onFinished,
  highlightMemoryOffer,
}: {
  item: FutureView
  viewerId: string
  timeZone: string
  onFinished?: () => void
  highlightMemoryOffer?: boolean
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(setFutureStatus, idle)
  const isDone = item.completedAt !== null

  const saved = state.ok && state.data !== undefined
  useEffect(() => {
    if (saved && !isDone) onFinished?.()
    // Only fires on the transition, not on every render of a done row.
  }, [saved, isDone, onFinished])

  const memoryHref = `/memories?compose=1&title=${encodeURIComponent(item.title)}${
    item.completedAt ? `&on=${item.completedAt.slice(0, 10)}` : ''
  }&future=${item.id}`

  return (
    <div
      className={cn(
        'rounded-xl border px-3.5 py-3 transition-colors duration-300',
        isDone ? 'border-night-400/40 bg-night-900/40' : 'border-night-400/70 bg-night-800/40',
      )}
    >
      <div className="flex items-start gap-3">
        <form action={formAction} className="pt-0.5">
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="done" value={isDone ? 'false' : 'true'} />
          <ToggleButton done={isDone} title={item.title} />
        </form>

        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'text-pretty leading-snug',
              isDone ? 'text-mist-400 line-through decoration-mist-600' : 'text-mist-100',
            )}
          >
            {item.title}
          </p>

          {item.description ? (
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-mist-400">
              {item.description}
            </p>
          ) : null}

          <p className="annotation mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-mist-500">
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ background: `hsl(${item.createdByHue} 70% 62%)` }}
            />
            <span>added by {item.createdById === viewerId ? 'you' : item.createdByName}</span>

            {item.targetDate && !isDone ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-iris-300">aiming for {formatCalendarLong(item.targetDate)}</span>
              </>
            ) : null}

            {isDone && item.completedAt ? (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  done {formatLongDate(new Date(item.completedAt), timeZone)}
                  {item.completedByName ? ` by ${item.completedByName}` : ''}
                </span>
              </>
            ) : null}
          </p>

          {state.ok === false ? (
            <p role="alert" className="mt-1.5 text-xs text-danger-300">
              {state.error}
            </p>
          ) : null}

          {isDone ? (
            item.memoryId ? (
              <Link
                href="/memories"
                className="mt-2 inline-flex items-center gap-1.5 text-xs text-mist-400 underline decoration-dotted underline-offset-4 transition-colors hover:text-mist-200"
              >
                <CheckIcon className="size-3.5" />
                kept as a memory
              </Link>
            ) : (
              <Link
                href={memoryHref}
                className={cn(
                  'mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs transition-colors duration-200',
                  highlightMemoryOffer
                    ? 'bg-iris-500/20 text-iris-100 ring-1 ring-iris-400/40'
                    : 'text-mist-400 hover:bg-night-700/60 hover:text-mist-200',
                )}
              >
                <PlusIcon className="size-3.5" />
                turn this into a memory
              </Link>
            )
          ) : null}
        </div>

        {item.createdById === viewerId ? (
          <DangerAction
            action={deleteFutureItem}
            id={item.id}
            label="remove"
            confirmLabel="remove?"
            iconOnly
          />
        ) : null}
      </div>
    </div>
  )
}

function ToggleButton({ done, title }: { done: boolean; title: string }) {
  return (
    <button
      type="submit"
      className={cn(
        'grid size-6 shrink-0 place-items-center rounded-full border transition-all duration-200',
        done
          ? 'border-iris-400/60 bg-iris-500/25 text-iris-100'
          : 'border-night-300 text-transparent hover:border-iris-400/70 hover:bg-iris-500/10',
      )}
    >
      <CheckIcon className="size-3.5" />
      <span className="sr-only">
        {done ? `put "${title}" back on the list` : `mark "${title}" as done`}
      </span>
    </button>
  )
}

function AddForm({ onDone }: { onDone: () => void }) {
  const [state, formAction] = useActionState<ActionResult, FormData>(addFutureItem, idle)

  const saved = state.ok && state.data !== undefined
  useEffect(() => {
    if (saved) onDone()
  }, [saved, onDone])

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Field label="what" htmlFor="future-title" error={state.ok === false ? state.error : null}>
        <TextInput
          id="future-title"
          name="title"
          required
          autoFocus
          maxLength={limits.future.title}
          placeholder="something we want to do"
        />
      </Field>

      <Field label="anything else" htmlFor="future-description" hint="optional">
        <TextArea
          id="future-description"
          name="description"
          maxLength={limits.future.description}
          className="min-h-16"
          placeholder="optional"
        />
      </Field>

      <Field label="aiming for" htmlFor="future-date" hint="optional">
        <TextInput id="future-date" name="target_date" type="date" />
      </Field>

      <div className="flex items-center gap-2">
        <SubmitButton size="sm" pendingLabel="adding...">
          add it
        </SubmitButton>
        <Button size="sm" variant="quiet" onClick={onDone}>
          cancel
        </Button>
      </div>
    </form>
  )
}
