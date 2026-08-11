'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'

/**
 * Something broke - most likely the connection, given that this site is used
 * from two ends of a bad mobile network. Offer the retry that actually helps
 * rather than a stack trace.
 */
export default function SpaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto flex min-h-[50svh] max-w-md items-center">
      <EmptyState title="that did not load" action={<Button onClick={reset}>try again</Button>}>
        something went wrong on the way here. it is usually the connection.
      </EmptyState>
    </div>
  )
}
