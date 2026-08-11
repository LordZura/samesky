'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { CloseIcon } from '@/components/marks/Icons'
import { IconButton } from '@/components/ui/Button'

/**
 * Bottom sheet on phones, centred panel on larger screens.
 *
 * Built on the native <dialog> element, which gives us focus trapping, Escape
 * handling, inert background content and top-layer stacking for free — all
 * the things a hand-rolled modal usually gets wrong.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const headingId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    else if (!open && el.open) el.close()
  }, [open])

  // showModal() makes the background inert but does not stop it scrolling
  // behind the sheet on iOS.
  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = previous
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      data-sheet=""
      aria-labelledby={headingId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        // A click that lands on the dialog element itself is a backdrop click:
        // the contents are wrapped in the div below.
        if (event.target === ref.current) onClose()
      }}
      className={cn(
        'max-h-none max-w-none bg-transparent p-0 text-mist-100 backdrop:bg-transparent',
        'fixed inset-x-0 bottom-0 top-auto m-0 w-full',
        'sm:inset-auto sm:left-1/2 sm:top-1/2 sm:m-0 sm:-translate-x-1/2 sm:-translate-y-1/2',
        wide ? 'sm:w-[min(46rem,calc(100vw-3rem))]' : 'sm:w-[min(34rem,calc(100vw-3rem))]',
      )}
    >
      <div
        className={cn(
          'flex max-h-[88svh] flex-col overflow-hidden rounded-t-[1.75rem] border border-night-400/70',
          'bg-night-850/95 shadow-[0_-20px_60px_-20px_rgb(0_0_0/0.7)] backdrop-blur-xl sm:rounded-2xl',
        )}
      >
        {/* Grab handle: signals "drag me down" affordance on touch. */}
        <div className="flex justify-center pt-3 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-night-300/70" />
        </div>

        <header className="flex items-start gap-3 px-5 pb-3 pt-4 sm:px-6 sm:pt-6">
          <div className="min-w-0 flex-1">
            <h2 id={headingId} className="font-display text-xl lowercase text-mist-100">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-sm text-mist-400">
                {description}
              </p>
            ) : null}
          </div>
          <IconButton aria-label="close" onClick={onClose} className="-mr-2 -mt-1">
            <CloseIcon />
          </IconButton>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">
          {children}
        </div>

        {footer ? (
          <footer className="border-t border-night-400/60 bg-night-900/60 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">
            {footer}
          </footer>
        ) : (
          <div className="pb-[env(safe-area-inset-bottom)]" />
        )}
      </div>
    </dialog>
  )
}
