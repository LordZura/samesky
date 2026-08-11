/**
 * Shared shape for a geocoded place.
 *
 * Lives outside `server/geocode.ts` because client components need the type,
 * and that module is marked server-only.
 */
export type Place = {
  label: string
  latitude: number
  longitude: number
}
