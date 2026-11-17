/**
 * Global shortcut dispatch (H2c), pure. Maps a keydown to a command id from the static registry; the renderer's
 * `useShortcuts` then runs the bound handler. Component-local keys (`local: true`) are never matched here.
 *
 * Overrides: pass an effective `CommandDef[]` (registry + keymap overlay) into `shortcutTable` / `commandForKey` /
 * `popoutCommandForKey`. There is no second dispatch table — only this path. Reserved/platform keys are refused by
 * `reservedAcceleratorReason` / `rebindProblem` before a binding is stored.
 */
import { COMMANDS, type CommandDef, type ShortcutScope } from './commands'
import type { WorkspaceMode } from './workspaceMode'
import {
  acceleratorId,
  matchesEvent,
  parseAccelerator,
  type AccPlatform,
  type Accelerator,
  type KeyEventLike
} from './accelerator'

/** Registered with a global accelerator but handled where the owner lives (TopBar F2 knows whether renaming is allowed). */
export const NOT_DISPATCHED = new Set<string>(['file.rename'])

/** The subset a pop-out window may offer once it can forward to the editor (no project edits, no dialogs). */
export const POPOUT_SHORTCUTS: readonly string[] = ['edit.undo', 'edit.redo', 'security.lockNow']

/**
 * OS / window-manager / Electron chords that must never be rebound (close, task switch, quit, system menu).
 * Compared via acceleratorId so Mod vs Ctrl/Cmd aliases collide correctly per platform text.
 */
const RESERVED_ACCELERATOR_TEXTS: Record<AccPlatform, readonly string[]> = {
  win32: ['Alt+F4', 'Alt+Tab', 'Alt+Escape', 'Alt+Space', 'Ctrl+Alt+Delete', 'Ctrl+Shift+Escape', 'Mod+Alt+Delete'],
  darwin: ['Mod+Q', 'Mod+Tab', 'Mod+`', 'Mod+Alt+Escape', 'Mod+Space', 'Ctrl+Mod+Q'],
  linux: ['Alt+F4', 'Alt+Tab', 'Alt+Escape', 'Mod+Q', 'Mod+Tab', 'Ctrl+Alt+Delete']
}

const reservedIdsByPlatform: Record<AccPlatform, ReadonlySet<string>> = {
  win32: new Set(),
  darwin: new Set(),
  linux: new Set()
}
for (const platform of Object.keys(RESERVED_ACCELERATOR_TEXTS) as AccPlatform[]) {
  const ids = new Set<string>()
  for (const text of RESERVED_ACCELERATOR_TEXTS[platform]) {
    const acc = parseAccelerator(text)
    if (acc) ids.add(acceleratorId(acc))
  }
  reservedIdsByPlatform[platform] = ids
}

export interface ShortcutEntry {
  id: string
  acc: Accelerator
  scope: ShortcutScope
}

/** A key's scope is live in this workspace; in Combined Studio the side that has focus decides (default: video). */
export function scopeActive(scope: ShortcutScope, studio: WorkspaceMode, focus: 'video' | 'music' = 'video'): boolean {
  if (scope === 'piano') return false // Only the focused piano component handles these, never global dispatch.
  if (scope === 'global') return true
  return studio === 'combined' ? scope === focus : scope === studio
}

export function shortcutTable(list: readonly CommandDef[] = COMMANDS): ShortcutEntry[] {
  const out: ShortcutEntry[] = []
  for (const c of list) {
    if (c.local || NOT_DISPATCHED.has(c.id)) continue
    for (const text of [c.shortcut, ...(c.also ?? [])]) {
      const acc = text ? parseAccelerator(text) : null
      if (acc) out.push({ id: c.id, acc, scope: c.scope ?? 'global' })
    }
  }
  return out
}

const TABLE = shortcutTable()

/**
 * The command a key event runs, or null. `typing`: focus is in a text field, which keeps its own Edit keys (undo/redo).
 * `unlocked` must be true for everything: a locked or gated workspace dispatches nothing.
 * Scopes (SH-2): global keys work in every workspace; a workspace-scoped key works only in its workspace (`studio`, default video;
 * in Combined the `focus` side) and never while typing in a text field, so a bare key of a Piano Roll or the video trim cannot
 * collide with another workspace's or with typed text.
 */
export function commandForKey(
  ev: KeyEventLike,
  platform: AccPlatform,
  ctx: { typing: boolean; unlocked: boolean; studio?: WorkspaceMode; focus?: 'video' | 'music' },
  ids?: readonly string[],
  table: readonly ShortcutEntry[] = TABLE
): string | null {
  if (!ctx.unlocked) return null
  for (const e of table) {
    if (ids && !ids.includes(e.id)) continue
    if (!matchesEvent(e.acc, ev, platform)) continue
    if (e.scope !== 'global' && (ctx.typing || !scopeActive(e.scope, ctx.studio ?? 'video', ctx.focus))) continue
    if (ctx.typing && e.id.startsWith('edit.')) return null
    return e.id
  }
  return null
}

/**
 * Why this accelerator is reserved for the OS/window manager, or null when it may be bound.
 * Invalid text is also refused (same closed parse path as the registry).
 */
export function reservedAcceleratorReason(text: string, platform: AccPlatform): string | null {
  const acc = parseAccelerator(text)
  if (!acc) return 'That is not a valid key combination.'
  if (reservedIdsByPlatform[platform].has(acceleratorId(acc))) {
    return 'That key is reserved by the system and cannot be assigned.'
  }
  return null
}

/** Two scopes collide when they are equal or either is global (mirrors validateCommands / findConflicts). */
function scopesCollide(a: ShortcutScope, b: ShortcutScope): boolean {
  return a === b || a === 'global' || b === 'global'
}

/**
 * Why assigning `text` as the primary shortcut of `commandId` on an effective command list is refused, or null when OK.
 * Checks parseability, reserved/platform keys, then scope-aware collisions with every other binding on the list
 * (as if this command's primary were replaced by `text` and its `also` cleared for the trial).
 */
export function rebindProblem(
  text: string,
  platform: AccPlatform,
  list: readonly CommandDef[],
  commandId: string
): string | null {
  const reserved = reservedAcceleratorReason(text, platform)
  if (reserved) return reserved
  const nextAcc = parseAccelerator(text)!
  const nextId = acceleratorId(nextAcc)
  const target = list.find((c) => c.id === commandId)
  const targetScope: ShortcutScope = target?.scope ?? 'global'
  for (const c of list) {
    if (c.id === commandId) continue
    if (c.local && !c.scope) continue
    const scope = c.scope ?? 'global'
    if (!scopesCollide(scope, targetScope)) continue
    for (const other of [c.shortcut, ...(c.also ?? [])]) {
      if (!other) continue
      const acc = parseAccelerator(other)
      if (acc && acceleratorId(acc) === nextId) {
        return `That key conflicts with ${c.id}.`
      }
    }
  }
  return null
}

/**
 * Pop-out / detached window dispatch: same `commandForKey` path over the effective command list, limited to
 * `POPOUT_SHORTCUTS`. Callers pass the overlay-applied registry so remapped undo/redo/lock chords match the editor.
 */
export function popoutCommandForKey(
  ev: KeyEventLike,
  platform: AccPlatform,
  ctx: { typing: boolean; unlocked: boolean; studio?: WorkspaceMode; focus?: 'video' | 'music' },
  list: readonly CommandDef[]
): string | null {
  return commandForKey(ev, platform, ctx, POPOUT_SHORTCUTS, shortcutTable(list))
}
