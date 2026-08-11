'use client'

import { useActionState, useCallback, useEffect, useState } from 'react'
import { createMessage } from '@/server/actions/messages'
import { idle, type ActionResult } from '@/lib/action-result'
import { removeUploadedObjects } from '@/lib/storage-client'
import { BUCKET_MESSAGE_IMAGES } from '@/lib/buckets'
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

/**
 * The writing side of /messages.
 *
 * Only rendered for whoever holds the 'write-message' capability, so the other
 * person's page is not cluttered with controls that are not theirs. RLS
 * enforces the same thing independently.
 */
export function ComposeMessage({ profileId, timeZone }: { profileId: string; timeZone: string }) {
  const [open, setOpen] = useState(false)
  const [images, setImages] = useState<UploadedImage[]>([])
  const [body, setBody] = useState('')
  const [state, formAction] = useActionState<ActionResult, FormData>(createMessage, idle)

  const saved = state.ok && state.data !== undefined

  useEffect(() => {
    if (!saved) return
    setOpen(false)
    setImages([])
    setBody('')
  }, [saved])

  /** Closing without saving should not leave uploaded files stranded. */
  const discard = useCallback(async () => {
    const uploaded = readyPaths(images)
      .map((image) => image.path)
      .filter((path): path is string => Boolean(path))

    setOpen(false)
    setImages([])
    await removeUploadedObjects(BUCKET_MESSAGE_IMAGES, uploaded)
  }, [images])

  const ready = readyPaths(images)
  const busy = isUploading(images)

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} className="gap-1.5">
        <PlusIcon className="size-4" />
        write one
      </Button>

      <Sheet
        open={open}
        onClose={() => void discard()}
        title="write one"
        description="she will find this at random, one day"
        wide
      >
        {open ? (
          <form action={formAction} className="flex flex-col gap-4 pb-2">
            <input type="hidden" name="image_path" value={ready[0]?.path ?? ''} />

            <Field label="a title" htmlFor="message-title" hint="optional">
              <TextInput
                id="message-title"
                name="title"
                maxLength={limits.message.title}
                placeholder="optional"
              />
            </Field>

            <Field
              label="what you want to say"
              htmlFor="message-body"
              hint={<CharCount value={body} max={limits.message.body} />}
            >
              <TextArea
                id="message-body"
                name="body"
                required
                autoFocus
                maxLength={limits.message.body}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                className="min-h-44"
                placeholder="..."
              />
            </Field>

            <ImageUploader
              bucket={BUCKET_MESSAGE_IMAGES}
              profileId={profileId}
              images={images}
              onChange={setImages}
              max={1}
            />

            <details className="group rounded-xl border border-night-400/60 px-3.5 py-2.5">
              <summary className="cursor-pointer list-none text-sm text-mist-400 transition-colors hover:text-mist-200">
                <span className="underline decoration-dotted underline-offset-4">
                  written on another day?
                </span>
              </summary>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="date" htmlFor="written_on">
                  <TextInput
                    id="written_on"
                    name="written_on"
                    type="date"
                    max={new Date().toISOString().slice(0, 10)}
                  />
                </Field>
                <Field label="time" htmlFor="written_time">
                  <TextInput id="written_time" name="written_time" type="time" defaultValue="12:00" />
                </Field>
              </div>
              <p className="mt-2 text-xs text-mist-500">on your clock ({timeZone})</p>
            </details>

            {state.ok === false ? (
              <p role="alert" className="text-sm text-danger-300">
                {state.error}
              </p>
            ) : null}

            <div className="mt-1 flex items-center gap-3">
              <SubmitButton pendingLabel="keeping it..." disabled={busy}>
                keep it
              </SubmitButton>
              {busy ? <span className="text-xs text-mist-500">waiting for the picture...</span> : null}
            </div>
          </form>
        ) : null}
      </Sheet>
    </>
  )
}
