'use client'

import { formatClock, isNightTime, zoneOffsetLabel } from '@/lib/date'
import { useNow } from '@/hooks/useNow'
import { Panel } from '@/components/ui/Panel'
import { Avatar } from '@/components/ui/Avatar'
import type { Profile } from '@/types/database'

/**
 * Two small clocks side by side.
 *
 * Deliberately understated - the point is the glance, not a pair of giant
 * dials. The little moon appears when it is the middle of the night where the
 * other person is, which is the actually useful part of knowing their time.
 */
export function LocalTimes({
  people,
  viewerId,
  serverNow,
}: {
  people: Profile[]
  viewerId: string
  serverNow: string
}) {
  // Minute resolution, so a 15s tick is more than enough.
  const now = useNow(15_000, serverNow)
  const viewer = people.find((p) => p.id === viewerId)
  const baseZone = viewer?.timezone ?? 'UTC'

  return (
    <Panel label="our clocks">
      <ul className="flex flex-col gap-3">
        {people.map((person) => {
          const night = isNightTime(now, person.timezone)
          const isViewer = person.id === viewerId
          const offset = isViewer ? null : zoneOffsetLabel(now, person.timezone, baseZone)

          return (
            <li key={person.id} className="flex items-center gap-3">
              <Avatar profile={person} size="sm" />

              <span className="min-w-0 flex-1 truncate text-sm lowercase text-mist-300">
                {(person.nickname || person.display_name).toLowerCase()}
                {isViewer ? <span className="text-mist-500"> (you)</span> : null}
              </span>

              {night ? <Moon /> : null}

              {offset ? (
                <span className="annotation shrink-0 text-mist-500">{offset}</span>
              ) : null}

              <time
                dateTime={now.toISOString()}
                className="tabular shrink-0 font-display text-xl leading-none text-mist-100"
              >
                {formatClock(now, person.timezone)}
              </time>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function Moon() {
  return (
    <span title="probably asleep" className="shrink-0 text-iris-300/70">
      <span className="sr-only">it is night there</span>
      <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden="true">
        <path d="M13.2 9.6A5.8 5.8 0 0 1 6.4 2.8a5.8 5.8 0 1 0 6.8 6.8z" />
      </svg>
    </span>
  )
}
