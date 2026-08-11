import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireSpace, supabaseForRequest } from '@/lib/session'
import { toMessageView } from '@/server/queries/messages'
import { deleteMessage } from '@/server/actions/messages'
import { isAuthor } from '@/lib/permissions'
import { MessageCard } from '@/components/messages/MessageCard'
import { DangerAction } from '@/components/ui/DangerAction'
import { ChevronLeftIcon } from '@/components/marks/Icons'

export const metadata: Metadata = { title: 'a message' }

export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const space = await requireSpace()

  const supabase = await supabaseForRequest()
  // RLS decides whether this row is visible at all, so a bad id is simply a
  // 404 rather than a way to probe what exists.
  const { data: message } = await supabase.from('messages').select('*').eq('id', id).maybeSingle()
  if (!message) notFound()

  const view = toMessageView(message, space.members)

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <Link
        href="/messages"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-mist-400 transition-colors hover:text-mist-200"
      >
        <ChevronLeftIcon className="size-4" />
        all messages
      </Link>

      <MessageCard
        message={view}
        timeZone={space.viewer.timezone}
        tilt={-0.3}
        className="animate-[rise_0.6s_var(--ease-out-soft)_both]"
      />

      {isAuthor(space.viewer, view.authorId) ? (
        <DangerAction
          action={deleteMessage}
          id={view.id}
          fields={{ redirect_to: '/messages' }}
          label="delete this message"
          className="self-end"
        />
      ) : null}
    </div>
  )
}
