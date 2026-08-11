import type { Profile, ProfileRole } from '@/types/database'

/**
 * Who may do what.
 *
 * These decide which controls are *rendered*. The database enforces the same
 * boundaries independently through RLS, so removing a button from the DOM is
 * never the only thing standing between someone and a row.
 *
 * Roles come from `profiles.role`, so nothing here depends on email addresses,
 * user ids or the order rows happen to come back in.
 */

/**
 * Roles that get the "write a message" interface on /messages.
 *
 * Messages are the one deliberately one-directional feature: he writes, she
 * discovers. Add 'partner' here to make it mutual — RLS already allows any
 * member to insert their own messages, so this single line is the whole change.
 */
const MESSAGE_AUTHOR_ROLES: readonly ProfileRole[] = ['owner']

export type Capability =
  /** compose and edit messages on /messages */
  | 'write-message'
  /** set or change the relationship start date */
  | 'edit-space-settings'

export function can(profile: Profile | null | undefined, capability: Capability): boolean {
  if (!profile) return false

  switch (capability) {
    case 'write-message':
      return MESSAGE_AUTHOR_ROLES.includes(profile.role)

    // Shared facts about the relationship: either person may set them.
    case 'edit-space-settings':
      return true

    default:
      return false
  }
}

/** Ownership check used by every delete/edit control. */
export function isAuthor(profile: Profile | null | undefined, authorId: string | null): boolean {
  return Boolean(profile && authorId && profile.id === authorId)
}
