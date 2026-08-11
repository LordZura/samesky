import Link from 'next/link'
import { CountUp } from '@/components/ui/CountUp'
import { Panel } from '@/components/ui/Panel'
import { buttonClass } from '@/components/ui/Button'

/**
 * The distance between the two saved points.
 *
 * The number is a real great-circle calculation done on the server from the
 * stored coordinates (see lib/geo). Nothing here is a stand-in.
 */
export function DistancePanel({ distanceKm }: { distanceKm: number | null }) {
  if (distanceKm === null) {
    return (
      <Panel label="between us">
        <p className="text-sm text-mist-400">
          once we have both saved a place, this turns into a real number.
        </p>
        <Link href="/map" className={buttonClass('ghost', 'sm', 'mt-3')}>
          open the map
        </Link>
      </Panel>
    )
  }

  const near = distanceKm < 1

  return (
    <Panel label="between us">
      {near ? (
        <p className="font-display text-3xl leading-none text-mist-100 sm:text-4xl">
          no distance at all
        </p>
      ) : (
        <p className="flex items-baseline gap-2">
          <CountUp
            value={distanceKm}
            className="font-display text-3xl leading-none text-mist-100 sm:text-4xl"
            format={(n) =>
              distanceKm < 10 ? (Math.round(n * 10) / 10).toFixed(1) : Math.round(n).toLocaleString('en-GB')
            }
          />
          <span className="text-sm lowercase text-mist-400">km between us</span>
        </p>
      )}

      <p className="annotation mt-3 text-mist-400">
        {near ? 'somehow, right now, none' : 'as the crow flies, over the curve of the earth'}
      </p>
    </Panel>
  )
}
