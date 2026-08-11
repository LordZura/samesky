import type { CSSProperties } from 'react'
import { cn } from '@/lib/cn'
import { starPositions, Stars } from '@/components/scene/Starfield'
import { distanceRatio } from '@/lib/geo'

/**
 * The centrepiece: two lights and the thread between them.
 *
 * Two things about it are real rather than decorative, which is the whole
 * point of it existing:
 *
 *   - the arc's height is derived from the actual distance between the two
 *     saved coordinates, so the drawing changes when one of us moves
 *   - the number of stars is the size of the archive, so the sky slowly fills
 *     up as the site is used
 *
 * Built as three stacked layers so it stays sharp and legible at every width:
 * a full-bleed star layer, a stretched thread layer (non-scaling strokes keep
 * the line even), and the lights themselves as HTML so they stay perfectly
 * round and their labels stay at a readable size on a phone.
 *
 * Ships zero JavaScript: every movement here is CSS.
 */
export function Constellation({
  labelA,
  labelB,
  distanceKm,
  archiveCount,
  className,
}: {
  labelA: string
  labelB: string
  distanceKm: number | null
  archiveCount: number
  className?: string
}) {
  // Positions in a 0-100 space, so the layer can stretch to any container.
  const A = { x: 16, y: 66 }
  const B = { x: 84, y: 52 }

  // Unknown distance draws a modest arc rather than a flat line, so the
  // "we have not set our locations yet" state still looks composed.
  const ratio = distanceKm === null ? 0.35 : distanceRatio(distanceKm)
  const lift = 17 + 26 * ratio

  const c1 = { x: A.x + (B.x - A.x) * 0.3, y: A.y - lift }
  const c2 = { x: A.x + (B.x - A.x) * 0.7, y: B.y - lift }
  const d = `M${A.x},${A.y} C${c1.x.toFixed(2)},${c1.y.toFixed(2)} ${c2.x.toFixed(2)},${c2.y.toFixed(2)} ${B.x},${B.y}`

  const stars = starPositions({
    count: Math.min(70, 16 + archiveCount),
    seed: 1987,
    width: 100,
    height: 100,
    avoidCentre: true,
  })

  return (
    <div
      className={cn(
        'relative h-48 w-full select-none sm:h-60 md:h-72',
        className,
      )}
      role="img"
      aria-label={
        distanceKm === null
          ? `${labelA} and ${labelB}, joined by a thread of light`
          : `${labelA} and ${labelB}, ${Math.round(distanceKm).toLocaleString('en-GB')} kilometres apart, joined by a thread of light`
      }
    >
      {/* --- stars ------------------------------------------------------- */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full text-iris-200"
        aria-hidden="true"
      >
        <Stars stars={stars} />
      </svg>

      {/* --- the thread -------------------------------------------------- */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="thread-line" x1={A.x} y1={A.y} x2={B.x} y2={B.y} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="hsl(var(--hue-a) 85% 66%)" stopOpacity="0.95" />
            <stop offset="0.5" stopColor="hsl(var(--hue-b) 80% 72%)" stopOpacity="0.55" />
            <stop offset="1" stopColor="hsl(var(--hue-b) 90% 76%)" stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {/* a wide, faint copy underneath does the glow more cheaply than a filter */}
        <path
          d={d}
          fill="none"
          stroke="url(#thread-line)"
          strokeWidth={7}
          strokeLinecap="round"
          opacity={0.14}
          vectorEffect="non-scaling-stroke"
          style={{ filter: 'blur(3px)' }}
        />
        <path
          d={d}
          fill="none"
          stroke="url(#thread-line)"
          strokeWidth={1.5}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          pathLength={100}
          strokeDasharray={100}
          className="animate-[draw_2.4s_var(--ease-out-soft)_both] [--draw-length:100]"
        />

        {/* signals travelling the line */}
        {[
          { duration: 13, delay: 0.4 },
          { duration: 17, delay: 5.5 },
          { duration: 21, delay: 10 },
        ].map((mote, i) => (
          <circle
            key={i}
            cx={0}
            cy={0}
            r={0.55}
            fill="hsl(var(--hue-b) 95% 88%)"
            className="mote animate-[drift_var(--drift-duration)_var(--drift-delay)_linear_infinite]"
            style={
              {
                offsetPath: `path("${d}")`,
                offsetRotate: '0deg',
                '--drift-duration': `${mote.duration}s`,
                '--drift-delay': `${mote.delay}s`,
              } as CSSProperties
            }
          />
        ))}
      </svg>

      {/* --- the two lights ---------------------------------------------- */}
      <Beacon x={A.x} y={A.y} hue="var(--hue-a)" label={labelA} phase="0s" />
      <Beacon x={B.x} y={B.y} hue="var(--hue-b)" label={labelB} phase="-3s" />
    </div>
  )
}

function Beacon({
  x,
  y,
  hue,
  label,
  phase,
}: {
  x: number
  y: number
  hue: string
  label: string
  phase: string
}) {
  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      <span className="relative grid place-items-center">
        {/* atmosphere */}
        <span
          aria-hidden="true"
          className="absolute size-24 rounded-full"
          style={{
            background: `radial-gradient(circle, hsl(${hue} 90% 68% / 0.24), transparent 62%)`,
          }}
        />
        {/* the slow ring leaving the light */}
        <span
          aria-hidden="true"
          className="motion-only absolute size-7 rounded-full border animate-[halo_7s_ease-out_infinite]"
          style={{ borderColor: `hsl(${hue} 90% 74% / 0.55)`, animationDelay: phase }}
        />
        {/* the light itself */}
        <span
          aria-hidden="true"
          className="relative block size-3 rounded-full animate-[breathe_6s_ease-in-out_infinite]"
          style={{
            background: `hsl(${hue} 95% 82%)`,
            boxShadow: `0 0 12px 2px hsl(${hue} 92% 70% / 0.75), 0 0 28px 6px hsl(${hue} 90% 62% / 0.35)`,
            animationDelay: phase,
          }}
        />
      </span>

      <span
        className="annotation absolute left-1/2 top-full mt-2.5 -translate-x-1/2 whitespace-nowrap text-mist-300"
        style={{ textShadow: '0 1px 8px rgb(7 5 12 / 0.9)' }}
      >
        {label}
      </span>
    </div>
  )
}
