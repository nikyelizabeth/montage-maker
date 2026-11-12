/**
 * Home project-card ⋯ / right-click menu entries (UX-home-card-menu-password-and-rename).
 * Password items open the existing ProjectProtection dialogs via App; rename uses the existing rename path.
 */
import type { MenuItem } from './Menu'

/** Card protection as Home knows it: locked = black card; unlocked = password + key present this session. */
export type HomeCardProtectState = 'unprotected' | 'locked' | 'unlocked'

export interface HomeCardMenuHandlers {
  onReveal: () => void
  onRemove: () => void
  onRename: () => void
  onAddPassword: () => void
  onChangePassword: () => void
  onRemovePassword: () => void
  onLockNow: () => void
}

/** Menu rows for one Home project card (⋯ and context menu share this list). */
export function homeCardMenuItems(protect: HomeCardProtectState, h: HomeCardMenuHandlers): MenuItem[] {
  const items: MenuItem[] = [
    {
      label: 'Rename…',
      disabled: protect === 'locked',
      onSelect: h.onRename
    }
  ]
  // No row tooltips: a hover tip would cover the rows below it (UIREVIEW 2026-11-10); labels are self-explanatory.
  if (protect === 'unprotected') {
    items.push({ label: 'Add password…', onSelect: h.onAddPassword })
  } else {
    items.push(
      { label: 'Change password…', disabled: protect === 'locked', onSelect: h.onChangePassword },
      { label: 'Remove password…', disabled: protect === 'locked', onSelect: h.onRemovePassword }
    )
    if (protect === 'unlocked') items.push({ label: 'Lock now', onSelect: h.onLockNow })
  }
  items.push(
    { separator: true, label: '' },
    { label: 'Reveal in folder', onSelect: h.onReveal },
    { label: 'Remove from Home', onSelect: h.onRemove }
  )
  return items
}

/** Derive Home card protection from locked-preview + open-document protection. */
export function homeCardProtectState(args: {
  locked: boolean
  file: string
  openFile: string | null | undefined
  openProtected: boolean
  openLocked: boolean
}): HomeCardProtectState {
  if (args.locked) return 'locked'
  const open = args.openFile
  if (
    open &&
    args.openProtected &&
    !args.openLocked &&
    open.replace(/\//g, '\\').toLowerCase() === args.file.replace(/\//g, '\\').toLowerCase()
  ) {
    return 'unlocked'
  }
  return 'unprotected'
}
