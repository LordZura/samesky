import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'ghost' | 'quiet' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-full font-medium ' +
  'transition-[transform,background-color,border-color,color,box-shadow] duration-200 ' +
  'ease-[var(--ease-out-soft)] select-none whitespace-nowrap ' +
  'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45'

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-iris-500 text-iris-50 shadow-[0_10px_30px_-14px_var(--color-iris-400)] ' +
    'hover:bg-iris-400 hover:shadow-[0_14px_36px_-14px_var(--color-iris-300)]',
  ghost:
    'border border-night-400/70 bg-night-800/60 text-mist-200 backdrop-blur-sm ' +
    'hover:border-iris-500/60 hover:bg-night-700/70 hover:text-mist-100',
  quiet: 'text-mist-400 hover:text-mist-100 hover:bg-night-700/50',
  danger:
    'border border-danger-500/40 bg-danger-500/10 text-danger-300 ' +
    'hover:border-danger-400/70 hover:bg-danger-500/20 hover:text-danger-300',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm',
  md: 'h-11 px-5 text-[0.9375rem]',
  lg: 'h-13 px-7 text-base',
}

/** Shared with <Link>, which cannot be a <button>. */
export function buttonClass(
  variant: ButtonVariant = 'ghost',
  size: ButtonSize = 'md',
  extra?: string,
): string {
  return cn(base, variants[variant], sizes[size], extra)
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  children?: ReactNode
}

export function Button({ variant = 'ghost', size = 'md', className, type, ...props }: Props) {
  return <button type={type ?? 'button'} className={buttonClass(variant, size, className)} {...props} />
}

/** Square icon-only button. Always pass an aria-label. */
export function IconButton({
  variant = 'quiet',
  className,
  type,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type={type ?? 'button'}
      className={cn(
        base,
        variants[variant],
        'size-11 shrink-0 rounded-full p-0 [&_svg]:size-5',
        className,
      )}
      {...props}
    />
  )
}
