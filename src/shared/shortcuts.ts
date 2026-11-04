/**
 * Global shortcut dispatch (H2c), pure. Maps a keydown to a command id from the static registry; the renderer's
 * `useShortcuts` then runs the bound handler. Component-local keys (`local: true`) are never matched here.
 */
import { COMMANDS, type CommandDef } from './commands'
import { matchesEvent, parseAccelerator, type AccPlatform, type Accelerator, type KeyEventLike } from './accelerator'

/** Registered with a global accelerator but handled where the owner lives (TopBar F2 knows whether renaming is allowed). */
export const NOT_DISPATCHED = new Set<string>(['file.rename'])

/** The subset a pop-out window may offer once it can forward to the editor (no project edits, no dialogs). */
export const POPOUT_SHORTCUTS: readonly string[] = ['edit.undo', 'edit.redo', 'security.lockNow']

export interface ShortcutEntry {
  id: string
  acc: Accelerator
}

export function shortcutTable(list: readonly CommandDef[] = COMMANDS): ShortcutEntry[] {
  const out: ShortcutEntry[] = []
  for (const c of list) {
    if (c.local || NOT_DISPATCHED.has(c.id)) continue
    for (const text of [c.shortcut, ...(c.also ?? [])]) {
      const acc = text ? parseAccelerator(text) : null
      if (acc) out.push({ id: c.id, acc })
    }
  }
  return out
}

const TABLE = shortcutTable()

/**
 * The command a key event runs, or null. `typing`: focus is in a text field, which keeps its own Edit keys (undo/redo).
 * `unlocked` must be true for everything: a locked or gated workspace dispatches nothing.
 */
export function commandForKey(
  ev: KeyEventLike,
  platform: AccPlatform,
  ctx: { typing: boolean; unlocked: boolean },
  ids?: readonly string[],
  table: readonly ShortcutEntry[] = TABLE
): string | null {
  if (!ctx.unlocked) return null
  for (const e of table) {
    if (ids && !ids.includes(e.id)) continue
    if (!matchesEvent(e.acc, ev, platform)) continue
    if (ctx.typing && e.id.startsWith('edit.')) return null
    return e.id
  }
  return null
}
