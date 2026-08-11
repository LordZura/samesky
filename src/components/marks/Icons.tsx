import type { SVGProps } from 'react'

/**
 * The icon set.
 *
 * Every glyph is built from the same three ingredients the rest of the site
 * uses — a dot, an arc, a thread — drawn on a 24px grid with a 1.6 stroke and
 * round caps. They are meant to read as one family rather than as icons
 * borrowed from a library.
 *
 * All are decorative: the navigation always ships a visible text label too.
 */

type IconProps = SVGProps<SVGSVGElement>

function Base({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

/** home — the two lights and the thread, in miniature */
export function HomeIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 15c3-6.5 13-6.5 16 0" />
      <circle cx="4" cy="15" r="2" fill="currentColor" stroke="none" />
      <circle cx="20" cy="15" r="2" fill="currentColor" stroke="none" />
    </Base>
  )
}

/** messages — a folded note */
export function MessagesIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5 4.5h14v11l-4 4H5z" />
      <path d="M19 15.5h-4v4" />
      <path d="M8.5 9h7M8.5 12.5h4" />
    </Base>
  )
}

/** memories — beads on a thread */
export function MemoriesIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 3v18" />
      <circle cx="12" cy="6.5" r="2.1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="13" r="1.5" />
      <circle cx="12" cy="18.5" r="1.5" />
    </Base>
  )
}

/** map — a globe with one meridian */
export function MapIcon(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5c2.6 2.4 2.6 14.6 0 17M3.7 9.5h16.6M3.7 14.5h16.6" />
    </Base>
  )
}

/** today — the live node */
export function TodayIcon(props: IconProps) {
  return (
    <Base {...props}>
      <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
      <path d="M12 4.5a7.5 7.5 0 0 1 7.5 7.5" />
      <path d="M12 19.5A7.5 7.5 0 0 1 4.5 12" />
    </Base>
  )
}

/** future — the thread not drawn yet */
export function FutureIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M3.5 17c3.5-7.5 11-11 17-11" strokeDasharray="2.4 3.2" />
      <circle cx="3.5" cy="17" r="1.9" fill="currentColor" stroke="none" />
      <path d="M17 4.2 20.5 6l-1.7 3.5" />
    </Base>
  )
}

/* --- interface glyphs ----------------------------------------------------- */

export function PlusIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 5.5v13M5.5 12h13" />
    </Base>
  )
}

export function CloseIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
    </Base>
  )
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </Base>
  )
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M9.5 5.5 16 12l-6.5 6.5" />
    </Base>
  )
}

export function ShuffleIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M3.5 6.5h3.2c1.6 0 2.6 1 3.6 2.6l3.4 5.8c1 1.6 2 2.6 3.6 2.6h3.2" />
      <path d="M17.5 4.5 20.5 6.5 17.5 8.5M17.5 13.5 20.5 15.5 17.5 17.5" />
      <path d="M3.5 17.5h3.2c1.1 0 1.9-.5 2.6-1.4" />
    </Base>
  )
}

export function MicIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="9" y="3" width="6" height="10.5" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
    </Base>
  )
}

export function PlayIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M8 5.5 18.5 12 8 18.5z" fill="currentColor" />
    </Base>
  )
}

export function PauseIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M9 5v14M15 5v14" strokeWidth={2.2} />
    </Base>
  )
}

export function TrashIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4.5 6.5h15M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7" />
      <path d="M6.5 6.5 7.4 19a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5l.9-12.5" />
    </Base>
  )
}

export function CheckIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5 12.8 9.6 17.4 19 6.8" />
    </Base>
  )
}

export function LocationIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M12 21s6.5-6.1 6.5-11a6.5 6.5 0 1 0-13 0c0 4.9 6.5 11 6.5 11z" />
      <circle cx="12" cy="10" r="2.2" fill="currentColor" stroke="none" />
    </Base>
  )
}

export function ImageIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4.5 17 4.2-4.2a2 2 0 0 1 2.8 0L16 17.5" />
    </Base>
  )
}

export function EditIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4.5 19.5h4l10-10a2.1 2.1 0 0 0-3-3l-10 10z" />
      <path d="M14 7.5l2.5 2.5" />
    </Base>
  )
}

export function CalendarIcon(props: IconProps) {
  return (
    <Base {...props}>
      <rect x="3.5" y="5.5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3.5v4M16 3.5v4" />
    </Base>
  )
}

export function SignOutIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M14 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H14" />
      <path d="M17 8.5 20.5 12 17 15.5M20.5 12h-10" />
    </Base>
  )
}
