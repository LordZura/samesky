import type { Metadata } from 'next'
import { requireSpace, shortName } from '@/lib/session'
import { getLinkedMemories, listFutureItems } from '@/server/queries/future'
import { PageHeader } from '@/components/layout/PageHeader'
import { FutureBoard, type FutureView } from '@/components/future/FutureBoard'
import type { FutureItem, Profile } from '@/types/database'

export const metadata: Metadata = { title: 'future' }

export default async function FuturePage() {
  const space = await requireSpace()
  const { want, done } = await listFutureItems()

  const linked = await getLinkedMemories(done.map((item) => item.id))

  const toView = (item: FutureItem): FutureView => {
    const creator = space.members.find((m) => m.id === item.created_by)
    const finisher = item.completed_by
      ? space.members.find((m) => m.id === item.completed_by)
      : undefined

    return {
      id: item.id,
      title: item.title,
      description: item.description,
      targetDate: item.target_date,
      completedAt: item.completed_at,
      completedByName: finisher ? nameFor(finisher, space.viewer.id) : null,
      createdByName: shortName(creator),
      createdById: item.created_by,
      createdByHue: creator?.hue ?? 270,
      memoryId: linked.get(item.id) ?? null,
    }
  }

  const total = want.length + done.length

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="future"
        note={
          total === 0
            ? 'everything we have not done yet'
            : `${want.length} to go, ${done.length} behind us`
        }
      />

      <FutureBoard
        want={want.map(toView)}
        done={done.map(toView)}
        viewerId={space.viewer.id}
        timeZone={space.viewer.timezone}
      />
    </div>
  )
}

function nameFor(profile: Profile, viewerId: string): string {
  return profile.id === viewerId ? 'you' : shortName(profile)
}
