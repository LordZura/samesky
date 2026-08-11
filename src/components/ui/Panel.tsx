import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * The standard "the app is telling you something" surface: a pane of night
 * with a hairline, a small lowercase label, and room to breathe.
 *
 * Anything one of us actually wrote gets a paper surface instead.
 */
export function Panel({
  label,
  action,
  children,
  className,
  as: Tag = 'section',
}: {
  label?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article'
}) {
  return (
    <Tag
      className={cn(
        'veil relative overflow-hidden rounded-2xl px-4 py-4 sm:px-5 sm:py-5',
        className,
      )}
    >
      {label || action ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          {label ? <h2 className="eyebrow font-sans">{label}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </Tag>
  )
}
