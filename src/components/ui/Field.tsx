import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

const control =
  'w-full rounded-xl border border-night-400/70 bg-night-900/70 px-3.5 py-2.5 ' +
  'text-mist-100 placeholder:text-mist-500 transition-colors duration-200 ' +
  'hover:border-night-300/70 focus:border-iris-500/70 focus:outline-none ' +
  'focus-visible:outline-none focus:ring-2 focus:ring-iris-500/25 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed'

type FieldProps = {
  label: string
  htmlFor?: string
  hint?: ReactNode
  error?: string | null
  /** Visually hides the label but keeps it for screen readers. */
  hideLabel?: boolean
  children: ReactNode
  className?: string
}

export function Field({ label, htmlFor, hint, error, hideLabel, children, className }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label
        htmlFor={htmlFor}
        className={cn(
          'text-sm font-medium text-mist-300',
          hideLabel && 'sr-only',
        )}
      >
        {label}
      </label>
      {children}
      {hint && !error ? <p className="text-xs text-mist-500">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-xs text-danger-300">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, className)} {...props} />
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, 'min-h-28 resize-y leading-relaxed', className)} {...props} />
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(control, 'appearance-none bg-[right_0.9rem_center] bg-no-repeat pr-10', className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='9' fill='none' stroke='%238b819d' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M1 1.5 7 7.5l6-6'/%3E%3C/svg%3E\")",
      }}
      {...props}
    />
  )
}

/** Live character counter that turns warm as it approaches the limit. */
export function CharCount({ value, max }: { value: string; max: number }) {
  const used = value.length
  const near = used > max * 0.9
  return (
    <span
      className={cn('tabular text-xs', near ? 'text-ember-400' : 'text-mist-500')}
      aria-live="polite"
    >
      {used}/{max}
    </span>
  )
}
