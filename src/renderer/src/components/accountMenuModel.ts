/**
 * Account menu rows (UX-username-account-menu). Pure descriptors so tests can assert
 * command ids, guest disabling and that no profile list is ever embedded here.
 */

export type AccountMenuRow =
  | { kind: 'header'; label: string }
  | { kind: 'separator' }
  | {
      kind: 'item'
      id: 'prefs' | 'security' | 'saveExit' | 'switch'
      label: string
      /** Existing command id (or account.saveAndExit, which only composes guard + window.close). */
      command: string
      disabled?: boolean
      title?: string
    }

const GUEST_SECURITY_TIP = 'Security is not available in a guest session.'

/** Rows for the account menu. Never includes a profile picker or hidden-profile data. */
export function accountMenuRows(opts: { userName?: string | null; guest?: boolean }): AccountMenuRow[] {
  const guest = !!opts.guest
  const name = (opts.userName ?? '').trim() || 'Profile'
  return [
    { kind: 'header', label: name },
    { kind: 'item', id: 'prefs', label: 'Preferences', command: 'prefs.open' },
    {
      kind: 'item',
      id: 'security',
      label: 'Security',
      command: 'security.open',
      disabled: guest,
      title: guest ? GUEST_SECURITY_TIP : undefined
    },
    { kind: 'item', id: 'saveExit', label: 'Save and exit', command: 'account.saveAndExit' },
    { kind: 'item', id: 'switch', label: 'Switch profile', command: 'security.lockNow' }
  ]
}

/** True when a locked (or not-yet-unlocked) click should skip the menu and go to login/lock. */
export function accountMenuOpensToLogin(unlocked: boolean): boolean {
  return !unlocked
}
