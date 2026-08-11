'use server'

import { revalidatePath } from 'next/cache'
import { requireSpaceOrThrow, supabaseForRequest } from '@/lib/session'
import { type ActionResult, cleanText, describeError, fail, ok } from '@/lib/action-result'
import { isValidLatLng } from '@/lib/geo'
import { geocodingAvailable, reverseGeocode, searchPlaces, type Place } from '@/server/geocode'
import { limits } from '@/config/site'

/**
 * Saves the signed-in person's own point. There is no way to write anyone
 * else's: the row is keyed on the profile id and RLS checks it again.
 *
 * Coordinates are stored at full precision because the distance is computed
 * from them server-side; only a rounded copy is ever sent to the browser
 * (see coarsen() in lib/geo).
 */
export async function saveMyLocation(
  latitude: number,
  longitude: number,
  accuracy: number | null,
  source: 'gps' | 'manual',
  labelOverride?: string,
): Promise<ActionResult<{ label: string | null }>> {
  try {
    const { viewer } = await requireSpaceOrThrow()

    if (!isValidLatLng({ latitude, longitude })) return fail('those coordinates are not real')

    // A city name, never a street address. If the lookup is unavailable the
    // point is still saved - the map just shows "somewhere".
    let label = labelOverride?.trim().slice(0, limits.location.label) ?? null
    if (!label && geocodingAvailable()) {
      label = await reverseGeocode(latitude, longitude)
    }

    const supabase = await supabaseForRequest()
    const { error } = await supabase.from('profile_locations').upsert(
      {
        profile_id: viewer.id,
        latitude,
        longitude,
        label,
        accuracy_m: accuracy && Number.isFinite(accuracy) ? Math.round(accuracy) : null,
        source,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'profile_id' },
    )

    if (error) return fail(describeError(error, 'could not save where you are'))

    revalidatePath('/map')
    revalidatePath('/')
    return ok({ label })
  } catch (error) {
    return fail(describeError(error))
  }
}

/** Type-ahead for the manual fallback when geolocation is refused. */
export async function lookupPlaces(query: string): Promise<ActionResult<Place[]>> {
  try {
    await requireSpaceOrThrow()
    if (!geocodingAvailable()) return ok([])
    const places = await searchPlaces(cleanText(query, 120))
    return ok(places)
  } catch (error) {
    return fail(describeError(error, 'could not look that up'))
  }
}

export async function clearMyLocation(): Promise<ActionResult> {
  try {
    const { viewer } = await requireSpaceOrThrow()
    const supabase = await supabaseForRequest()
    const { error } = await supabase
      .from('profile_locations')
      .delete()
      .eq('profile_id', viewer.id)

    if (error) return fail(describeError(error, 'could not remove that'))

    revalidatePath('/map')
    revalidatePath('/')
    return ok(undefined)
  } catch (error) {
    return fail(describeError(error))
  }
}
