/**
 * Geography.
 *
 * Distance is a real great-circle calculation over the stored coordinates —
 * there is no constant anywhere in this project pretending to be a distance.
 */

export type LatLng = { latitude: number; longitude: number }

/** IUGG mean Earth radius. */
const EARTH_RADIUS_KM = 6371.0088

const toRad = (deg: number): number => (deg * Math.PI) / 180
const toDeg = (rad: number): number => (rad * 180) / Math.PI

/** Great-circle distance in kilometres (haversine). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude)
  const dLon = toRad(b.longitude - a.longitude)
  const lat1 = toRad(a.latitude)
  const lat2 = toRad(b.latitude)

  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Initial bearing from a to b, in degrees clockwise from north. */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const lat1 = toRad(a.latitude)
  const lat2 = toRad(b.latitude)
  const dLon = toRad(b.longitude - a.longitude)
  const y = Math.sin(dLon) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

/** Point halfway along the great circle between a and b. */
export function midpoint(a: LatLng, b: LatLng): LatLng {
  const lat1 = toRad(a.latitude)
  const lon1 = toRad(a.longitude)
  const lat2 = toRad(b.latitude)
  const dLon = toRad(b.longitude - a.longitude)

  const bx = Math.cos(lat2) * Math.cos(dLon)
  const by = Math.cos(lat2) * Math.sin(dLon)
  const lat3 = Math.atan2(
    Math.sin(lat1) + Math.sin(lat2),
    Math.sqrt((Math.cos(lat1) + bx) ** 2 + by ** 2),
  )
  const lon3 = lon1 + Math.atan2(by, Math.cos(lat1) + bx)

  return {
    latitude: toDeg(lat3),
    longitude: ((toDeg(lon3) + 540) % 360) - 180,
  }
}

/**
 * Coordinate precision handed to the browser.
 *
 * Three decimals is roughly 110 m — indistinguishable at the zoom levels the
 * globe uses, but it means the page source never carries either person's
 * doorstep. The precise values stay in the database and are only ever used
 * server-side to compute the distance.
 */
export function coarsen({ latitude, longitude }: LatLng): LatLng {
  const round = (n: number) => Math.round(n * 1000) / 1000
  return { latitude: round(latitude), longitude: round(longitude) }
}

export function isValidLatLng(value: unknown): value is LatLng {
  if (typeof value !== 'object' || value === null) return false
  const { latitude, longitude } = value as Partial<LatLng>
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  )
}

/** "2,184 km" — whole kilometres above 10 km, one decimal below. */
export function formatKm(km: number): string {
  if (!Number.isFinite(km)) return '—'
  if (km < 1) return `${Math.round(km * 1000)} m`
  if (km < 10) return `${km.toFixed(1).replace(/\.0$/, '')} km`
  return `${Math.round(km).toLocaleString('en-GB')} km`
}

/**
 * A number between 0 and 1 describing how far apart two points are relative
 * to the furthest anywhere on Earth can be. Drives the arc height on the
 * homepage, so the centrepiece is drawn from the real distance rather than
 * from a decorative constant.
 */
export function distanceRatio(km: number): number {
  const MAX_KM = 20_037 // half the equatorial circumference
  return Math.max(0, Math.min(1, km / MAX_KM))
}
