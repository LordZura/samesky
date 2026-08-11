'use client'

import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/env'
import { limits } from '@/config/site'

/**
 * supabase-js is ~70 kB and is only needed at the moment someone actually
 * uploads something. Importing it lazily keeps it out of the first load of
 * every page that merely *offers* an upload.
 */
async function browserSupabase() {
  const { createBrowserSupabase } = await import('@/lib/supabase/client')
  return createBrowserSupabase()
}

export type UploadResult = {
  path: string
  width: number | null
  height: number | null
  bytes: number
  mimeType: string
}

export type UploadProgress = (fraction: number) => void

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
}

function extensionFor(mimeType: string): string {
  return EXTENSIONS[mimeType.split(';')[0]?.trim() ?? ''] ?? 'bin'
}

/** `<owner id>/<random>.<ext>` — the storage policies read ownership straight
 *  out of the first path segment, so this shape is load-bearing. */
export function objectPath(profileId: string, mimeType: string): string {
  return `${profileId}/${crypto.randomUUID()}.${extensionFor(mimeType)}`
}

/* --- validation ----------------------------------------------------------- */

export type ValidationError = { message: string }

export function validateImage(file: File): ValidationError | null {
  if (!limits.image.accept.includes(file.type as (typeof limits.image.accept)[number])) {
    return { message: `${file.name}: that file type is not supported` }
  }
  if (file.size > limits.image.maxBytes) {
    return {
      message: `${file.name}: too large (${formatBytes(file.size)}, max ${formatBytes(limits.image.maxBytes)})`,
    }
  }
  if (file.size === 0) return { message: `${file.name}: the file is empty` }
  return null
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/* --- client-side optimisation --------------------------------------------- */

const MAX_EDGE = 2200
const RECOMPRESS_ABOVE_BYTES = 400 * 1024

type Prepared = { blob: Blob; mimeType: string; width: number | null; height: number | null }

/**
 * Downscales and re-encodes oversized photos before they ever leave the phone.
 *
 * A 4 MB camera JPEG becomes a ~300 KB WebP, which is the difference between a
 * memory page that loads instantly on mobile data and one that does not.
 * Animated GIFs are passed through untouched — a canvas would flatten them.
 */
export async function prepareImage(file: File): Promise<Prepared> {
  const fallback: Prepared = { blob: file, mimeType: file.type, width: null, height: null }
  if (file.type === 'image/gif' || typeof createImageBitmap !== 'function') return fallback

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return fallback
  }

  const { width, height } = bitmap
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height))
  const needsResize = scale < 1
  const needsRecompress = file.size > RECOMPRESS_ABOVE_BYTES

  if (!needsResize && !needsRecompress) {
    bitmap.close()
    return { ...fallback, width, height }
  }

  const targetW = Math.max(1, Math.round(width * scale))
  const targetH = Math.max(1, Math.round(height * scale))

  try {
    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no 2d context')
    ctx.drawImage(bitmap, 0, 0, targetW, targetH)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.85),
    )
    // Keep the original if re-encoding somehow made it bigger.
    if (!blob || blob.size >= file.size) {
      return { blob: file, mimeType: file.type, width: targetW, height: targetH }
    }
    return { blob, mimeType: 'image/webp', width: targetW, height: targetH }
  } catch {
    return { ...fallback, width, height }
  }
}

/* --- upload ---------------------------------------------------------------- */

/**
 * Uploads a blob and reports real progress.
 *
 * supabase-js has no progress callback (it uses fetch), so the happy path is a
 * plain XHR against the same Storage endpoint with the session token. If that
 * request cannot even be made, it falls back to the official client and simply
 * reports indeterminate progress — slower to watch, but it still works.
 */
export async function uploadBlob(
  bucket: string,
  path: string,
  blob: Blob,
  mimeType: string,
  onProgress?: UploadProgress,
  signal?: AbortSignal,
): Promise<void> {
  // There are no sessions in this app, so the anon key is the credential.
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    try {
      await xhrUpload(bucket, path, blob, mimeType, SUPABASE_ANON_KEY, onProgress, signal)
      return
    } catch (error) {
      if (signal?.aborted) throw error
      if (error instanceof UploadRejected) throw error
      // Anything else (CORS quirk, offline blip) falls through to the SDK.
    }
  }

  const supabase = await browserSupabase()
  onProgress?.(0.1)
  const { error } = await supabase.storage.from(bucket).upload(path, blob, {
    contentType: mimeType,
    cacheControl: '3600',
    upsert: false,
  })
  if (error) throw new UploadRejected(error.message)
  onProgress?.(1)
}

/** The server said no — a real error, never worth retrying with the SDK. */
export class UploadRejected extends Error {}

function xhrUpload(
  bucket: string,
  path: string,
  blob: Blob,
  mimeType: string,
  token: string,
  onProgress: UploadProgress | undefined,
  signal: AbortSignal | undefined,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const url = `${SUPABASE_URL}/storage/v1/object/${bucket}/${encodeURI(path)}`

    xhr.open('POST', url, true)
    xhr.setRequestHeader('apikey', token)
    xhr.setRequestHeader('Authorization', `Bearer ${token}`)
    xhr.setRequestHeader('Content-Type', mimeType || 'application/octet-stream')
    xhr.setRequestHeader('cache-control', 'max-age=3600')
    xhr.setRequestHeader('x-upsert', 'false')

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total)
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1)
        resolve()
        return
      }
      // 4xx means the request was understood and refused (too big, wrong type,
      // policy denied). Retrying through the SDK would just fail identically.
      if (xhr.status >= 400 && xhr.status < 500) {
        reject(new UploadRejected(readError(xhr.responseText) ?? 'upload was rejected'))
        return
      }
      reject(new Error(`upload failed (${xhr.status})`))
    }

    xhr.onerror = () => reject(new Error('network error while uploading'))
    xhr.ontimeout = () => reject(new Error('the upload timed out'))

    if (signal) {
      if (signal.aborted) {
        reject(new DOMException('cancelled', 'AbortError'))
        return
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true })
      xhr.onabort = () => reject(new DOMException('cancelled', 'AbortError'))
    }

    xhr.send(blob)
  })
}

function readError(body: string): string | null {
  try {
    const parsed = JSON.parse(body) as { message?: string; error?: string }
    return parsed.message ?? parsed.error ?? null
  } catch {
    return null
  }
}
