/**
 * Global shortcut dispatch (H2c), pure. Maps a keydown to a command id from the static registry; the renderer's
 * `useShortcuts` then runs the bound handler. Component-local keys (`local: true`) are never matched here.
 */
import { COMMANDS, type CommandDef, type ShortcutScope } from './commands'
import type { WorkspaceMode } from './workspaceMode'
import { matchesEvent, parseAccelerator, type AccPlatform, type Accelerator, type KeyEventLike } from './accelerator'

/** Registered with a global accelerator but handled where the owner lives (TopBar F2 knows whether renaming is allowed). */
export const NOT_DISPATCHED = new Set<string>(['file.rename'])

/** The subset a pop-out window may offer once it can forward to the editor (no project edits, no dialogs). */
export const POPOUT_SHORTCUTS: readonly string[] = ['edit.undo', 'edit.redo', 'security.lockNow']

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
