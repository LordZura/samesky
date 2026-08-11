import type { CSSProperties } from 'react'
import { requireSpace } from '@/lib/session'
import { getSchedules } from '@/server/queries/space'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { MobileNav } from '@/components/layout/PrimaryNav'
import { SwitchProfileForm } from '@/components/layout/AccountMenu'

/**
 * Every page below this layout depends on which of you is looking and on data
 * that changes constantly, so none of it may be prerendered or shared between
 * requests. Being explicit about it removes any dependence on what the build
 * machine happened to have in its environment.
 */
export const dynamic = 'force-dynamic'

/**
 * The authenticated shell.
 *
 * Also the place where the two people's colours enter the CSS: `profiles.hue`
 * becomes --hue-a (owner) and --hue-b (partner) for everything underneath, so
 * the palette is data rather than a constant in a stylesheet.
 */
export default async function SpaceLayout({ children }: { children: React.ReactNode }) {
  const space = await requireSpace()
  // Cached per request, so the homepage's own call to it is free.
  const schedules = await getSchedules()

  const owner = space.members.find((m) => m.role === 'owner')
  const partner = space.members.find((m) => m.role === 'partner')

  const hues = {
    '--hue-a': String(owner?.hue ?? 32),
    '--hue-b': String(partner?.hue ?? 270),
  } as CSSProperties

  return (
    <div className="ambient flex min-h-svh flex-col" style={hues}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-iris-500 focus:px-4 focus:py-2 focus:text-sm focus:text-iris-50"
      >
        skip to content
      </a>

      <SiteHeader viewer={space.viewer} schedule={schedules.get(space.viewer.id) ?? null} />

      <main
        id="main"
        className="mx-auto w-full max-w-6xl flex-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-6 md:px-6 md:pb-16 md:pt-10"
      >
        {children}
      </main>

      <MobileNav />

      {/* Target for the "switch" button inside the account sheet. */}
      <SwitchProfileForm />
    </div>
  )
}
