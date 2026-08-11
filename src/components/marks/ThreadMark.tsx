import { cn } from '@/lib/cn'

/**
 * The wordmark: two lights and the thread between them.
 *
 * This mark is the seed of the whole visual identity --- the same two dots and
 * arc reappear as the homepage centrepiece, the empty states, the memories
 * timeline and the great circle on the map.
 */
export function ThreadMark({ className, showWord = true }: { className?: string; showWord?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg
        viewBox="0 0 34 16"
        className="h-4 w-[2.125rem] shrink-0 overflow-visible"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M4 12C10 3 24 3 30 12"
          stroke="url(#thread-mark-gradient)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="4" cy="12" r="3" fill={`hsl(var(--hue-a) 85% 66%)`} />
        <circle cx="30" cy="12" r="3" fill={`hsl(var(--hue-b) 85% 72%)`} />
        <defs>
          <linearGradient id="thread-mark-gradient" x1="4" y1="12" x2="30" y2="12">
            <stop stopColor={`hsl(var(--hue-a) 85% 66%)`} />
            <stop offset="1" stopColor={`hsl(var(--hue-b) 85% 72%)`} />
          </linearGradient>
        </defs>
      </svg>
      {showWord ? (
        <span className="font-display text-lg lowercase leading-none tracking-tight text-mist-100">
          same sky
        </span>
      ) : null}
    </span>
  )
}
