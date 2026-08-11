'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getMembers, VIEWER_COOKIE, VIEWER_COOKIE_MAX_AGE } from '@/lib/session'
import { type ActionResult, describeError, fail } from '@/lib/action-result'

/**
 * "this one is me".
 *
 * Writes the chosen profile id to a cookie and sends you in. The id is checked
 * against the real profiles first, so a stale or hand-edited cookie value
 * cannot leave the app pointing at nothing.
 */
export async function chooseProfile(profileId: string): Promise<ActionResult> {
  try {
    const members = await getMembers()
    const chosen = members.find((member) => member.id === profileId)
    if (!chosen) return fail('that one is not here any more')

    const jar = await cookies()
    jar.set(VIEWER_COOKIE, chosen.id, {
      path: '/',
      maxAge: VIEWER_COOKIE_MAX_AGE,
      sameSite: 'lax',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
    })
  } catch (error) {
    return fail(describeError(error, 'could not remember that'))
  }

  // Outside the try: redirect() works by throwing.
  revalidatePath('/', 'layout')
  redirect('/')
}

/** Forget who is looking, and go back to the picker. */
export async function switchProfile(): Promise<void> {
  const jar = await cookies()
  jar.delete(VIEWER_COOKIE)
  revalidatePath('/', 'layout')
  redirect('/who')
}
