import 'server-only'

import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/env'
import type { Profile, SpaceSettings } from '@/types/database'

/**
 * There are no accounts here.
 *
 * Who you are is a cookie holding a profile id, chosen once from /who. That is
 * the whole identity model: this site lives behind an unlisted link shared
 * between two people, and the picker exists so the site knows which of the two
 * is looking - not to keep anyone out.
 */
export const VIEWER_COOKIE = 'lissy.who'

/** Long enough that nobody is ever asked twice on the same phone. */
export const VIEWER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 5

export type Space = {
  viewer: Profile
  /** Simply "the other one" - never row order, never a hardcoded name. */
  partner: Profile | null
  members: Profile[]
  settings: SpaceSettings
}

/** One Supabase client per request, shared by every server component. */
export const supabaseForRequest = cache(async () => createServerSupabase())

export const getMembers = cache(async (): Promise<Profile[]> => {
  if (!isSupabaseConfigured) return []
  const supabase = await supabaseForRequest()
  const { data } = await supabase.from('profiles').select('*').order('created_at')
  return data ?? []
})

export const getSettings = cache(async (): Promise<SpaceSettings> => {
  const fallback: SpaceSettings = {
    id: true,
    relationship_start: null,
    updated_at: new Date(0).toISOString(),
  }
  if (!isSupabaseConfigured) return fallback

  const supabase = await supabaseForRequest()
  const { data } = await supabase.from('space_settings').select('*').eq('id', true).maybeSingle()
  return data ?? fallback
})

/** The id currently stored in the cookie, whether or not it matches anyone. */
export const getViewerId = cache(async (): Promise<string | null> => {
  const jar = await cookies()
  return jar.get(VIEWER_COOKIE)?.value ?? null
})

/**
 * Null when nobody has been picked yet, or when the cookie points at a profile
 * that no longer exists (renamed project, wiped table, edited by hand).
 */
export const getSpace = cache(async (): Promise<Space | null> => {
  const [id, members, settings] = await Promise.all([getViewerId(), getMembers(), getSettings()])
  if (!id) return null

  const viewer = members.find((member) => member.id === id)
  if (!viewer) return null

  return {
    viewer,
    partner: members.find((member) => member.id !== viewer.id) ?? null,
    members,
    settings,
  }
})

/** For pages: guarantees a viewer or sends you to the picker. */
export async function requireSpace(): Promise<Space> {
  const space = await getSpace()
  if (!space) redirect('/who')
  return space
}

/**
 * For server actions: throws instead of redirecting, so the caller can turn it
 * into a form error rather than a navigation.
 */
export async function requireSpaceOrThrow(): Promise<Space> {
  const space = await getSpace()
  if (!space) throw new Error('nobody is picked')
  return space
}

/** The timezone the whole space agrees on - used for "which day is it?"
 *  decisions such as the question of the day, so you both always get the same
 *  question regardless of who opens the site first. */
export function spaceTimeZone(space: Space): string {
  const owner = space.members.find((member) => member.role === 'owner')
  return owner?.timezone ?? space.viewer.timezone
}

export function shortName(profile: Profile | null | undefined): string {
  if (!profile) return 'someone'
  return (profile.nickname || profile.display_name).toLowerCase()
}

export function longName(profile: Profile | null | undefined): string {
  return profile?.display_name ?? 'someone'
}
