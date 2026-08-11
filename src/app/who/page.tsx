import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getMembers, getViewerId } from '@/lib/session'
import { isSupabaseConfigured } from '@/lib/env'
import { WhoPicker } from '@/components/who/WhoPicker'
import { Starfield } from '@/components/scene/Starfield'
import { ThreadMark } from '@/components/marks/ThreadMark'
import { EmptyState } from '@/components/ui/EmptyState'
import { site } from '@/config/site'

export const metadata: Metadata = { title: 'who is this' }
export const dynamic = 'force-dynamic'

export default async function WhoPage() {
  const [viewerId, members] = await Promise.all([getViewerId(), getMembers()])

  // Already picked, and the pick still resolves to someone real.
  if (viewerId && members.some((member) => member.id === viewerId)) redirect('/')

  return (
    <main className="ambient relative grid min-h-svh place-items-center overflow-hidden px-5 py-12">
      <Starfield
        count={60}
        seed={2}
        width={120}
        height={120}
        className="absolute inset-0 size-full text-iris-200"
      />

      <div className="relative w-full max-w-2xl animate-[rise_0.7s_var(--ease-out-soft)_both]">
        <div className="mb-10 flex flex-col items-center gap-3 text-center">
          <ThreadMark showWord={false} className="scale-125" />
          <h1 className="mt-3 font-display text-4xl lowercase text-mist-100 sm:text-5xl">
            who&apos;s this?
          </h1>
          <p className="annotation text-mist-400">so the place knows which one of you it is</p>
        </div>

        {!isSupabaseConfigured ? (
          <SetupNotice />
        ) : members.length === 0 ? (
          <EmptyState title="nobody in here yet">
            run <code className="text-iris-200">supabase/migrations/0004_open_access.sql</code> in
            the supabase sql editor - it creates the two of you.
          </EmptyState>
        ) : (
          <WhoPicker members={members} />
        )}

        <p className="mt-12 text-center text-xs text-mist-500">
          {site.tagline}
        </p>
      </div>
    </main>
  )
}

/** Shown on a fresh clone so the first run explains itself. */
function SetupNotice() {
  return (
    <div className="veil mx-auto flex max-w-sm flex-col gap-3 rounded-2xl p-6 text-sm text-mist-300">
      <p className="font-display text-lg lowercase text-mist-100">almost there</p>
      <p className="text-mist-400">
        supabase is not configured yet. copy{' '}
        <code className="rounded bg-night-900 px-1.5 py-0.5 text-xs text-iris-200">.env.example</code>{' '}
        to{' '}
        <code className="rounded bg-night-900 px-1.5 py-0.5 text-xs text-iris-200">.env.local</code>{' '}
        and fill in the two supabase values, then restart the dev server.
      </p>
      <p className="text-mist-500">the readme has the full walkthrough.</p>
    </div>
  )
}
