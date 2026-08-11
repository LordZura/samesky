import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[50svh] max-w-md items-center">
      <EmptyState
        title="nothing here"
        action={
          <Link href="/" className={buttonClass('ghost', 'sm')}>
            go home
          </Link>
        }
      >
        this page does not exist, or whatever used to be at it has been deleted.
      </EmptyState>
    </div>
  )
}
