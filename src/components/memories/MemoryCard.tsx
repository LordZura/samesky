import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { formatCalendarLong } from '@/lib/date'
import type { MemoryView, MemoryImageView } from '@/server/queries/memories'
import { CheckIcon } from '@/components/marks/Icons'

/**
 * A memory: words first, pictures second.
 *
 * Pictures sit under the text rather than above it, and never fill the card,
 * so the archive reads as something written rather than as a photo grid.
 */
export function MemoryCard({
  memory,
  action,
  className,
  tilt = 0,
}: {
  memory: MemoryView
  action?: ReactNode
  className?: string
  tilt?: number
}) {
  return (
    <article
      className={cn('paper paper-grain rounded-2xl px-5 py-5 sm:px-7 sm:py-6', className)}
      style={tilt ? { rotate: `${tilt}deg` } : undefined}
    >
      <p className="annotation text-ink-faint">
        {formatCalendarLong(memory.happenedOn, memory.datePrecision)}
        {memory.datePrecision === 'month' ? ' (sometime)' : ''}
      </p>

      <h3 className="mt-1 font-display text-2xl lowercase text-ink sm:text-[1.75rem]">
        {memory.title}
      </h3>

      <p className="mt-2.5 whitespace-pre-line text-pretty leading-[1.75] text-ink-soft sm:text-[1.0625rem]">
        {memory.body}
      </p>

      {memory.images.length > 0 ? <ImageGrid images={memory.images} /> : null}

      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="annotation text-ink-faint">kept by {memory.authorName}</span>

          {memory.futureItemId && memory.futureTitle ? (
            <Link
              href="/future"
              className="inline-flex items-center gap-1.5 rounded-full bg-ink/[0.07] px-2.5 py-1 text-xs text-ink-soft transition-colors hover:bg-ink/[0.12]"
            >
              <CheckIcon className="size-3.5" />
              <span className="max-w-45 truncate">we said we would: {memory.futureTitle}</span>
            </Link>
          ) : null}
        </div>

        {action}
      </footer>
    </article>
  )
}

function ImageGrid({ images }: { images: MemoryImageView[] }) {
  const shown = images.slice(0, 6)
  const extra = images.length - shown.length

  if (shown.length === 1) {
    const image = shown[0]!
    const ratio = image.width && image.height ? image.width / image.height : null

    return (
      <div className="mt-4 overflow-hidden rounded-xl bg-ink/[0.06]">
        {ratio ? (
          <Image
            src={image.url}
            alt={image.alt ?? ''}
            width={image.width!}
            height={image.height!}
            sizes="(max-width: 640px) 90vw, 620px"
            className="h-auto max-h-[30rem] w-full object-contain"
          />
        ) : (
          // No stored dimensions: reserve a fixed box so nothing jumps.
          <div className="relative h-64 w-full sm:h-80">
            <Image
              src={image.url}
              alt={image.alt ?? ''}
              fill
              sizes="(max-width: 640px) 90vw, 620px"
              className="object-contain"
            />
          </div>
        )}
      </div>
    )
  }

  return (
    <ul
      className={cn(
        'mt-4 grid gap-2',
        shown.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3',
      )}
    >
      {shown.map((image, index) => (
        <li
          key={image.id}
          className="relative aspect-square overflow-hidden rounded-lg bg-ink/[0.06]"
        >
          <Image
            src={image.url}
            alt={image.alt ?? ''}
            fill
            sizes="(max-width: 640px) 45vw, 200px"
            className="object-cover"
          />
          {extra > 0 && index === shown.length - 1 ? (
            <span className="absolute inset-0 grid place-items-center bg-ink/55 font-display text-xl text-paper">
              +{extra}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
