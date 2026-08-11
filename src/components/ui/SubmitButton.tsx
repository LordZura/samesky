'use client'

import { useFormStatus } from 'react-dom'
import { Button, type ButtonSize, type ButtonVariant } from '@/components/ui/Button'

/**
 * Submit button wired to the enclosing form's pending state.
 *
 * Must be a separate component: useFormStatus only reports on a form that is
 * an ancestor of the component calling it.
 */
export function SubmitButton({
  children,
  pendingLabel,
  variant = 'primary',
  size = 'md',
  className,
  disabled,
}: {
  children: React.ReactNode
  pendingLabel?: string
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
  disabled?: boolean
}) {
  const { pending } = useFormStatus()
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      className={className}
      disabled={pending || disabled}
      aria-busy={pending || undefined}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </Button>
  )
}
