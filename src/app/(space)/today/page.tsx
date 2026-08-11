import type { Metadata } from 'next'
import Link from 'next/link'
import { requireSpace, shortName, spaceTimeZone } from '@/lib/session'
import {
  countQueuedQuestions,
  getAnswers,
  getStatuses,
  getTodaysQuestion,
  listDailyNotes,
  listVoiceNotes,
  toNoteView,
} from '@/server/queries/today'
import { dayKey, formatShortDay } from '@/lib/date'
import { PageHeader } from '@/components/layout/PageHeader'
import { StatusPair, type StatusEntry } from '@/components/today/StatusPair'
import { QuestionOfTheDay, type AnswerView } from '@/components/today/QuestionOfTheDay'
import { DailyNotes, type NoteView } from '@/components/today/DailyNotes'
import { VoiceNotes, type VoiceNoteItem } from '@/components/today/VoiceNotes'
import { TodayRealtime } from '@/components/today/TodayRealtime'
import { Reveal } from '@/components/ui/Reveal'

export const metadata: Metadata = { title: 'today' }

export default async function TodayPage() {
  const space = await requireSpace()
  const now = new Date()
  const serverNow = now.toISOString()
  const timeZone = space.viewer.timezone

  // One shared "today" for both people, so we always get the same question.
  const spaceDay = dayKey(now, spaceTimeZone(space))

  const [statuses, question, notes, voice, queuedCount] = await Promise.all([
    getStatuses(),
    getTodaysQuestion(spaceDay),
    listDailyNotes(6),
    listVoiceNotes(4),
    countQueuedQuestions(),
  ])

  const answers = question ? await getAnswers(question.id) : []
  const mine = answers.find((answer) => answer.author_id === space.viewer.id) ?? null
  const others = answers.find((answer) => answer.author_id !== space.viewer.id) ?? null

  const asView = (
    body: string,
    authorId: string,
  ): AnswerView => {
    const author = space.members.find((m) => m.id === authorId)
    return {
      body,
      authorName: shortName(author),
      authorHue: author?.hue ?? 270,
    }
  }

  const statusEntries: StatusEntry[] = space.members
    .map((member) => statuses.get(member.id))
    .filter((status): status is NonNullable<typeof status> => Boolean(status))
    .map((status) => ({
      profileId: status.profile_id,
      body: status.body,
      song: status.song,
      updatedAt: status.updated_at,
    }))

  const noteViews: NoteView[] = notes.items.map((note) => toNoteView(note, space.members))

  const voiceViews: VoiceNoteItem[] = voice.items.map((item) => {
    const author = space.members.find((m) => m.id === item.authorId)
    return {
      id: item.id,
      url: item.url,
      authorId: item.authorId,
      authorName: shortName(author),
      authorHue: author?.hue ?? 270,
      durationMs: item.durationMs,
      createdAt: item.createdAt,
    }
  })

  const partner = space.partner

  return (
    <div className="flex flex-col gap-6">
      <TodayRealtime />

      <PageHeader title="today" note={formatShortDay(now, timeZone)} />

      <Reveal>
        <StatusPair
          members={space.members}
          viewerId={space.viewer.id}
          statuses={statusEntries}
          serverNow={serverNow}
          timeZone={timeZone}
        />
      </Reveal>

      <Reveal delay={80}>
        <QuestionOfTheDay
          question={question ? { id: question.id, prompt: question.prompt } : null}
          myAnswer={mine ? asView(mine.body, mine.author_id) : null}
          /*
           * The other answer is only ever sent to the browser once you have
           * written yours. Before that it is not hidden with CSS - it is not
           * in the payload at all.
           */
          theirAnswer={mine && others ? asView(others.body, others.author_id) : null}
          partnerName={shortName(partner)}
          queuedCount={queuedCount}
        />
      </Reveal>

      <div className="grid gap-6 lg:grid-cols-2">
        <Reveal delay={140}>
          <DailyNotes
            notes={noteViews}
            viewerId={space.viewer.id}
            serverNow={serverNow}
            timeZone={timeZone}
            total={notes.total}
          />
        </Reveal>

        <Reveal delay={200}>
          <VoiceNotes
            notes={voiceViews}
            viewerId={space.viewer.id}
            profileId={space.viewer.id}
            serverNow={serverNow}
            timeZone={timeZone}
            total={voice.total}
          />
        </Reveal>
      </div>

      <Reveal delay={260}>
        <p className="annotation text-center text-mist-500">
          <Link
            href="/today/questions"
            className="underline decoration-dotted underline-offset-4 transition-colors hover:text-mist-300"
          >
            every question we have been asked
          </Link>
          <span aria-hidden="true" className="mx-2">
            ·
          </span>
          <Link
            href="/today/notes"
            className="underline decoration-dotted underline-offset-4 transition-colors hover:text-mist-300"
          >
            everything left here
          </Link>
        </p>
      </Reveal>
    </div>
  )
}
