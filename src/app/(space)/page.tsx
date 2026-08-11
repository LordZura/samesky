import { requireSpace, shortName } from '@/lib/session'
import {
  getLocations,
  getNextMeeting,
  getPastMeetings,
  getSchedules,
  getSpaceCounts,
} from '@/server/queries/space'
import { haversineKm } from '@/lib/geo'
import { RELATIONSHIP_START_FALLBACK } from '@/lib/env'
import { can } from '@/lib/permissions'
import { Constellation } from '@/components/scene/Constellation'
import { TogetherTimer } from '@/components/home/TogetherTimer'
import { DistancePanel } from '@/components/home/DistancePanel'
import { LocalTimes } from '@/components/home/LocalTimes'
import { NextMeeting } from '@/components/home/NextMeeting'
import { OurDay, type DayPerson } from '@/components/home/OurDay'
import { Reveal } from '@/components/ui/Reveal'

export default async function HomePage() {
  const space = await requireSpace()
  const now = new Date()
  const serverNow = now.toISOString()

  const [locations, counts, nextMeeting, pastMeetings, schedules] = await Promise.all([
    getLocations(),
    getSpaceCounts(),
    getNextMeeting(now),
    getPastMeetings(now, 6),
    getSchedules(),
  ])

  const owner = space.members.find((m) => m.role === 'owner') ?? space.viewer
  const partner = space.members.find((m) => m.id !== owner.id) ?? null

  const here = locations.get(owner.id)
  const there = partner ? locations.get(partner.id) : undefined
  const distanceKm = here && there ? haversineKm(here, there) : null

  // The database is the source of truth; the env var is only a first-boot
  // fallback for before anyone has set the date from the site itself.
  const startDate = space.settings.relationship_start ?? RELATIONSHIP_START_FALLBACK

  const archiveCount = counts.messages + counts.memories + counts.notes + counts.voiceNotes

  // Viewer first, so the shared-day summary can say "you" before the other name.
  const dayPeople: DayPerson[] = [
    space.viewer,
    ...space.members.filter((member) => member.id !== space.viewer.id),
  ].map((member) => ({
    id: member.id,
    name: shortName(member),
    hue: member.hue,
    timeZone: member.timezone,
    schedule: schedules.get(member.id) ?? null,
    isViewer: member.id === space.viewer.id,
  }))

  return (
    <div className="flex flex-col gap-8 md:gap-10">
      <section className="relative">
        <Reveal>
          <h1 className="font-display text-[2.75rem] leading-none lowercase text-mist-100 sm:text-6xl">
            hi {shortName(space.viewer)}
          </h1>
        </Reveal>

        <Reveal delay={120}>
          <Constellation
            className="mt-2"
            labelA={shortName(owner)}
            labelB={partner ? shortName(partner) : 'you'}
            distanceKm={distanceKm}
            archiveCount={archiveCount}
          />
        </Reveal>

        <Reveal delay={260}>
          <p className="annotation text-center text-mist-500">
            {archiveCount === 0
              ? 'nothing kept here yet - the sky fills up as we use it'
              : `${archiveCount.toLocaleString('en-GB')} ${archiveCount === 1 ? 'thing' : 'things'} kept here so far`}
          </p>
        </Reveal>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Reveal delay={320}>
          <TogetherTimer
            startDate={startDate}
            timeZone={space.viewer.timezone}
            serverNow={serverNow}
            canEdit={can(space.viewer, 'edit-space-settings')}
          />
        </Reveal>

        <Reveal delay={380}>
          <DistancePanel distanceKm={distanceKm} />
        </Reveal>

        <Reveal delay={440}>
          <LocalTimes people={space.members} viewerId={space.viewer.id} serverNow={serverNow} />
        </Reveal>

        <Reveal delay={500}>
          <NextMeeting
            meeting={nextMeeting}
            pastMeetings={pastMeetings}
            timeZone={space.viewer.timezone}
            serverNow={serverNow}
          />
        </Reveal>
      </div>

      {/* Full width: two rows on one axis need the horizontal room. */}
      <Reveal delay={560}>
        <OurDay
          people={dayPeople}
          viewerTimeZone={space.viewer.timezone}
          serverNow={serverNow}
        />
      </Reveal>
    </div>
  )
}
