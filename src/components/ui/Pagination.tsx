import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/marks/Icons'

/**
 * Plain links, so the browser's back button and a cold reload both behave.
 * No client state, no infinite scroll that loses your place.
 */
export function Pagination({
  page,
  lastPage,
  hrefFor,
  newerLabel = 'newer',
  olderLabel = 'older',
  className,
}: {
  page: number
  lastPage: number
  hrefFor: (page: number) => string
  newerLabel?: string
  olderLabel?: string
  className?: string
}) {
  if (lastPage <= 1) return null

  return (
    <nav aria-label="pages" className={`flex items-center justify-between gap-3 ${className ?? ''}`}>
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={buttonClass('ghost', 'sm', 'gap-1.5')}>
          <ChevronLeftIcon className="size-4" />
          {newerLabel}
        </Link>
      ) : (
        <span />
      )}

      <span className="annotation text-mist-500">
        {page} of {lastPage}
      </span>

      {page < lastPage ? (
        <Link href={hrefFor(page + 1)} className={buttonClass('ghost', 'sm', 'gap-1.5')}>
          {olderLabel}
          <ChevronRightIcon className="size-4" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  )
}
