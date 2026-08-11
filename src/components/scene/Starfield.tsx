import { cn } from '@/lib/cn'

/**
 * Ambient stars.
 *
 * Positions come from a seeded PRNG rather than Math.random, for two reasons:
 * the server and the client draw exactly the same sky (so React never reports
 * a hydration mismatch), and a given page always looks the same on every
 * visit instead of reshuffling under you.
 *
 * Entirely server-rendered - the twinkle is CSS, so this ships no JavaScript.
 */

/** mulberry32: tiny, fast, good enough for scattering dots. */
function makeRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type StarfieldProps = {
  count?: number
  seed?: number
  className?: string
  /** Region to scatter within, in the parent SVG's own units. */
  width?: number
  height?: number
  /** Keeps stars away from the middle, where the centrepiece lives. */
  avoidCentre?: boolean
}

export function starPositions({
  count = 40,
  seed = 7,
  width = 100,
  height = 100,
  avoidCentre = false,
}: StarfieldProps) {
  const random = makeRandom(seed)
  const stars: Array<{
    x: number
    y: number
    r: number
    min: number
    max: number
    duration: number
    delay: number
  }> = []

  let guard = 0
  while (stars.length < count && guard < count * 12) {
    guard += 1
    const x = random() * width
    const y = random() * height

    if (avoidCentre) {
      const dx = (x - width / 2) / (width / 2)
      const dy = (y - height / 2) / (height / 2)
      if (Math.hypot(dx, dy * 1.5) < 0.52) continue
    }

    const bright = random()
    stars.push({
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      r: Math.round((0.5 + bright * 1.2) * 100) / 100,
      min: Math.round((0.12 + bright * 0.18) * 100) / 100,
      max: Math.round((0.4 + bright * 0.5) * 100) / 100,
      duration: Math.round((3.5 + random() * 5) * 10) / 10,
      delay: Math.round(random() * 6 * 10) / 10,
    })
  }

  return stars
}

/** Standalone starfield with its own viewBox. */
export function Starfield({
  count = 40,
  seed = 7,
  className,
  width = 100,
  height = 100,
}: StarfieldProps) {
  const stars = starPositions({ count, seed, width, height })

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn('pointer-events-none', className)}
      aria-hidden="true"
      focusable="false"
    >
      <Stars stars={stars} />
    </svg>
  )
}

/** Star group for embedding inside a larger scene. */
export function Stars({ stars }: { stars: ReturnType<typeof starPositions> }) {
  return (
    <g fill="currentColor">
      {stars.map((star, i) => (
        <circle
          key={i}
          cx={star.x}
          cy={star.y}
          r={star.r}
          className="animate-[twinkle_var(--twinkle-duration)_var(--twinkle-delay)_ease-in-out_infinite]"
          style={
            {
              opacity: star.min,
              transformOrigin: `${star.x}px ${star.y}px`,
              '--twinkle-duration': `${star.duration}s`,
              '--twinkle-delay': `${star.delay}s`,
              '--twinkle-min': star.min,
              '--twinkle-max': star.max,
            } as React.CSSProperties
          }
        />
      ))}
    </g>
  )
}
