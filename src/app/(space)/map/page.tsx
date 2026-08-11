import type { Metadata } from 'next'
import { requireSpace, shortName } from '@/lib/session'
import { getLocations } from '@/server/queries/space'
import { geocodingAvailable } from '@/server/geocode'
import { coarsen, formatKm, haversineKm } from '@/lib/geo'
import { relativeDay } from '@/lib/date'
import { PageHeader } from '@/components/layout/PageHeader'
import { Globe, type GlobePoint } from '@/components/map/Globe'
import { LocationControls } from '@/components/map/LocationControls'
import { Panel } from '@/components/ui/Panel'
import { Avatar } from '@/components/ui/Avatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { Reveal } from '@/components/ui/Reveal'
import { CountUp } from '@/components/ui/CountUp'

export const metadata: Metadata = { title: 'our map' }

export default async function MapPage() {
  const space = await requireSpace()
  const locations = await getLocations()
  const now = new Date()

  const owner = space.members.find((m) => m.role === 'owner') ?? space.viewer
  const ordered = [owner, ...space.members.filter((m) => m.id !== owner.id)]

  const placed = ordered
    .map((profile) => ({ profile, location: locations.get(profile.id) }))
    .filter((entry): entry is { profile: (typeof ordered)[number]; location: NonNullable<typeof entry.location> } =>
      Boolean(entry.location),
    )

  // Distance from the stored precision; only a rounded copy is sent onward.
  const distanceKm =
    placed.length >= 2 ? haversineKm(placed[0]!.location, placed[1]!.location) : null

  const points: GlobePoint[] = placed.map(({ profile, location }) => {
    const rounded = coarsen(location)
    return {
      id: profile.id,
      name: shortName(profile),
      label: location.label,
      latitude: rounded.latitude,
      longitude: rounded.longitude,
      hue: profile.hue,
    }
  })

  const mine = locations.get(space.viewer.id) ?? null

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="our map"
        note={
          distanceKm === null
            ? 'two points, once we have both put one down'
            : `${formatKm(distanceKm)} of earth, and one line across it`
        }
      />

      <Reveal>
        <div className="relative">
          <Globe points={points} />
          {points.length > 0 ? (
            <p className="annotation mt-1 text-center text-mist-500">drag to turn it</p>
          ) : null}
        </div>
      </Reveal>

      {distanceKm !== null ? (
        <Reveal delay={100}>
          <p className="text-center">
            <CountUp
              value={distanceKm}
              className="font-display text-4xl leading-none text-mist-100 sm:text-5xl"
              format={(n) => Math.round(n).toLocaleString('en-GB')}
            />
            <span className="ml-2 text-base lowercase text-mist-400">km between us</span>
          </p>
        </Reveal>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {ordered.map((profile, index) => {
          const location = locations.get(profile.id)
          const isViewer = profile.id === space.viewer.id

          return (
            <Reveal key={profile.id} delay={140 + index * 60}>
              <Panel label={isViewer ? 'you' : shortName(profile)}>
                <div className="flex items-center gap-3">
                  <Avatar profile={profile} size="lg" />
                  <div className="min-w-0">
                    {location ? (
                      <>
                        <p className="truncate font-display text-xl lowercase text-mist-100">
                          {location.label ?? 'somewhere'}
                        </p>
                        <p className="annotation text-mist-500">
                          set {relativeDay(new Date(location.updated_at), now, space.viewer.timezone)}
                          {location.source === 'manual' ? ', by hand' : ''}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm text-mist-400">
                        {isViewer ? 'you have not put a point down yet' : 'nothing here yet'}
                      </p>
                    )}
                  </div>
                </div>
              </Panel>
            </Reveal>
          )
        })}
      </div>

      <Reveal delay={280}>
        <Panel label="where you are">
          <LocationControls
            hasLocation={Boolean(mine)}
            currentLabel={mine?.label ?? null}
            geocodingEnabled={geocodingAvailable()}
          />
          <p className="mt-4 text-xs leading-relaxed text-mist-500">
            nothing runs in the background and nothing is tracked. a point is only saved when you
            press the button, and only ever the city is shown - never the coordinates.
          </p>
        </Panel>
      </Reveal>

      {points.length === 0 ? (
        <EmptyState title="no points yet">
          once you save a place, and then the other one does, the line appears and the distance
          becomes real.
        </EmptyState>
      ) : null}

      <p className="text-center text-2xs text-mist-500">
        coastlines from natural earth. place names from openstreetmap.
      </p>
    </div>
  )
}
