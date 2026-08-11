import type { NextConfig } from 'next'

/**
 * Storage images are served from Supabase behind *signed* URLs (see
 * `src/lib/storage.ts`). next/image needs the Supabase host allow-listed in
 * order to optimise them. We derive it from the public env var when it is
 * available and keep a generic pattern as a fallback so `next build` never
 * breaks just because the env file has not been filled in yet.
 */
function supabaseHostname(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!url) return null
  try {
    return new URL(url).hostname
  } catch {
    return null
  }
}

const host = supabaseHostname()

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    // 1 hour: matches the signed-URL window in src/lib/storage.ts
    minimumCacheTTL: 3600,
    remotePatterns: [
      ...(host
        ? ([{ protocol: 'https', hostname: host, pathname: '/storage/v1/object/**' }] as const)
        : []),
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/**' },
      { protocol: 'https', hostname: '*.supabase.in', pathname: '/storage/v1/object/**' },
    ],
  },
  async headers() {
    return [
      {
        // Nothing in here is public. Keep it out of search engines and
        // out of shared caches, whatever the deployment target does.
        source: '/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, noimageindex' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            // geolocation + microphone are used by the app itself, so they stay
            // enabled for same-origin and are denied to every embedded frame.
            value: 'geolocation=(self), microphone=(self), camera=(), payment=(), usb=()',
          },
        ],
      },
      {
        source: '/geo/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },
}

export default nextConfig
