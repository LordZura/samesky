import type { Metadata } from 'next'
import Link from 'next/link'
import { requireSpace, shortName } from '@/lib/session'
import { getQuestionArchive } from '@/server/queries/today'
import { formatCalendarLong } from '@/lib/date'
import { PageHeader } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { Reveal } from '@/components/ui/Reveal'
import { ChevronLeftIcon } from '@/components/marks/Icons'
import { cn } from '@/lib/cn'

export const metadata: Metadata = { title: 'questions' }

/**
 * Everything we have been asked, and what we each said.
 *
 * Answers are visible here without the "answer first" gate: by the time a
 * question is in the archive it has had its day, and the point of the archive
 * is to be able to read back through it.
 */
export default async function QuestionArchivePage() {
  const space = await requireSpace()
  const archive = await getQuestionArchive(60)

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <Link
        href="/today"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-mist-400 transition-colors hover:text-mist-200"
      >
        <ChevronLeftIcon className="size-4" />
        today
      </Link>

      <PageHeader
        title="questions"
        note={
          archive.length === 0
            ? 'nothing asked yet'
            : `${archive.length} asked, and answered as we went`
        }
      />

      {archive.length === 0 ? (
        <EmptyState title="no questions yet">
          the first one gets asked as soon as there is something in the queue.
        </EmptyState>
      ) : (
        <ol className="flex flex-col gap-6">
          {archive.map(({ question, answers }, index) => (
            <li key={question.id}>
              <Reveal delay={Math.min(index * 50, 350)}>
                <article className="veil rounded-2xl px-4 py-4 sm:px-5">
                  {question.asked_on ? (
                    <p className="annotation text-mist-500">
                      {formatCalendarLong(question.asked_on)}
                    </p>
                  ) : null}

                  <h2 className="mt-1 font-display text-xl leading-snug text-balance lowercase text-mist-100 sm:text-2xl">
                    {question.prompt}
                  </h2>

                  {answers.length === 0 ? (
                    <p className="mt-3 text-sm text-mist-500">neither of us got to this one.</p>
                  ) : (
                    <div className="mt-4 flex flex-col gap-2.5">
                      {answers.map((answer, position) => {
                        const author = space.members.find((m) => m.id === answer.author_id)
                        const mine = answer.author_id === space.viewer.id
                        return (
                          <figure
                            key={answer.id}
                            className={cn(
                              'paper paper-grain rounded-xl px-4 py-3',
                              position % 2 === 0 ? 'rotate-[-0.25deg]' : 'rotate-[0.25deg]',
                            )}
                          >
                            <figcaption className="annotation flex items-center gap-1.5 text-ink-faint">
                              <span
                                aria-hidden="true"
                                className="size-2 rounded-full"
                                style={{ background: `hsl(${author?.hue ?? 270} 65% 55%)` }}
                              />
                              {mine ? 'you' : shortName(author)}
                            </figcaption>
                            <p className="mt-1.5 whitespace-pre-line text-pretty leading-relaxed text-ink-soft">
                              {answer.body}
                            </p>
                          </figure>
                        )
                      })}
                    </div>
                  )}
                </article>
              </Reveal>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
