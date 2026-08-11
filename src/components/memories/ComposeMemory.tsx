'use client'

import { useActionState, useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createMemory } from '@/server/actions/memories'
import { idle, type ActionResult } from '@/lib/action-result'
import { removeUploadedObjects } from '@/lib/storage-client'
import { BUCKET_MEMORY_IMAGES } from '@/lib/buckets'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { CharCount, Field, TextArea, TextInput } from '@/components/ui/Field'
import {
  ImageUploader,
  isUploading,
  readyPaths,
  type UploadedImage,
} from '@/components/ui/ImageUploader'
import { PlusIcon } from '@/components/marks/Icons'
import { limits } from '@/config/site'
import { cn } from '@/lib/cn'

export type MemoryPrefill = {
  title?: string
  body?: string
  happenedOn?: string
  futureItemId?: string
}

/**
 * Keeping a memory.
 *
 * Also the landing point for "turn this into a memory" from the future list:
 * that link arrives with the title and the completion date already filled in,
 * but nothing is written until this form is submitted, so a completed plan
 * never quietly becomes a duplicate entry.
 */
export function ComposeMemory({
  profileId,
  defaultOpen = false,
  prefill,
  monthKey,
}: {
  profileId: string
  defaultOpen?: boolean
  prefill?: MemoryPrefill
  /** Used to default the date to the month currently being looked at. */
  monthKey?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(defaultOpen)
  const [images, setImages] = useState<UploadedImage[]>([])
  const [body, setBody] = useState(prefill?.body ?? '')
  const [precision, setPrecision] = useState<'day' | 'month'>('day')
  const [state, formAction] = useActionState<
    ActionResult<{ monthKey: string } | undefined>,
    FormData
  >(createMemory, idle)

  const saved = state.ok && state.data !== undefined

  useEffect(() => {
    if (!saved) return
    setOpen(false)
    setImages([])
    setBody('')
    // Jump to the month it landed in, and drop the prefill from the URL.
    router.replace(state.data ? `/memories?m=${state.data.monthKey}` : '/memories')
  }, [saved, state.data, router])

  const close = useCallback(async () => {
    const uploaded = readyPaths(images)
      .map((image) => image.path)
      .filter((path): path is string => Boolean(path))

    setOpen(false)
    setImages([])
    if (prefill) router.replace(monthKey ? `/memories?m=${monthKey}` : '/memories')
    await removeUploadedObjects(BUCKET_MEMORY_IMAGES, uploaded)
  }, [images, prefill, router, monthKey])

  const ready = readyPaths(images)
  const busy = isUploading(images)

  const defaultDate =
    prefill?.happenedOn ??
    (monthKey ? `${monthKey}-01` : new Date().toISOString().slice(0, 10))

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} className="gap-1.5">
        <PlusIcon className="size-4" />
        keep one
      </Button>

      <Sheet
        open={open}
        onClose={() => void close()}
        title="keep a memory"
        description="the words matter more than the pictures"
        wide
      >
        {open ? (
          <form action={formAction} className="flex flex-col gap-4 pb-2">
            <input
              type="hidden"
              name="images"
              value={JSON.stringify(
                ready.map((image) => ({
                  path: image.path,
                  width: image.width,
                  height: image.height,
                })),
              )}
            />
            {prefill?.futureItemId ? (
              <input type="hidden" name="future_item_id" value={prefill.futureItemId} />
            ) : null}
            <input type="hidden" name="date_precision" value={precision} />

            {prefill?.futureItemId ? (
              <p className="rounded-xl border border-iris-500/30 bg-iris-500/10 px-3.5 py-2.5 text-sm text-iris-100">
                this one came off the future list. edit anything before you keep it.
              </p>
            ) : null}

            <Field label="what happened" htmlFor="memory-title">
              <TextInput
                id="memory-title"
                name="title"
                required
                autoFocus={!prefill}
                maxLength={limits.memory.title}
                defaultValue={prefill?.title ?? ''}
                placeholder="a name for it"
              />
            </Field>

            <Field
              label="the memory"
              htmlFor="memory-body"
              hint={<CharCount value={body} max={limits.memory.body} />}
            >
              <TextArea
                id="memory-body"
                name="body"
                required
                maxLength={limits.memory.body}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                className="min-h-40"
                placeholder="..."
              />
            </Field>

            <div className="flex flex-wrap items-end gap-3">
              <Field label="when" htmlFor="happened_on" className="min-w-44 flex-1">
                <TextInput
                  id="happened_on"
                  name="happened_on"
                  type="date"
                  required
                  defaultValue={defaultDate}
                />
              </Field>

              <div
                role="group"
                aria-label="how exact is the date"
                className="flex rounded-xl border border-night-400/70 p-1"
              >
                {(['day', 'month'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setPrecision(option)}
                    aria-pressed={precision === option}
                    className={cn(
                      'rounded-lg px-3 py-2 text-sm lowercase transition-colors duration-200',
                      precision === option
                        ? 'bg-iris-500/20 text-mist-100'
                        : 'text-mist-400 hover:text-mist-200',
                    )}
                  >
                    {option === 'day' ? 'that day' : 'that month'}
                  </button>
                ))}
              </div>
            </div>

            <ImageUploader
              bucket={BUCKET_MEMORY_IMAGES}
              profileId={profileId}
              images={images}
              onChange={setImages}
              max={limits.memory.images}
              label={`add pictures (up to ${limits.memory.images})`}
            />

            {state.ok === false ? (
              <p role="alert" className="text-sm text-danger-300">
                {state.error}
              </p>
            ) : null}

            <div className="mt-1 flex items-center gap-3">
              <SubmitButton pendingLabel="keeping it..." disabled={busy}>
                keep it
              </SubmitButton>
              {busy ? (
                <span className="text-xs text-mist-500">waiting for the pictures...</span>
              ) : null}
            </div>
          </form>
        ) : null}
      </Sheet>
    </>
  )
}
