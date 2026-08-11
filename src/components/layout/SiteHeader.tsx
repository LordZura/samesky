import Link from 'next/link'
import { ThreadMark } from '@/components/marks/ThreadMark'
import { DesktopNav } from '@/components/layout/PrimaryNav'
import { AccountMenu } from '@/components/layout/AccountMenu'
import type { WallSchedule } from '@/lib/schedule'
import type { Profile } from '@/types/database'

export function SiteHeader({
  viewer,
  schedule,
}: {
  viewer: Profile
  schedule: WallSchedule | null
}) {
  return (
    <header className="sticky top-0 z-30 bg-night-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center px-4 md:h-16 md:px-6">
        <div className="flex flex-1 items-center">
          <Link
            href="/"
            className="rounded-lg py-1 pr-2 transition-opacity duration-200 hover:opacity-85"
          >
            <ThreadMark />
            <span className="sr-only">go home</span>
          </Link>
        </div>

        <DesktopNav className="hidden md:flex" />

        <div className="flex flex-1 items-center justify-end">
          <AccountMenu viewer={viewer} schedule={schedule} />
        </div>
      </div>

      {/* the thread, running under the whole header */}
      <span
        aria-hidden="true"
        className="pointer-events-none block h-px w-full"
        style={{
          background:
            'linear-gradient(90deg, transparent, hsl(var(--hue-a) 70% 60% / 0.3) 18%, hsl(var(--hue-b) 80% 70% / 0.45) 82%, transparent)',
        }}
      />
    </header>
  )
}
