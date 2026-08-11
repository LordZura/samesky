'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { removeUploadedObjects } from '@/lib/storage-client'
import {
  formatBytes,
  objectPath,
  prepareImage,
  uploadBlob,
  validateImage,
  UploadRejected,
} from '@/lib/upload'
import { limits } from '@/config/site'
import { cn } from '@/lib/cn'
import { CloseIcon, ImageIcon } from '@/components/marks/Icons'

export type UploadedImage = {
  /** Local identity, stable across the upload's lifetime. */
  key: string
  path: string | null
  width: number | null
  height: number | null
  previewUrl: string
  progress: number
  status: 'uploading' | 'done' | 'error'
  error?: string
}

export function readyPaths(images: UploadedImage[]): UploadedImage[] {
  return images.filter((image) => image.status === 'done' && image.path)
}

export function isUploading(images: UploadedImage[]): boolean {
  return images.some((image) => image.status === 'uploading')
}

/**
 * Picks, shrinks and uploads photos straight to Supabase Storage.
 *
 * Files never pass through the Next server: the browser talks to Storage with
 * the signed-in user's own token, and the storage policies only let it write
 * into a folder named after that user's id.
 *
 * Photos are downscaled and re-encoded before they leave the device, which is
 * the difference between a 4 MB camera JPEG and a ~300 KB WebP on a phone.
 */
export function ImageUploader({
  bucket,
  profileId,
  images,
  onChange,
  max = 1,
  label = 'add a picture',
}: {
  bucket: string
  profileId: string
  images: UploadedImage[]
  onChange: (next: UploadedImage[]) => void
  max?: number
  label?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Keep a ref in step with props so async upload callbacks always patch the
  // latest list rather than the one captured when the upload started.
  const latest = useRef(images)
  useEffect(() => {
    latest.current = images
  }, [images])

  const patch = useCallback(
    (key: string, changes: Partial<UploadedImage>) => {
      const next = latest.current.map((image) =>
        image.key === key ? { ...image, ...changes } : image,
      )
      latest.current = next
      onChange(next)
    },
    [onChange],
  )

  // Object URLs are a real leak if they are never revoked.
  useEffect(() => {
    return () => {
      for (const image of latest.current) URL.revokeObjectURL(image.previewUrl)
    }
  }, [])

  const handleFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return
      setNotice(null)

      const room = max - latest.current.length
      const files = Array.from(fileList).slice(0, Math.max(0, room))
      if (files.length < fileList.length) {
        setNotice(`only ${max} ${max === 1 ? 'picture' : 'pictures'} here`)
      }

      for (const file of files) {
        const problem = validateImage(file)
        if (problem) {
          setNotice(problem.message)
          continue
        }

        const key = crypto.randomUUID()
        const entry: UploadedImage = {
          key,
          path: null,
          width: null,
          height: null,
          previewUrl: URL.createObjectURL(file),
          progress: 0,
          status: 'uploading',
        }
        const withEntry = [...latest.current, entry]
        latest.current = withEntry
        onChange(withEntry)

        try {
          const prepared = await prepareImage(file)
          if (prepared.blob.size > limits.image.maxBytes) {
            patch(key, {
              status: 'error',
              error: `still too big (${formatBytes(prepared.blob.size)})`,
            })
            continue
          }

          const path = objectPath(profileId, prepared.mimeType)
          await uploadBlob(bucket, path, prepared.blob, prepared.mimeType, (fraction) =>
            patch(key, { progress: fraction }),
          )

          patch(key, {
            path,
            width: prepared.width,
            height: prepared.height,
            progress: 1,
            status: 'done',
          })
        } catch (error) {
          patch(key, {
            status: 'error',
            error:
              error instanceof UploadRejected
                ? error.message
                : 'that did not upload - try again',
          })
        }
      }

      if (inputRef.current) inputRef.current.value = ''
    },
    [max, onChange, patch, profileId, bucket],
  )

  const remove = useCallback(
    async (image: UploadedImage) => {
      const next = latest.current.filter((item) => item.key !== image.key)
      latest.current = next
      onChange(next)
      URL.revokeObjectURL(image.previewUrl)

      // Already in storage but no longer wanted: take it back out, so an
      // abandoned compose does not leave objects behind.
      if (image.path) await removeUploadedObjects(bucket, [image.path])
    },
    [bucket, onChange],
  )

  const full = images.length >= max

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={inputRef}
        type="file"
        accept={limits.image.accept.join(',')}
        multiple={max > 1}
        onChange={(event) => void handleFiles(event.target.files)}
        className="sr-only"
        id={`image-input-${bucket}`}
      />

      {images.length > 0 ? (
        <ul className={cn('grid gap-2', max > 1 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-1')}>
          {images.map((image) => (
            <li
              key={image.key}
              className={cn(
                'group relative overflow-hidden rounded-xl border border-night-400/70 bg-night-900',
                max > 1 ? 'aspect-square' : 'h-44',
              )}
            >
              {/* a local blob preview - next/image would only add overhead here */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.previewUrl}
                alt=""
                className={cn(
                  'size-full object-cover transition-opacity duration-300',
                  image.status !== 'done' && 'opacity-45',
                )}
              />

              {image.status === 'uploading' ? (
                <span className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-night-950/70">
                  <span
                    className="block h-full rounded-full bg-iris-400 transition-[width] duration-200"
                    style={{ width: `${Math.round(image.progress * 100)}%` }}
                  />
                  <span className="sr-only">
                    uploading, {Math.round(image.progress * 100)} percent
                  </span>
                </span>
              ) : null}

              {image.status === 'error' ? (
                <span className="absolute inset-0 grid place-items-center bg-night-950/80 p-2 text-center text-2xs text-danger-300">
                  {image.error}
                </span>
              ) : null}

              <button
                type="button"
                onClick={() => void remove(image)}
                className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-night-950/80 text-mist-200 transition-colors hover:bg-night-950 hover:text-mist-100"
              >
                <CloseIcon className="size-4" />
                <span className="sr-only">remove this picture</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {!full ? (
        <label
          htmlFor={`image-input-${bucket}`}
          className={cn(
            'flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-night-400/70',
            'px-4 py-3.5 text-sm text-mist-400 transition-colors duration-200',
            'hover:border-iris-500/60 hover:text-mist-200 focus-within:border-iris-500/60',
          )}
        >
          <ImageIcon className="size-4" />
          {label}
        </label>
      ) : null}

      {notice ? (
        <p role="status" className="text-xs text-ember-400">
          {notice}
        </p>
      ) : null}
    </div>
  )
}
