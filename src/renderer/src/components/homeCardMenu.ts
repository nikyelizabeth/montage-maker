/**
 * Home project-card ⋯ / right-click menu entries (UX-home-card-menu-password-and-rename).
 * Password items open the existing ProjectProtection dialogs via App; rename uses the existing rename path.
 */
import type { MenuItem } from './Menu'

/** Card protection as Home knows it: locked = black card; unlocked = password + key present this session. */
export type HomeCardProtectState = 'unprotected' | 'locked' | 'unlocked'

const UNLOCK_FIRST = 'Unlock the project first.'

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
      title: protect === 'locked' ? UNLOCK_FIRST : 'Rename the project file (Enter saves, Esc cancels)',
      onSelect: h.onRename
    }
  ]
  if (protect === 'unprotected') {
    items.push({
      label: 'Add password…',
      title: 'Protect this project with a password',
      onSelect: h.onAddPassword
    })
  } else {
    items.push(
      {
        label: 'Change password…',
        disabled: protect === 'locked',
        title: protect === 'locked' ? UNLOCK_FIRST : 'Change the project password',
        onSelect: h.onChangePassword
      },
      {
        label: 'Remove password…',
        disabled: protect === 'locked',
        title: protect === 'locked' ? UNLOCK_FIRST : 'Remove the project password',
        onSelect: h.onRemovePassword
      }
    )
    if (protect === 'unlocked') {
      items.push({
        label: 'Lock now',
        title: 'Autosave, then forget the project until its password is entered',
        onSelect: h.onLockNow
      })
    }
  }
  items.push(
    { separator: true, label: '' },
    { label: 'Reveal in folder', onSelect: h.onReveal },
    { label: 'Remove from Home', title: 'The project file is not deleted', onSelect: h.onRemove }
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
