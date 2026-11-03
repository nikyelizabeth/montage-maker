// Admin rules of the Profile Manager (plan section 3.4). Pure: the main process and the dialog both use them.
// Admin flags gate the UI and removal only; they never gate decryption.

export interface PeerView {
  id: string
  isAdmin: boolean
}

/** One line of the Profile Manager list (what the dialog needs; never a path). */
export interface ProfileRow {
  id: string
  displayName: string
  avatar?: string
  isAdmin: boolean
  isSelf: boolean
  hasUsername: boolean
  /** Whether the data folder is removed together with the entry (only folders this feature created are). */
  folderDeletable: boolean
  can: { rename: boolean; grant: boolean; revoke: boolean; remove: boolean }
}

export type ProfileOp<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string }

export type AdminAction = 'create' | 'rename-other' | 'grant' | 'revoke' | 'remove-other' | 'delete-self' | 'account-settings'

export type Verdict = { ok: true } | { ok: false; reason: string }

const no = (reason: string): Verdict => ({ ok: false, reason })

/**
 * Whether `actor` may do `action` to `target` (target is null for 'create').
 * `all` is every visible profile. Hidden profiles are never in `all`: admins cannot see or manage them.
 */
export function checkAdminAction(action: AdminAction, actor: PeerView, target: PeerView | null, all: readonly PeerView[]): Verdict {
  if (!all.some((p) => p.id === actor.id)) return no('Your profile is not in the list.')
  const admins = all.filter((p) => p.isAdmin).length
  switch (action) {
    case 'create':
      return actor.isAdmin ? { ok: true } : no('Only an administrator can add a profile.')
    case 'account-settings':
      return actor.isAdmin ? { ok: true } : no('Only an administrator can change who may add accounts or turn the Guest account on.')
    case 'rename-other':
      if (!target || target.id === actor.id) return no('Choose another profile.')
      return actor.isAdmin ? { ok: true } : no('Only an administrator can rename another profile.')
    case 'grant':
      if (!actor.isAdmin) return no('Only an administrator can make someone an administrator.')
      if (!target || !all.some((p) => p.id === target.id)) return no('No such profile.')
      return target.isAdmin ? no('That profile is already an administrator.') : { ok: true }
    case 'revoke':
      if (!actor.isAdmin) return no('Only an administrator can take administrator rights away.')
      if (!target || !all.some((p) => p.id === target.id)) return no('No such profile.')
      if (!target.isAdmin) return no('That profile is not an administrator.')
      return admins <= 1 ? no('There must always be one administrator.') : { ok: true }
    case 'remove-other':
      if (!actor.isAdmin) return no('Only an administrator can remove another profile.')
      if (!target || target.id === actor.id) return no('Choose another profile.')
      if (!all.some((p) => p.id === target.id)) return no('No such profile.')
      return { ok: true }
    case 'delete-self':
      // The last administrator cannot leave while other profiles exist.
      if (actor.isAdmin && admins <= 1 && all.length > 1) return no('You are the only administrator. Make someone else an administrator first.')
      return { ok: true }
  }
}

/** Once a second profile exists, the admin profile must have a PIN or password to approve with. */
export function adminLockRequired(visibleCount: number, adminHasLock: boolean): Verdict {
  if (visibleCount >= 1 && !adminHasLock) {
    return no('Set a PIN or password for your profile first (Security). Adding a profile needs something to approve it with.')
  }
  return { ok: true }
}

/** Text the person types to confirm a removal: the profile's display name, compared after trimming and case folding. */
export const removeConfirmText = (displayName: string): string => displayName.trim()
export function confirmMatches(typed: unknown, displayName: string): boolean {
  return typeof typed === 'string' && typed.trim().toLowerCase() === removeConfirmText(displayName).toLowerCase() && typed.trim() !== ''
}

/** What removing a profile deletes and keeps, for the confirmation dialog. */
export function removalSummary(folderDeletable: boolean): { deletes: string[]; keeps: string[] } {
  return {
    deletes: folderDeletable
      ? ["The profile's data folder (settings, projects, saved Library copies and outputs inside it)", "The profile's encrypted keys, so anything encrypted there can no longer be opened"]
      : ["The profile's entry in the profile list"],
    keeps: folderDeletable
      ? ['Items shared with other profiles', 'Files outside the profile’s data folder (for example your own Documents and Videos)']
      : ['The data folder and everything in it stays on this computer, untouched', 'Items shared with other profiles', 'Files outside the data folder']
  }
}
