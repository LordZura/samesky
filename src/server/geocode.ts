import 'server-only'

import { geocodingContact, siteUrl } from '@/lib/env'
import type { Place } from '@/lib/place'

export type { Place }

/**
 * Place lookup via Nominatim (OpenStreetMap).
 *
 * Chosen because it needs no account, no API key and no card on file, which
 * matters for something two people will use a handful of times a month.
 *
 * Nominatim's usage policy asks for an identifying User-Agent with a contact
 * address and no more than one request per second. Both are honoured below.
 * If GEOCODING_CONTACT_EMAIL is unset the whole feature switches itself off
 * rather than making anonymous requests - the app then saves coordinates
 * without a city label, which everything downstream already handles.
 */

const ENDPOINT = 'https://nominatim.openstreetmap.org'
const TIMEOUT_MS = 8000

export function geocodingAvailable(): boolean {
  return geocodingContact() !== null
}

let lastRequest = 0

async function throttle(): Promise<void> {
  const wait = 1100 - (Date.now() - lastRequest)
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
  lastRequest = Date.now()
}

async function call(path: string): Promise<unknown | null> {
  const contact = geocodingContact()
  if (!contact) return null

  await throttle()

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const response = await fetch(`${ENDPOINT}${path}`, {
      headers: {
        'User-Agent': `same-sky/1.0 (${contact})`,
        Referer: siteUrl(),
        'Accept-Language': 'en',
      },
      signal: controller.signal,
      // Places do not move. A day of caching keeps us far inside the policy.
      next: { revalidate: 86_400 },
    })
    if (!response.ok) return null
    return (await response.json()) as unknown
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

type NominatimAddress = {
  city?: string
  town?: string
  village?: string
  municipality?: string
  county?: string
  state?: string
  country?: string
}

/** "Utrecht, Netherlands" - deliberately no street, no house number. */
function shortLabel(address: NominatimAddress | undefined, fallback: string): string {
  if (!address) return fallback.split(',').slice(0, 2).join(',').trim()
  const locality =
    address.city ?? address.town ?? address.village ?? address.municipality ?? address.county
  const region = address.country ?? address.state
  const parts = [locality, region].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : fallback.split(',')[0]!.trim()
}

export async function searchPlaces(query: string, limit = 5): Promise<Place[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  const data = await call(
    `/search?format=jsonv2&addressdetails=1&limit=${limit}&q=${encodeURIComponent(trimmed)}`,
  )
  if (!Array.isArray(data)) return []

  const places: Place[] = []
  for (const raw of data) {
    const item = raw as { lat?: string; lon?: string; display_name?: string; address?: NominatimAddress }
    const latitude = Number(item.lat)
    const longitude = Number(item.lon)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue
    places.push({
      label: shortLabel(item.address, item.display_name ?? trimmed),
      latitude,
      longitude,
    })
  }
  return places
}

/** City-level label for a pair of coordinates, or null if unavailable. */
export async function reverseGeocode(latitude: number, longitude: number): Promise<string | null> {
  const data = await call(
    `/reverse?format=jsonv2&zoom=10&addressdetails=1&lat=${latitude.toFixed(4)}&lon=${longitude.toFixed(4)}`,
  )
  if (typeof data !== 'object' || data === null) return null
  const item = data as { display_name?: string; address?: NominatimAddress }
  if (!item.address && !item.display_name) return null
  return shortLabel(item.address, item.display_name ?? '')
}
