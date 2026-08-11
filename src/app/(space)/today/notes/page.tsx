import type { Metadata } from 'next'
import Link from 'next/link'
import { requireSpace, shortName } from '@/lib/session'
import { listDailyNotes, listVoiceNotes, toNoteView } from '@/server/queries/today'
import { PageHeader } from '@/components/layout/PageHeader'
import { NoteItem, type NoteView } from '@/components/today/DailyNotes'
import { VoiceNoteArchiveItem, type VoiceNoteItem } from '@/components/today/VoiceNoteArchiveItem'
import { Pagination } from '@/components/ui/Pagination'
import { EmptyState } from '@/components/ui/EmptyState'
import { ChevronLeftIcon } from '@/components/marks/Icons'

export const metadata: Metadata = { title: 'everything left here' }

const PAGE_SIZE = 20

type Entry =
  | { kind: 'note'; at: number; note: NoteView }
  | { kind: 'voice'; at: number; voice: VoiceNoteItem }

/**
 * Notes and voice notes in one stream.
 *
 * They are two tables but one habit, so the archive reads them as a single
 * chronology. Both sources are fetched up to the end of the requested page and
 * merged in memory - correct ordering without a database view, and at these
 * volumes the extra rows cost nothing.
 */
export default async function NotesArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const space = await requireSpace()
  const { page: pageParam } = await searchParams
  const page = Math.max(1, Number.parseInt(pageParam ?? '1', 10) || 1)

  const upTo = page * PAGE_SIZE
  const [notes, voice] = await Promise.all([listDailyNotes(upTo), listVoiceNotes(upTo)])

  const entries: Entry[] = [
    ...notes.items.map((note) => ({
      kind: 'note' as const,
      at: new Date(note.created_at).getTime(),
      note: toNoteView(note, space.members),
    })),
    ...voice.items.map((item) => {
      const author = space.members.find((m) => m.id === item.authorId)
      return {
        kind: 'voice' as const,
        at: new Date(item.createdAt).getTime(),
        voice: {
          id: item.id,
          url: item.url,
          authorId: item.authorId,
          authorName: shortName(author),
          authorHue: author?.hue ?? 270,
          durationMs: item.durationMs,
          createdAt: item.createdAt,
        },
      }
    }),
  ].sort((a, b) => b.at - a.at)

  const total = notes.total + voice.total
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const slice = entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const now = new Date()
  const timeZone = space.viewer.timezone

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
        title="everything left here"
        note={total === 0 ? 'nothing yet' : `${total} small ${total === 1 ? 'thing' : 'things'}`}
      />

      {slice.length === 0 ? (
        <EmptyState title="nothing left here yet">
          notes and recordings from the today page collect here, oldest kept forever.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {slice.map((entry, index) =>
            entry.kind === 'note' ? (
              <NoteItem
                key={`note-${entry.note.id}`}
                note={entry.note}
                mine={entry.note.authorId === space.viewer.id}
                now={now}
                timeZone={timeZone}
                tilt={index % 2 === 0 ? -0.25 : 0.25}
              />
            ) : (
              <VoiceNoteArchiveItem
                key={`voice-${entry.voice.id}`}
                note={entry.voice}
                mine={entry.voice.authorId === space.viewer.id}
                now={now}
                timeZone={timeZone}
              />
            ),
          )}
        </ul>
      )}

      <Pagination
        page={page}
        lastPage={lastPage}
        hrefFor={(p) => (p === 1 ? '/today/notes' : `/today/notes?page=${p}`)}
      />
    </div>
  )
}
