import { cn } from '@/lib/cn'
import type { Profile } from '@/types/database'

const sizes = {
  sm: 'size-7 text-[0.6875rem]',
  md: 'size-9 text-sm',
  lg: 'size-12 text-base',
} as const

/**
 * A person, as a small light.
 *
 * There is no photo upload for avatars on purpose - two initials tinted with
 * each person's own hue does more for the identity than two cropped selfies,
 * and it keeps the layout stable everywhere a name appears.
 */
export function Avatar({
  profile,
  size = 'md',
  className,
}: {
  profile: Pick<Profile, 'display_name' | 'nickname' | 'hue'> | null
  size?: keyof typeof sizes
  className?: string
}) {
  const name = profile?.nickname || profile?.display_name || '?'
  const initial = [...name][0]?.toUpperCase() ?? '?'
  const hue = profile?.hue ?? 270

  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-display font-medium',
        'ring-1 ring-inset',
        sizes[size],
        className,
      )}
      style={{
        background: `radial-gradient(circle at 35% 25%, hsl(${hue} 80% 62% / 0.5), hsl(${hue} 70% 40% / 0.28))`,
        color: `hsl(${hue} 90% 88%)`,
        boxShadow: `0 0 14px -4px hsl(${hue} 85% 60% / 0.65)`,
        // ring colour has to be inline too, since the hue is data
        ['--tw-ring-color' as string]: `hsl(${hue} 70% 70% / 0.35)`,
      }}
    >
      {initial}
    </span>
  )
}
