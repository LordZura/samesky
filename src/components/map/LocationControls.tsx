'use client'

import { useCallback, useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { clearMyLocation, lookupPlaces, saveMyLocation } from '@/server/actions/location'
import type { Place } from '@/lib/place'
import { Button } from '@/components/ui/Button'
import { Field, TextInput } from '@/components/ui/Field'
import { LocationIcon } from '@/components/marks/Icons'
import { cn } from '@/lib/cn'

type Phase =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'saving' }
  | { kind: 'saved'; label: string | null }
  | { kind: 'denied' }
  | { kind: 'unavailable'; reason: string }

/**
 * "update my location".
 *
 * Nothing here runs on its own. The browser is only ever asked for a position
 * in response to this button, once, and a refusal is a dead end rather than a
 * prompt that comes back every visit - it just opens the manual fallback,
 * which is a perfectly good way to say where you are.
 */
export function LocationControls({
  hasLocation,
  currentLabel,
  geocodingEnabled,
}: {
  hasLocation: boolean
  currentLabel: string | null
  geocodingEnabled: boolean
}) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [manualOpen, setManualOpen] = useState(false)

  const requestPosition = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPhase({ kind: 'unavailable', reason: 'this browser cannot do that' })
      setManualOpen(true)
      return
    }

    setPhase({ kind: 'asking' })

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPhase({ kind: 'saving' })
        void saveMyLocation(
          position.coords.latitude,
          position.coords.longitude,
          position.coords.accuracy,
          'gps',
        ).then((result) => {
          if (result.ok) {
            setPhase({ kind: 'saved', label: result.data.label })
            router.refresh()
          } else {
            setPhase({ kind: 'unavailable', reason: result.error })
          }
        })
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setPhase({ kind: 'denied' })
          setManualOpen(true)
          return
        }
        setPhase({
          kind: 'unavailable',
          reason:
            error.code === error.TIMEOUT
              ? 'that took too long'
              : 'your position was not available',
        })
        setManualOpen(true)
      },
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 },
    )
  }, [router])

  const busy = phase.kind === 'asking' || phase.kind === 'saving'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={requestPosition} disabled={busy} className="gap-2">
          <LocationIcon className="size-4" />
          {phase.kind === 'asking'
            ? 'waiting for your browser...'
            : phase.kind === 'saving'
              ? 'saving...'
              : 'update my location'}
        </Button>

        <Button
          variant="quiet"
          size="sm"
          onClick={() => setManualOpen((open) => !open)}
          aria-expanded={manualOpen}
        >
          {manualOpen ? 'never mind' : 'or type a place'}
        </Button>
      </div>

      <div aria-live="polite" className="empty:hidden">
        {phase.kind === 'denied' ? (
          <p className="text-sm text-mist-400">
            your browser said no, which is fine. type a city instead - nothing more precise than
            that is ever needed here.
          </p>
        ) : null}
        {phase.kind === 'unavailable' ? (
          <p className="text-sm text-ember-400">{phase.reason}</p>
        ) : null}
        {phase.kind === 'saved' ? (
          <p className="text-sm text-mist-300">
            saved{phase.label ? ` - ${phase.label}` : ''}.
          </p>
        ) : null}
      </div>

      {manualOpen ? (
        <ManualPlacePicker
          geocodingEnabled={geocodingEnabled}
          onSaved={(label) => {
            setPhase({ kind: 'saved', label })
            setManualOpen(false)
            router.refresh()
          }}
        />
      ) : null}

      {hasLocation ? (
        <RemoveLocation currentLabel={currentLabel} onRemoved={() => router.refresh()} />
      ) : null}
    </div>
  )
}

function ManualPlacePicker({
  geocodingEnabled,
  onSaved,
}: {
  geocodingEnabled: boolean
  onSaved: (label: string | null) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [searching, startSearch] = useTransition()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)

  // Debounced: Nominatim is a free service and does not deserve a request per
  // keystroke.
  useEffect(() => {
    if (!geocodingEnabled) return
    const trimmed = query.trim()
    if (trimmed.length < 3) {
      setResults([])
      return
    }

    const id = ++requestId.current
    const timer = setTimeout(() => {
      startSearch(async () => {
        const result = await lookupPlaces(trimmed)
        if (id !== requestId.current) return
        if (result.ok) setResults(result.data)
        else setError(result.error)
      })
    }, 450)

    return () => clearTimeout(timer)
  }, [query, geocodingEnabled])

  if (!geocodingEnabled) {
    return (
      <p className="rounded-xl border border-night-400/60 px-3.5 py-3 text-sm text-mist-400">
        place search is switched off - set GEOCODING_CONTACT_EMAIL to turn it on. the browser
        button above still works.
      </p>
    )
  }

  const choose = async (place: Place) => {
    setSaving(true)
    setError(null)
    const result = await saveMyLocation(
      place.latitude,
      place.longitude,
      null,
      'manual',
      place.label,
    )
    setSaving(false)
    if (result.ok) onSaved(place.label)
    else setError(result.error)
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-night-400/60 p-3.5">
      <Field label="which city" htmlFor="place-query" hint="a city is precise enough">
        <TextInput
          id="place-query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="start typing..."
          autoComplete="off"
          disabled={saving}
        />
      </Field>

      {searching ? <p className="text-xs text-mist-500">looking...</p> : null}
      {error ? (
        <p role="alert" className="text-xs text-danger-300">
          {error}
        </p>
      ) : null}

      {results.length > 0 ? (
        <ul className="flex flex-col">
          {results.map((place) => (
            <li key={`${place.latitude},${place.longitude}`}>
              <button
                type="button"
                onClick={() => void choose(place)}
                disabled={saving}
                className={cn(
                  'w-full rounded-lg px-3 py-2.5 text-left text-sm text-mist-300',
                  'transition-colors duration-150 hover:bg-night-700/70 hover:text-mist-100',
                  'disabled:opacity-50',
                )}
              >
                {place.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {!searching && query.trim().length >= 3 && results.length === 0 && !error ? (
        <p className="text-xs text-mist-500">nothing found for that.</p>
      ) : null}
    </div>
  )
}

function RemoveLocation({
  currentLabel,
  onRemoved,
}: {
  currentLabel: string | null
  onRemoved: () => void
}) {
  const [armed, setArmed] = useState(false)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  if (!armed) {
    return (
      <button
        type="button"
        onClick={() => setArmed(true)}
        className="w-fit text-xs text-mist-500 underline decoration-dotted underline-offset-4 transition-colors hover:text-mist-300"
      >
        forget where i am{currentLabel ? ` (${currentLabel})` : ''}
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="danger"
        size="sm"
        disabled={working}
        onClick={async () => {
          setWorking(true)
          await clearMyLocation()
          setWorking(false)
          onRemoved()
        }}
      >
        {working ? 'removing...' : 'yes, forget it'}
      </Button>
      <Button variant="quiet" size="sm" onClick={() => setArmed(false)}>
        keep it
      </Button>
    </div>
  )
}
