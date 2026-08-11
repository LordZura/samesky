import type { Metadata } from 'next'
import { requireSpace } from '@/lib/session'
import {
  getMemoryMonths,
  listMemoriesForMonth,
  toMemoryViews,
} from '@/server/queries/memories'
import { dayKey, formatMonthKey, parseCalendarDate } from '@/lib/date'
import { RELATIONSHIP_START_FALLBACK } from '@/lib/env'
import { PageHeader } from '@/components/layout/PageHeader'
import { MonthNavigator } from '@/components/memories/MonthNavigator'
import { MemoryTimeline } from '@/components/memories/MemoryTimeline'
import { ComposeMemory, type MemoryPrefill } from '@/components/memories/ComposeMemory'
import { EmptyState } from '@/components/ui/EmptyState'
import { Reveal } from '@/components/ui/Reveal'

export const metadata: Metadata = { title: 'memories' }

type Search = {
  m?: string
  compose?: string
  title?: string
  on?: string
  future?: string
}

const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/

export default async function MemoriesPage({
  searchParams,
}: {
  searchParams: Promise<Search>
}) {
  const space = await requireSpace()
  const search = await searchParams
  const months = await getMemoryMonths()

  const counts = new Map(months.map((month) => [month.monthKey, month.count]))
  const thisMonth = dayKey(new Date(), space.viewer.timezone).slice(0, 7)

  // Default to the most recent month that actually has something in it, so
  // opening the page lands somewhere with content rather than on a blank
  // current month.
  const requested = search.m && MONTH_KEY.test(search.m) ? search.m : null
  const selected = requested ?? months[0]?.monthKey ?? thisMonth

  const memories = await listMemoriesForMonth(selected)
  const views = await toMemoryViews(memories, space.members)

  const years = buildYears(months, thisMonth, space.settings.relationship_start)

  const prefill: MemoryPrefill | undefined =
    search.compose === '1'
      ? {
          title: search.title?.slice(0, 140),
          happenedOn: parseCalendarDate(search.on ?? '') ? search.on : undefined,
          futureItemId: /^[0-9a-f-]{36}$/i.test(search.future ?? '') ? search.future : undefined,
        }
      : undefined

  const total = months.reduce((sum, month) => sum + month.count, 0)

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="memories"
        note={
          total === 0
            ? 'the archive starts whenever we want it to'
            : `${total} kept, across ${months.length} ${months.length === 1 ? 'month' : 'months'}`
        }
        action={
          <ComposeMemory
            profileId={space.viewer.id}
            defaultOpen={search.compose === '1'}
            prefill={prefill}
            monthKey={selected}
          />
        }
      />

      <MonthNavigator years={years} counts={counts} selected={selected} />

      <section aria-live="polite">
        <h2 className="sr-only">{formatMonthKey(selected)}</h2>

        {views.length > 0 ? (
          <MemoryTimeline memories={views} viewerId={space.viewer.id} />
        ) : (
          <Reveal>
            <EmptyState title={`nothing from ${formatMonthKey(selected, false)} yet`}>
              {selected > thisMonth
                ? 'this month has not happened yet.'
                : 'a quiet month, or one we have not written down. it can be filled in later.'}
            </EmptyState>
          </Reveal>
        )}
      </section>
    </div>
  )
}

/** Every year worth offering: from the first thing we kept (or the start of
 *  the relationship) through to now. */
function buildYears(
  months: Array<{ monthKey: string }>,
  thisMonth: string,
  relationshipStart: string | null,
): number[] {
  const currentYear = Number(thisMonth.slice(0, 4))
  const candidates = months.map((month) => Number(month.monthKey.slice(0, 4)))

  const start = relationshipStart ?? RELATIONSHIP_START_FALLBACK
  if (start) candidates.push(Number(start.slice(0, 4)))

  const earliest = candidates.length > 0 ? Math.min(...candidates) : currentYear
  const latest = Math.max(currentYear, ...(candidates.length > 0 ? candidates : [currentYear]))

  const years: number[] = []
  for (let year = latest; year >= earliest; year -= 1) years.push(year)
  return years
}
