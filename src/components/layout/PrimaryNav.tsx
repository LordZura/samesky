'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { navItems, type NavKey } from '@/config/site'
import { cn } from '@/lib/cn'
import {
  FutureIcon,
  HomeIcon,
  MapIcon,
  MemoriesIcon,
  MessagesIcon,
  TodayIcon,
} from '@/components/marks/Icons'

const icons: Record<NavKey, (props: { className?: string }) => React.ReactNode> = {
  home: HomeIcon,
  messages: MessagesIcon,
  memories: MemoriesIcon,
  map: MapIcon,
  today: TodayIcon,
  future: FutureIcon,
}

function useActiveIndex(): number {
  const pathname = usePathname()
  const index = navItems.findIndex((item) =>
    item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`),
  )
  return index
}

/* --- desktop -------------------------------------------------------------- */

/**
 * Inline links with a small hand-drawn arc under the current one. The arc
 * draws itself in when it mounts, which is exactly when a link becomes active.
 */
export function DesktopNav({ className }: { className?: string }) {
  const activeIndex = useActiveIndex()

  return (
    <nav aria-label="main" className={cn('items-center gap-1', className)}>
      {navItems.map((item, i) => {
        const active = i === activeIndex
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative rounded-lg px-3 py-2 text-[0.9375rem] lowercase transition-colors duration-200',
              active ? 'text-mist-100' : 'text-mist-400 hover:text-mist-200',
            )}
          >
            {item.label}
            {active ? <ActiveArc /> : null}
          </Link>
        )
      })}
    </nav>
  )
}

function ActiveArc() {
  return (
    <svg
      viewBox="0 0 40 6"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-2.5 -bottom-0.5 h-1.5 overflow-visible"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M1 5C8 1 32 1 39 5"
        stroke="hsl(var(--hue-b) 90% 74%)"
        strokeWidth="1.6"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray={100}
        className="animate-[draw_0.5s_var(--ease-out-soft)_both] [--draw-length:100]"
        style={{ filter: 'drop-shadow(0 0 4px hsl(var(--hue-b) 90% 70% / 0.6))' }}
      />
    </svg>
  )
}

/* --- mobile --------------------------------------------------------------- */

/**
 * Touch-first tab bar. Six equal columns means the moving light can be placed
 * with plain arithmetic instead of measuring the DOM, so it never jumps on
 * first paint and survives a resize without a listener.
 */
export function MobileNav() {
  const activeIndex = useActiveIndex()
  const count = navItems.length

  return (
    <nav
      aria-label="main"
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 md:hidden',
        'border-t border-night-400/60 bg-night-950/85 backdrop-blur-xl',
        'pb-[env(safe-area-inset-bottom)]',
      )}
    >
      {/* the thread, running along the top edge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-px h-px"
        style={{
          background:
            'linear-gradient(90deg, transparent, hsl(var(--hue-a) 70% 60% / 0.35) 20%, hsl(var(--hue-b) 80% 70% / 0.5) 80%, transparent)',
        }}
      />
      {/* the light that slides to whichever tab you are on */}
      {activeIndex >= 0 ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-[3px] size-1.5 -translate-x-1/2 rounded-full transition-[left] duration-500 ease-[var(--ease-spring)]"
          style={{
            left: `calc(${(100 / count) * (activeIndex + 0.5)}%)`,
            background: 'hsl(var(--hue-b) 90% 76%)',
            boxShadow: '0 0 10px 2px hsl(var(--hue-b) 90% 70% / 0.55)',
          }}
        />
      ) : null}

      <ul className="grid grid-cols-6">
        {navItems.map((item, i) => {
          const Icon = icons[item.key]
          const active = i === activeIndex
          return (
            <li key={item.key} className="contents">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 px-0.5 pb-1.5 pt-2',
                  'transition-colors duration-200',
                  active ? 'text-mist-100' : 'text-mist-400',
                )}
              >
                <span
                  className={cn(
                    'grid size-7 place-items-center rounded-full transition-all duration-300',
                    active && 'bg-iris-500/15',
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className="text-[0.625rem] leading-none lowercase tracking-wide">
                  {item.short}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
