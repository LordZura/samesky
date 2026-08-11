import type { Metadata, Viewport } from 'next'
import { Fraunces, Instrument_Sans, Shantell_Sans } from 'next/font/google'
import { cn } from '@/lib/cn'
import { site } from '@/config/site'
import { siteUrl } from '@/lib/env'
import './globals.css'

/**
 * Three faces, three jobs:
 *   Fraunces        headings. The SOFT and WONK axes are what make it feel
 *                   drawn rather than set.
 *   Instrument Sans body and interface. Quiet, a little idiosyncratic.
 *   Shantell Sans   annotations only - dates, captions, the small asides.
 *                   Not preloaded, because it never carries first paint.
 */
const fraunces = Fraunces({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-fraunces',
  axes: ['SOFT', 'WONK', 'opsz'],
})

const instrument = Instrument_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-instrument',
})

const shantell = Shantell_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-shantell',
  weight: ['400'],
  preload: false,
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: site.documentTitle, template: `%s / ${site.documentTitle}` },
  description: site.tagline,
  applicationName: site.name,
  // Private site: keep it out of every index, always.
  robots: { index: false, follow: false, nocache: true, noarchive: true, nosnippet: true },
  appleWebApp: { capable: true, title: site.name, statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false, date: false, address: false, email: false },
}

export const viewport: Viewport = {
  themeColor: '#07050c',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
  // Let the layout paint under the notch; safe-area insets handle the rest.
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn(fraunces.variable, instrument.variable, shantell.variable)}>
      <body className="min-h-svh">{children}</body>
    </html>
  )
}
