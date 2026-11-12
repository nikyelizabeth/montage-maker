// Admin-controlled account settings (plan "Accounts and guest"): who may add accounts, and whether a Guest card exists.
// Pure and shared by the picker (main), the Profile Manager and the tests. Stored once per installation next to the registry
// (`account-settings.json`), never per profile. Guest is not a profile: it is never in the registry and never counted.

export interface AccountSettings {
  /** false (default): only an administrator adds accounts. true: anyone can create a normal account from the picker or Home page. */
  selfSignup: boolean
  /** false (default): no Guest card. true: the picker offers a temporary Guest session. */
  guest: boolean
}

export const defaultAccountSettings = (): AccountSettings => ({ selfSignup: false, guest: false })

/** Strict: only real booleans switch anything on; unknown or damaged input gives the safe defaults. */
export function normalizeAccountSettings(o: unknown): AccountSettings {
  const p = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>
  return { selfSignup: p['selfSignup'] === true, guest: p['guest'] === true }
}

/** Applies a change from the Profile Manager; keys that are not booleans are ignored. */
export function applyAccountPatch(cur: AccountSettings, patch: unknown): AccountSettings {
  const p = (patch && typeof patch === 'object' ? patch : {}) as Record<string, unknown>
  return {
    selfSignup: typeof p['selfSignup'] === 'boolean' ? p['selfSignup'] : cur.selfSignup,
    guest: typeof p['guest'] === 'boolean' ? p['guest'] : cur.guest
  }
}

/** Window event the Profile Manager fires after it saves account settings, so Home re-reads who may add accounts and whether Guest is on. */
export const ACCOUNT_SETTINGS_CHANGED = 'mm-account-settings-changed'

export type AddCardKind = 'create' | 'admin'

/** The cards the picker draws besides the profiles. "+ Add account" is always there; its behaviour follows the setting. */
export function pickerExtras(s: AccountSettings): { add: AddCardKind; guest: boolean } {
  return { add: s.selfSignup ? 'create' : 'admin', guest: s.guest }
}

/** What the Home page's "Add account" does for this process. */
export type AddAccountMode = 'setup' | 'manager' | 'signup' | 'refused' | 'none'
export function addAccountMode(f: { role: 'legacy' | 'picker' | 'profile'; guest: boolean; isAdmin: boolean; selfSignup: boolean }): AddAccountMode {
  if (f.guest || f.role === 'picker') return 'none'
  if (f.role === 'legacy') return 'setup'
  // Self-signup on: everyone (administrators too) gets the no-password signup form; administrators keep an "Add as administrator" link.
  if (f.selfSignup) return 'signup'
  return f.isAdmin ? 'manager' : 'refused'
}

/** Whether "+ Add profile" is drawn at all: only for an administrator, self-signup, or single-user setup (the owner). */
export function showsAddProfile(mode: string | null | undefined): boolean {
  return mode === 'manager' || mode === 'signup' || mode === 'setup'
}
