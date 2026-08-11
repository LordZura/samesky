import Link from 'next/link'
import { cn } from '@/lib/cn'
import { pad } from '@/lib/date'

const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
] as const

/**
 * Year, then month - the hierarchy from the brief, and nothing like a
 * calendar grid.
 *
 * Twelve chips per year is the entire control. Months holding something are
 * lit and carry a count; empty months stay reachable but recede, so the shape
 * of where our life together actually happened is visible at a glance.
 */
export function MonthNavigator({
  years,
  counts,
  selected,
}: {
  years: number[]
  counts: Map<string, number>
  /** 'YYYY-MM' */
  selected: string
}) {
  const selectedYear = Number(selected.slice(0, 4))
  const selectedMonth = Number(selected.slice(5, 7))

  /** Land on a month that has something in it, when there is one. */
  const yearHref = (year: number): string => {
    for (let month = 12; month >= 1; month -= 1) {
      const key = `${year}-${pad(month)}`
      if (counts.get(key)) return `/memories?m=${key}`
    }
    return `/memories?m=${year}-01`
  }

  return (
    <div className="flex flex-col gap-3">
      {years.length > 1 ? (
        <div className="scroll-fade-x no-scrollbar -mx-1 overflow-x-auto px-1">
          <ul className="flex w-max gap-1.5">
            {years.map((year) => {
              const active = year === selectedYear
              return (
                <li key={year}>
                  <Link
                    href={yearHref(year)}
                    aria-current={active ? 'true' : undefined}
                    className={cn(
                      'block rounded-full px-3.5 py-1.5 font-display text-lg leading-none transition-colors duration-200',
                      active
                        ? 'bg-iris-500/18 text-mist-100'
                        : 'text-mist-500 hover:bg-night-700/60 hover:text-mist-300',
                    )}
                  >
                    {year}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}

      <div className="relative">
        <ul className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
          {MONTHS.map((label, index) => {
            const month = index + 1
            const key = `${selectedYear}-${pad(month)}`
            const count = counts.get(key) ?? 0
            const active = month === selectedMonth

            return (
              <li key={label}>
                <Link
                  href={`/memories?m=${key}`}
                  aria-current={active ? 'true' : undefined}
                  className={cn(
                    'relative flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2',
                    'text-xs lowercase transition-all duration-200',
                    active
                      ? 'bg-iris-500/18 text-mist-100 ring-1 ring-inset ring-iris-400/30'
                      : count > 0
                        ? 'text-mist-300 hover:bg-night-700/60'
                        : 'text-mist-600 hover:bg-night-800/60 hover:text-mist-400',
                  )}
                >
                  {label}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'block size-1.5 rounded-full transition-colors duration-200',
                      count > 0 ? 'bg-iris-400' : 'bg-night-400',
                    )}
                    style={
                      count > 0
                        ? { boxShadow: '0 0 6px 1px hsl(var(--hue-b) 85% 68% / 0.6)' }
                        : undefined
                    }
                  />
                  {count > 0 ? (
                    <span className="sr-only">
                      {count} {count === 1 ? 'memory' : 'memories'}
                    </span>
                  ) : (
                    <span className="sr-only">nothing kept</span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
