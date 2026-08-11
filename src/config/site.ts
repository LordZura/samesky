/**
 * Everything about this site that is a decision rather than data.
 *
 * Anything that changes regularly — names, timezones, the start date, the
 * next meeting, locations — lives in the database and is edited from the site
 * itself. This file holds only structure and limits.
 */

export const site = {
  name: 'same sky',
  tagline: 'a small place for eliece',
  /** Shown in <title>. Kept vague on purpose; it is a private site. */
  documentTitle: 'same sky',
} as const

export type NavKey = 'home' | 'messages' | 'memories' | 'map' | 'today' | 'future'

export type NavItem = {
  key: NavKey
  href: string
  /** Full label: desktop nav, page headings, screen readers. */
  label: string
  /** Short label for the mobile tab bar, where six items share the width. */
  short: string
}

export const navItems: readonly NavItem[] = [
  { key: 'home', href: '/', label: 'home', short: 'home' },
  { key: 'messages', href: '/messages', label: 'messages', short: 'notes' },
  { key: 'memories', href: '/memories', label: 'memories', short: 'past' },
  { key: 'map', href: '/map', label: 'our map', short: 'map' },
  { key: 'today', href: '/today', label: 'today', short: 'today' },
  { key: 'future', href: '/future', label: 'future', short: 'soon' },
] as const

/** Hard limits, mirrored by CHECK constraints in the database. */
export const limits = {
  message: { title: 120, body: 8000 },
  memory: { title: 140, body: 12000, images: 8 },
  note: { body: 600 },
  question: { prompt: 240, answer: 2000 },
  status: { body: 140, song: 140 },
  future: { title: 140, description: 1000 },
  meeting: { title: 120, place: 120 },
  location: { label: 120 },
  image: {
    maxBytes: 8 * 1024 * 1024,
    accept: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'],
  },
  audio: {
    maxBytes: 8 * 1024 * 1024,
    maxMs: 120_000,
    warnMs: 105_000,
  },
} as const

/** How many recently-shown messages "give me one" remembers per session. */
export const RANDOM_MESSAGE_MEMORY = 25

/** Page sizes. */
export const pageSize = {
  messages: 12,
  notes: 20,
  voiceNotes: 12,
} as const
