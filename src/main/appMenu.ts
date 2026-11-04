/**
 * macOS application menu (H4b). Windows and Linux have no OS menu: the in-window menu bar owns it. The template comes from
 * shared/nativeMenu.ts; a click only sends a command id to the editor window, which runs the same handler as its in-window menu.
 * Written for macOS and not verifiable on this Windows machine.
 */
import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { isCommandId } from '../shared/commands'
import { buildNativeMenu, type NativeItem } from '../shared/nativeMenu'

export const MENU_COMMAND_CHANNEL = 'menu:command'

interface Deps {
  appName: string
  editor: () => BrowserWindow | null
  /** True on the lock screen: the menu is then minimal. A decoy session keeps the normal menu (it holds no profile data, and must look ordinary). */
  locked: () => boolean
}

function toElectron(items: readonly NativeItem[], send: (id: string) => void): MenuItemConstructorOptions[] {
  return items.map((i): MenuItemConstructorOptions => {
    switch (i.kind) {
      case 'separator':
        return { type: 'separator' }
      case 'role':
        return { role: i.role as MenuItemConstructorOptions['role'], ...(i.label ? { label: i.label } : {}) }
      case 'submenu':
        return { label: i.label, submenu: toElectron(i.items, send) }
      case 'command':
        return {
          label: i.label,
          ...(i.accelerator ? { accelerator: i.accelerator } : {}),
          registerAccelerator: false,
          click: () => send(i.id)
        }
    }
  })
}

/** Install (or, off macOS, do nothing). Call again whenever the lock state changes. */
export function installAppMenu(deps: Deps, platform: string = process.platform): void {
  if (platform !== 'darwin') return
  const send = (id: string): void => {
    const w = deps.editor()
    // Closed list, and nothing while locked: the renderer checks again.
    if (!w || w.isDestroyed() || deps.locked() || !isCommandId(id)) return
    w.webContents.send(MENU_COMMAND_CHANNEL, id)
  }
  const model = buildNativeMenu({ appName: deps.appName, locked: deps.locked() })
  Menu.setApplicationMenu(
    Menu.buildFromTemplate(model.map((m): MenuItemConstructorOptions => ({ label: m.label, submenu: toElectron(m.items, send) })))
  )
}
