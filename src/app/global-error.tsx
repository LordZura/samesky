'use client'

import { useEffect } from 'react'

/**
 * The last line of defence: an error thrown by the root layout itself, where
 * nothing else - not even the fonts or the stylesheet - can be relied on.
 * Everything here is inline for that reason.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100svh',
          display: 'grid',
          placeItems: 'center',
          background: '#07050c',
          color: '#ede9f2',
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
          padding: '2rem',
          textAlign: 'center',
        }}
      >
        <div style={{ maxWidth: '26rem' }}>
          <svg viewBox="0 0 40 18" width="52" height="24" fill="none" aria-hidden="true">
            <path d="M5 14C11 4 29 4 35 14" stroke="#6039b8" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="5" cy="14" r="3" fill="#f0a868" />
            <circle cx="35" cy="14" r="3" fill="#bfa8ff" />
          </svg>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 500, margin: '1.25rem 0 0.5rem' }}>
            something broke
          </h1>
          <p style={{ color: '#8b819d', lineHeight: 1.6, margin: 0 }}>
            the whole page failed to load. it is usually the connection.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: '1.5rem',
              padding: '0.7rem 1.5rem',
              borderRadius: '999px',
              border: 0,
              background: '#8d67f2',
              color: '#f5f1ff',
              font: 'inherit',
              cursor: 'pointer',
            }}
          >
            try again
          </button>
        </div>
      </body>
    </html>
  )
}
