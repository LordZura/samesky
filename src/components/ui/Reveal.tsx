import type { ElementType, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * Staggered entrance.
 *
 * Deliberately CSS-only and server-rendered: no IntersectionObserver, no
 * client component, nothing that could leave content invisible if JavaScript
 * is slow. Under `prefers-reduced-motion` the keyframe collapses to its final
 * state, which is "visible".
 */
export function Reveal({
  as: Tag = 'div',
  delay = 0,
  className,
  children,
}: {
  as?: ElementType
  /** milliseconds */
  delay?: number
  className?: string
  children: ReactNode
}) {
  return (
    <Tag
      className={cn('animate-[rise_0.6s_var(--ease-out-soft)_both]', className)}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  )
}
