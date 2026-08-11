import Image from 'next/image'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { formatStamp } from '@/lib/date'
import type { MessageView } from '@/server/queries/messages'

/**
 * A message, on paper.
 *
 * The rule of the design: anything one of us actually wrote sits on warm paper
 * with ink on it, never on the dark interface chrome. That is what stops the
 * archive from reading like a list of database rows.
 *
 * The date is not decoration - it is shown at full precision, because knowing
 * exactly when something was written is half of what makes it worth keeping.
 */
export function MessageCard({
  message,
  timeZone,
  tilt = 0,
  compact,
  action,
  className,
}: {
  message: MessageView
  timeZone: string
  /** Degrees. A hair of rotation, so a column of these looks placed by hand. */
  tilt?: number
  compact?: boolean
  action?: ReactNode
  className?: string
}) {
  const written = new Date(message.writtenAt)

  return (
    <article
      className={cn(
        'paper paper-grain rounded-2xl',
        compact ? 'px-4 py-4 sm:px-5' : 'px-5 py-5 sm:px-7 sm:py-7',
        className,
      )}
      style={tilt ? { rotate: `${tilt}deg` } : undefined}
    >
      {message.imageUrl ? (
        <div
          className={cn(
            'relative mb-4 w-full overflow-hidden rounded-xl bg-ink/[0.06]',
            compact ? 'h-40' : 'h-56 sm:h-72',
          )}
        >
          <Image
            src={message.imageUrl}
            alt=""
            fill
            className="object-contain"
            sizes={compact ? '(max-width: 640px) 92vw, 320px' : '(max-width: 640px) 92vw, 620px'}
          />
        </div>
      ) : null}

      {message.title ? (
        <h3
          className={cn(
            'font-display lowercase text-ink',
            compact ? 'text-lg' : 'text-2xl sm:text-[1.75rem]',
          )}
        >
          {message.title}
        </h3>
      ) : null}

      <p
        className={cn(
          'whitespace-pre-line text-pretty text-ink-soft',
          message.title && 'mt-2',
          compact ? 'line-clamp-4 text-[0.9375rem] leading-relaxed' : 'text-base leading-[1.75] sm:text-[1.0625rem]',
        )}
      >
        {message.body}
      </p>

      <footer className="mt-5 flex items-end justify-between gap-3">
        <span className="flex items-center gap-2">
          <PaperThread hue={message.authorHue} />
          <time dateTime={message.writtenAt} className="annotation text-ink-faint">
            {formatStamp(written, timeZone)}
          </time>
        </span>
        {action}
      </footer>
    </article>
  )
}

/** The site's mark again, sized for a signature line. */
function PaperThread({ hue }: { hue: number }) {
  return (
    <svg viewBox="0 0 26 10" className="h-2.5 w-6.5 shrink-0" fill="none" aria-hidden="true">
      <path d="M3 8C7 2 19 2 23 8" stroke="currentColor" className="text-ink/25" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="3" cy="8" r="2" className="fill-ink/30" />
      <circle cx="23" cy="8" r="2" fill={`hsl(${hue} 60% 55%)`} />
    </svg>
  )
}
