/**
 * macOS native menu bar as data (H4b). Built from the same `MENU_MODEL` and `COMMANDS` as the in-window menu bar, so the two
 * cannot drift. Pure (no Electron import) so it is unit-tested; `main/appMenu.ts` turns it into an Electron `Menu`.
 *
 * - Command items carry only the command id; the click is sent to the editor, which runs the registered handler (the same
 *   path as a shortcut). Accelerators are shown but not registered (`registerAccelerator: false`): the renderer's single key
 *   listener owns the keys, so a shortcut never runs twice.
 * - Dynamic lists (recent files, presets, windows) are profile-owned and are not put in the OS menu.
 * - Locked (or decoy-gated): only the application menu with Quit, plus Edit roles so text fields on the lock screen work.
 *   Nothing from the project or profile ever appears here.
 */
import { parseAccelerator, toElectronAccelerator } from './accelerator'
import { commandById } from './commands'
import { MENU_MODEL, type MenuNode, type TopMenu } from './menuModel'

export type NativeItem =
  | { kind: 'command'; id: string; label: string; accelerator?: string; registerAccelerator: false }
  | { kind: 'role'; role: string; label?: string }
  | { kind: 'separator' }
  | { kind: 'submenu'; label: string; items: NativeItem[] }

export interface NativeTopMenu {
  label: string
  items: NativeItem[]
}

function acceleratorOf(shortcut: string | undefined): string | undefined {
  if (!shortcut) return undefined
  const acc = parseAccelerator(shortcut)
  return acc ? toElectronAccelerator(acc) : undefined
}

function nodes(list: readonly MenuNode[]): NativeItem[] {
  const out: NativeItem[] = []
  for (const n of list) {
    if ('command' in n) {
      const def = commandById(n.command)
      if (!def) continue // unresolved ids are a test failure; at runtime they are simply not shown
      const accelerator = acceleratorOf(def.local ? undefined : def.shortcut)
      out.push({ kind: 'command', id: def.id, label: def.label, ...(accelerator ? { accelerator } : {}), registerAccelerator: false })
    } else if ('separator' in n) {
      if (out.length && out[out.length - 1]!.kind !== 'separator') out.push({ kind: 'separator' })
    } else if ('submenu' in n) {
      const items = nodes(n.items)
      if (items.length) out.push({ kind: 'submenu', label: n.submenu, items })
    }
    // dynamic lists: deliberately not in the OS menu
  }
  while (out.length && out[out.length - 1]!.kind === 'separator') out.pop()
  return out
}

const appMenu = (appName: string): NativeTopMenu => ({
  label: appName,
  items: [
    { kind: 'role', role: 'hide' },
    { kind: 'role', role: 'hideOthers' },
    { kind: 'role', role: 'unhide' },
    { kind: 'separator' },
    { kind: 'role', role: 'quit', label: `Quit ${appName}` }
  ]
})

const editRoles: NativeTopMenu = {
  label: 'Edit',
  items: [
    { kind: 'role', role: 'cut' },
    { kind: 'role', role: 'copy' },
    { kind: 'role', role: 'paste' },
    { kind: 'role', role: 'selectAll' }
  ]
}

/** The macOS menu bar. `menus` is injectable for tests. */
export function buildNativeMenu(opts: { appName: string; locked: boolean }, menus: readonly TopMenu[] = MENU_MODEL): NativeTopMenu[] {
  if (opts.locked) return [appMenu(opts.appName), editRoles]
  const top = menus.map((m) => ({ id: m.id, label: m.label, items: nodes(m.items) })).filter((m) => m.items.length > 0)
  // Standard macOS window roles go at the end of the model's Window menu (or a Window menu of their own).
  const roles: NativeItem[] = [{ kind: 'role', role: 'minimize' }, { kind: 'role', role: 'zoom' }]
  const bar: NativeTopMenu[] = top.map((m) => ({ label: m.label, items: m.id === 'window' ? [...m.items, { kind: 'separator' }, ...roles] : m.items }))
  if (!top.some((m) => m.id === 'window')) bar.push({ label: 'Window', items: roles })
  // Edit roles keep copy/paste working in text fields; the app's own edit commands are in the in-window menus.
  return [appMenu(opts.appName), editRoles, ...bar]
}

/** Every command id the unlocked native menu can send (for the closed-list test and the main-side check). */
export function nativeCommandIds(menu: readonly NativeTopMenu[]): string[] {
  const ids: string[] = []
  const walk = (items: readonly NativeItem[]): void => {
    for (const i of items) {
      if (i.kind === 'command') ids.push(i.id)
      else if (i.kind === 'submenu') walk(i.items)
    }
  }
  menu.forEach((m) => walk(m.items))
  return ids
}
