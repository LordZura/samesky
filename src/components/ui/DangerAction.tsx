'use client'

import { useActionState, useEffect, useState } from 'react'
import { idle, type ActionResult } from '@/lib/action-result'
import { Button } from '@/components/ui/Button'
import { SubmitButton } from '@/components/ui/SubmitButton'
import { TrashIcon } from '@/components/marks/Icons'
import { cn } from '@/lib/cn'

/**
 * Two-tap delete.
 *
 * No modal and no window.confirm - the button simply asks once and disarms
 * itself after a few seconds. Nothing here is destructive enough to deserve a
 * dialog, and nothing here should be one accidental tap away either.
 */
export function DangerAction({
  action,
  id,
  idName = 'id',
  label = 'delete',
  confirmLabel = 'really delete?',
  tone = 'night',
  iconOnly,
  fields,
  className,
}: {
  action: (state: ActionResult, formData: FormData) => Promise<ActionResult>
  id: string
  idName?: string
  label?: string
  confirmLabel?: string
  tone?: 'night' | 'paper'
  iconOnly?: boolean
  /** Extra hidden inputs, e.g. where to go once the row is gone. */
  fields?: Record<string, string>
  className?: string
}) {
  const [state, formAction] = useActionState<ActionResult, FormData>(action, idle)
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  if (!armed) {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={() => setArmed(true)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs transition-colors duration-200',
            tone === 'paper'
              ? 'text-ink-faint hover:bg-ink/8 hover:text-ink-soft'
              : 'text-mist-500 hover:bg-night-700/60 hover:text-mist-300',
          )}
        >
          <TrashIcon className="size-3.5" />
          {iconOnly ? <span className="sr-only">{label}</span> : label}
        </button>
        {state.ok === false ? (
          <p role="alert" className="mt-1 text-xs text-danger-300">
            {state.error}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <form action={formAction} className={cn('flex items-center gap-2', className)}>
      <input type="hidden" name={idName} value={id} />
      {fields
        ? Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))
        : null}
      <SubmitButton variant="danger" size="sm" pendingLabel="removing...">
        {confirmLabel}
      </SubmitButton>
      <Button variant="quiet" size="sm" onClick={() => setArmed(false)}>
        keep it
      </Button>
    </form>
  )
}
