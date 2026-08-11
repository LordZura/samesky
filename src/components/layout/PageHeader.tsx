import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Every page opens the same way: a lowercase title, an optional aside in the
 * handwritten face, and whatever action belongs to that page on the right.
 */
export function PageHeader({
  title,
  note,
  action,
  className,
}: {
  title: string
  note?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-x-4 gap-y-3', className)}>
      <div>
        <h1 className="font-display text-[2.25rem] leading-none lowercase text-mist-100 sm:text-5xl">
          {title}
        </h1>
        {note ? <p className="annotation mt-2.5 text-mist-400">{note}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  )
}
