import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Empty states carry the same motif as everything else - a thread that has
 * not reached anything yet - so a page with no content still looks designed
 * rather than broken.
 */
export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-2xl border border-dashed border-night-400/60 px-6 py-10 text-center',
        className,
      )}
    >
      <EmptyMark />
      <p className="font-display text-lg lowercase text-mist-200">{title}</p>
      {children ? (
        <div className="max-w-[38ch] text-sm leading-relaxed text-balance text-mist-400">
          {children}
        </div>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}

function EmptyMark() {
  return (
    <svg
      viewBox="0 0 72 28"
      className="h-7 w-18 text-iris-400/45"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M6 21C18 5 54 5 66 21"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeDasharray="3 5"
        opacity="0.75"
      />
      <circle cx="6" cy="21" r="3" fill="currentColor" />
      <circle cx="66" cy="21" r="3" fill="currentColor" opacity="0.4" />
    </svg>
  )
}
