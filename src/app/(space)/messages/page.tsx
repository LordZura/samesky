import type { Metadata } from 'next'
import Link from 'next/link'
import { requireSpace } from '@/lib/session'
import { listMessages, toMessageView } from '@/server/queries/messages'
import { can } from '@/lib/permissions'
import { pageSize } from '@/config/site'
import { PageHeader } from '@/components/layout/PageHeader'
import { RandomMessage } from '@/components/messages/RandomMessage'
import { ComposeMessage } from '@/components/messages/ComposeMessage'
import { MessageCard } from '@/components/messages/MessageCard'
import { Reveal } from '@/components/ui/Reveal'
import { Pagination } from '@/components/ui/Pagination'

export const metadata: Metadata = { title: 'messages' }

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const space = await requireSpace()
  const { page: pageParam } = await searchParams

  const page = Math.max(1, Number.parseInt(pageParam ?? '1', 10) || 1)
  const { items, total } = await listMessages(page, pageSize.messages)
  const views = items.map((message) => toMessageView(message, space.members))

  const lastPage = Math.max(1, Math.ceil(total / pageSize.messages))
  const timeZone = space.viewer.timezone

  return (
    <div className="flex flex-col gap-10 md:gap-14">
      <PageHeader
        title="messages"
        note={
          total === 0
            ? 'a place for the things worth saying twice'
            : `${total} ${total === 1 ? 'thing' : 'things'} written down so far`
        }
        action={
          can(space.viewer, 'write-message') ? (
            <ComposeMessage profileId={space.viewer.id} timeZone={timeZone} />
          ) : null
        }
      />

      <Reveal delay={80}>
        <RandomMessage timeZone={timeZone} hasMessages={total > 0} />
      </Reveal>

      {total > 0 ? (
        <section className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <h2 className="eyebrow font-sans">all of them</h2>
            <span aria-hidden="true" className="h-px flex-1 bg-night-400/50" />
          </div>

          <ul className="grid gap-4 sm:grid-cols-2">
            {views.map((message, i) => (
              <li key={message.id}>
                <Reveal delay={Math.min(i * 45, 360)}>
                  <Link
                    href={`/messages/${message.id}`}
                    className="block rounded-2xl transition-transform duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-0.5"
                  >
                    <MessageCard
                      message={message}
                      timeZone={timeZone}
                      compact
                      tilt={i % 2 === 0 ? -0.3 : 0.3}
                    />
                  </Link>
                </Reveal>
              </li>
            ))}
          </ul>

          <Pagination
            page={page}
            lastPage={lastPage}
            hrefFor={(p) => (p === 1 ? '/messages' : `/messages?page=${p}`)}
            className="mt-2"
          />
        </section>
      ) : null}
    </div>
  )
}
