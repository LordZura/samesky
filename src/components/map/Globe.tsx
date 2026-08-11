'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { FeatureCollection, GeoJsonProperties, Geometry } from 'geojson'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { midpoint } from '@/lib/geo'
import { usePrefersReducedMotion } from '@/hooks/useNow'
import { cn } from '@/lib/cn'

export type GlobePoint = {
  id: string
  name: string
  label: string | null
  latitude: number
  longitude: number
  hue: number
}

type Rotation = [number, number]

const MAX_SIZE = 520
const MIN_SIZE = 220

/**
 * The map.
 *
 * Drawn rather than embedded: an orthographic projection of a simplified
 * world outline, rendered as SVG in the site's own palette. No tile server, no
 * API key, no per-view cost, and nothing that looks like someone else's
 * product dropped into the page.
 *
 * The two points and the great circle between them are the same two lights
 * and thread as the homepage - the map is that drawing, placed on the earth.
 */
export function Globe({
  points,
  className,
}: {
  points: GlobePoint[]
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(0)
  const [land, setLand] = useState<FeatureCollection<Geometry, GeoJsonProperties> | null>(null)
  const reducedMotion = usePrefersReducedMotion()

  const target = useMemo<Rotation>(() => {
    if (points.length >= 2) {
      const mid = midpoint(points[0]!, points[1]!)
      return [-mid.longitude, -mid.latitude]
    }
    const only = points[0]
    return only ? [-only.longitude, -only.latitude] : [-10, -25]
  }, [points])

  // Start a quarter turn away so the globe visibly settles onto us.
  const [rotation, setRotation] = useState<Rotation>(() => [target[0] - 55, target[1] - 12])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const measure = (width: number) =>
      setSize(Math.round(Math.max(MIN_SIZE, Math.min(width, MAX_SIZE))))

    measure(element.clientWidth)
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width
      if (width) measure(width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/geo/land-110m.json')
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.json() as Promise<Topology<{ land: GeometryCollection }>>
      })
      .then((topology) => {
        if (cancelled) return
        setLand(
          feature(topology, topology.objects.land) as FeatureCollection<Geometry, GeoJsonProperties>,
        )
      })
      .catch(() => {
        // The globe still works without the coastlines: ocean, grid, our two
        // points and the arc between them are all still there.
      })
    return () => {
      cancelled = true
    }
  }, [])

  /** Settle onto the midpoint once, on arrival. */
  const settled = useRef(false)
  useEffect(() => {
    if (settled.current) return
    settled.current = true

    if (reducedMotion) {
      setRotation(target)
      return
    }

    const from: Rotation = [target[0] - 55, target[1] - 12]
    const start = performance.now()
    const duration = 1500
    let frame = 0

    const step = (time: number) => {
      const t = Math.min(1, (time - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setRotation([
        from[0] + (target[0] - from[0]) * eased,
        from[1] + (target[1] - from[1]) * eased,
      ])
      if (t < 1) frame = requestAnimationFrame(step)
    }

    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, reducedMotion])

  /* --- dragging ---------------------------------------------------------- */

  const drag = useRef<{ x: number; y: number; rotation: Rotation } | null>(null)
  const [dragging, setDragging] = useState(false)

  const projection = useMemo(() => {
    if (size === 0) return null
    return geoOrthographic()
      .translate([size / 2, size / 2])
      .scale(size / 2 - 4)
      .clipAngle(90)
      .rotate([rotation[0], rotation[1], 0])
  }, [size, rotation])

  const path = useMemo(() => (projection ? geoPath(projection) : null), [projection])
  const graticule = useMemo(() => geoGraticule10(), [])

  if (size === 0 || !projection || !path) {
    return <div ref={containerRef} className={cn('aspect-square w-full', className)} />
  }

  const degreesPerPixel = 140 / size
  const centre: [number, number] = [-rotation[0], -rotation[1]]

  const arc =
    points.length >= 2
      ? path({
          type: 'LineString',
          coordinates: [
            [points[0]!.longitude, points[0]!.latitude],
            [points[1]!.longitude, points[1]!.latitude],
          ],
        })
      : null

  return (
    <div ref={containerRef} className={cn('flex w-full justify-center', className)}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        /*
         * touch-action: pan-y is what lets this share the screen with a
         * scrolling page. The browser picks an owner for each gesture once, at
         * the start: a mostly-vertical flick is a page scroll, anything else
         * belongs to the globe for the rest of that drag - including the
         * vertical part of it. So a finger tilts as freely as a mouse does,
         * as long as the drag did not begin as a straight scroll.
         */
        className={cn(
          'max-w-full touch-pan-y select-none',
          dragging ? 'cursor-grabbing' : 'cursor-grab',
        )}
        role="img"
        aria-label={
          points.length >= 2
            ? `a globe showing ${points[0]!.name} and ${points[1]!.name}, with an arc drawn between them`
            : 'a globe'
        }
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, rotation }
          setDragging(true)
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const state = drag.current
          if (!state) return
          const dx = (event.clientX - state.x) * degreesPerPixel
          const dy = (event.clientY - state.y) * degreesPerPixel
          setRotation([
            state.rotation[0] + dx,
            Math.max(-85, Math.min(85, state.rotation[1] - dy)),
          ])
        }}
        onPointerUp={(event) => {
          drag.current = null
          setDragging(false)
          event.currentTarget.releasePointerCapture(event.pointerId)
        }}
        onPointerCancel={() => {
          drag.current = null
          setDragging(false)
        }}
      >
        <defs>
          <radialGradient id="globe-ocean" cx="35%" cy="28%" r="78%">
            <stop offset="0%" stopColor="var(--color-night-600)" />
            <stop offset="60%" stopColor="var(--color-night-850)" />
            <stop offset="100%" stopColor="var(--color-night-950)" />
          </radialGradient>

          <radialGradient id="globe-limb" cx="50%" cy="50%" r="50%">
            <stop offset="82%" stopColor="hsl(var(--hue-b) 80% 60%)" stopOpacity="0" />
            <stop offset="100%" stopColor="hsl(var(--hue-b) 85% 68%)" stopOpacity="0.35" />
          </radialGradient>

          {points.length >= 2 ? (
            <linearGradient id="globe-arc" gradientUnits="userSpaceOnUse" {...arcGradientCoords(projection, points)}>
              <stop offset="0" stopColor={`hsl(${points[0]!.hue} 88% 70%)`} />
              <stop offset="1" stopColor={`hsl(${points[1]!.hue} 88% 74%)`} />
            </linearGradient>
          ) : null}
        </defs>

        {/* the sea */}
        <path d={path({ type: 'Sphere' }) ?? undefined} fill="url(#globe-ocean)" />

        {/* the grid */}
        <path
          d={path(graticule) ?? undefined}
          fill="none"
          stroke="var(--color-night-400)"
          strokeWidth={0.5}
          strokeOpacity={0.45}
        />

        {/* the land */}
        {land ? (
          <path
            d={path(land) ?? undefined}
            fill="var(--color-night-500)"
            stroke="hsl(var(--hue-b) 40% 60% / 0.35)"
            strokeWidth={0.5}
          />
        ) : null}

        {/* atmosphere at the limb */}
        <path d={path({ type: 'Sphere' }) ?? undefined} fill="url(#globe-limb)" />
        <path
          d={path({ type: 'Sphere' }) ?? undefined}
          fill="none"
          stroke="hsl(var(--hue-b) 70% 70% / 0.25)"
          strokeWidth={1}
        />

        {/* the thread, as a great circle */}
        {arc ? (
          <>
            <path
              d={arc}
              fill="none"
              stroke="url(#globe-arc)"
              strokeWidth={4}
              strokeOpacity={0.18}
              strokeLinecap="round"
              style={{ filter: 'blur(2px)' }}
            />
            <path
              d={arc}
              fill="none"
              stroke="url(#globe-arc)"
              strokeWidth={1.4}
              strokeOpacity={0.75}
              strokeLinecap="round"
            />
            <path
              d={arc}
              fill="none"
              stroke="hsl(var(--hue-b) 95% 90%)"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeDasharray="1.5 9"
              className="globe-flow"
            />
          </>
        ) : null}

        {/* the two of us */}
        {points.map((point) => {
          const visible = geoDistance([point.longitude, point.latitude], centre) < Math.PI / 2
          if (!visible) return null
          const projected = projection([point.longitude, point.latitude])
          if (!projected) return null
          const [x, y] = projected

          return (
            <g key={point.id}>
              <circle
                cx={x}
                cy={y}
                r={9}
                fill={`hsl(${point.hue} 90% 70%)`}
                opacity={0.18}
                className="motion-only animate-[breathe_6s_ease-in-out_infinite]"
                style={{ transformOrigin: `${x}px ${y}px` }}
              />
              <circle
                cx={x}
                cy={y}
                r={4}
                fill={`hsl(${point.hue} 95% 80%)`}
                stroke="var(--color-night-950)"
                strokeWidth={1.5}
              />
              <text
                x={x}
                y={y - 12}
                textAnchor="middle"
                fontSize={11}
                className="font-hand"
                fill="var(--color-mist-200)"
                style={{ paintOrder: 'stroke', stroke: 'var(--color-night-950)', strokeWidth: 3 }}
              >
                {point.name}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** Anchors the arc gradient to where the two points currently are. */
function arcGradientCoords(
  projection: ReturnType<typeof geoOrthographic>,
  points: GlobePoint[],
): { x1: number; y1: number; x2: number; y2: number } {
  const a = projection([points[0]!.longitude, points[0]!.latitude])
  const b = projection([points[1]!.longitude, points[1]!.latitude])
  return {
    x1: a?.[0] ?? 0,
    y1: a?.[1] ?? 0,
    x2: b?.[0] ?? 0,
    y2: b?.[1] ?? 0,
  }
}
