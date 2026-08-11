'use client'

import { useState, useTransition } from 'react'
import { chooseProfile } from '@/server/actions/session'
import { cn } from '@/lib/cn'
import type { Profile } from '@/types/database'

/**
 * "who's this?"
 *
 * The two of you, as the same two lights that sit on the homepage and at both
 * ends of the thread on the map. Picking one is not a login - it only tells
 * the site which of you is looking, so it knows whose status to let you edit
 * and whose clock to mark as yours.
 */
export function WhoPicker({ members }: { members: Profile[] }) {
  const [pending, startTransition] = useTransition()
  const [choosing, setChoosing] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const pick = (profile: Profile) => {
    setChoosing(profile.id)
    setError(null)
    startTransition(async () => {
      const result = await chooseProfile(profile.id)
      // A success redirects and never returns; only failures land here.
      if (result && !result.ok) {
        setError(result.error)
        setChoosing(null)
      }
    })
  }

  return (
    <div className="flex flex-col items-center gap-8">
      <ul className="flex flex-wrap items-start justify-center gap-6 sm:gap-12">
        {members.map((profile, index) => {
          const name = (profile.nickname || profile.display_name).toLowerCase()
          const initial = [...name][0]?.toUpperCase() ?? '?'
          const isChoosing = choosing === profile.id

          return (
            <li key={profile.id}>
              <button
                type="button"
                onClick={() => pick(profile)}
                disabled={pending}
                className={cn(
                  'group flex flex-col items-center gap-4 rounded-3xl px-5 py-4',
                  'transition-transform duration-300 ease-[var(--ease-out-soft)]',
                  'hover:-translate-y-1 active:scale-[0.98] disabled:pointer-events-none',
                  pending && !isChoosing && 'opacity-35',
                )}
                style={{ animationDelay: `${index * 140}ms` }}
              >
                <span className="relative grid size-28 place-items-center sm:size-36">
                  {/* atmosphere */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full transition-opacity duration-500 group-hover:opacity-100"
                    style={{
                      background: `radial-gradient(circle, hsl(${profile.hue} 90% 68% / 0.3), transparent 66%)`,
                      opacity: 0.7,
                    }}
                  />
                  {/* the ring leaving the light */}
                  <span
                    aria-hidden="true"
                    className="motion-only absolute size-20 rounded-full border sm:size-24"
                    style={{
                      borderColor: `hsl(${profile.hue} 90% 74% / 0.4)`,
                      animation: 'halo 7s ease-out infinite',
                      animationDelay: `${index * -2.5}s`,
                    }}
                  />
                  {/* the light itself */}
                  <span
                    className={cn(
                      'relative grid size-20 place-items-center rounded-full font-display text-3xl sm:size-24 sm:text-4xl',
                      'transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover:scale-105',
                      isChoosing && 'scale-110',
                    )}
                    style={{
                      background: `radial-gradient(circle at 35% 25%, hsl(${profile.hue} 88% 68%), hsl(${profile.hue} 72% 38%))`,
                      color: `hsl(${profile.hue} 95% 95%)`,
                      boxShadow: `0 0 34px -6px hsl(${profile.hue} 90% 62% / 0.85), inset 0 -8px 20px -10px hsl(${profile.hue} 60% 12% / 0.8)`,
                    }}
                  >
                    {initial}
                  </span>
                </span>

                <span className="font-display text-2xl lowercase text-mist-100 transition-colors group-hover:text-white sm:text-3xl">
                  {isChoosing ? 'one moment...' : name}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {error ? (
        <p role="alert" className="text-sm text-danger-300">
          {error}
        </p>
      ) : null}
    </div>
  )
}
