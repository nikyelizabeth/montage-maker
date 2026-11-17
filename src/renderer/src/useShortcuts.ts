import { useEffect } from 'react'
import type { AccPlatform } from '../../shared/accelerator'
import { isCommandId, type CommandDef } from '../../shared/commands'
import { commandForKey, POPOUT_SHORTCUTS, popoutCommandForKey, shortcutTable } from '../../shared/shortcuts'
import type { WorkspaceMode } from '../../shared/workspaceMode'
import { runCommand } from './store/commands'
import { effectiveCommands, globalCommandForKey } from './store/keymap'

function platformOf(): AccPlatform {
  const p = typeof navigator === 'undefined' ? '' : navigator.platform
  return /mac/i.test(p) ? 'darwin' : /linux/i.test(p) ? 'linux' : 'win32'
}

/**
 * True when a focused `role="slider"` (or a control inside one) already handled this key: its own keydown called preventDefault
 * and no Ctrl/Alt/Meta is held. Such keys (arrows, Home, End, Page keys, Shift+arrow fine steps) belong to the slider, so the
 * global shortcuts (e.g. the music locate arrows) must not also run. Sliders that ignore a key leave it to the shortcuts as before.
 */
export function sliderHandledKey(e: Pick<KeyboardEvent, 'defaultPrevented' | 'ctrlKey' | 'altKey' | 'metaKey' | 'target'>): boolean {
  if (!e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return false
  const el = e.target as { closest?: (sel: string) => unknown } | null
  return !!el && typeof el.closest === 'function' && el.closest('[role="slider"]') != null
}

export type UseShortcutsOpts = {
  /** Limit dispatch to these command ids (e.g. `POPOUT_SHORTCUTS`). */
  ids?: readonly string[]
  /** Effective command list (registry + overlay). Defaults to `effectiveCommands()`. */
  list?: () => readonly CommandDef[]
}

/**
 * The one global shortcut listener of the editor (replaces the three App.tsx key handlers).
 * Pop-outs pass `{ ids: POPOUT_SHORTCUTS, list: effectiveCommands }` so remapped undo/redo/lock
 * chords share the same table via `popoutCommandForKey` (no second listener).
 */
export function useShortcuts(
  isUnlocked: () => boolean,
  getStudio: () => WorkspaceMode = () => 'video',
  opts: UseShortcutsOpts = {}
): void {
  const { ids, list } = opts
  useEffect(() => {
    const platform = platformOf()
    const onKey = (e: KeyboardEvent): void => {
      if (sliderHandledKey(e)) return
      const el = e.target as HTMLElement | null
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      const ctx = { typing, unlocked: isUnlocked(), studio: getStudio() }
      const cmds = list ? list() : effectiveCommands()
      const id =
        ids === POPOUT_SHORTCUTS
          ? popoutCommandForKey(e, platform, ctx, cmds)
          : ids
            ? commandForKey(e, platform, ctx, ids, shortcutTable(cmds))
            : globalCommandForKey(e, platform, ctx, cmds)
      if (!id) return
      e.preventDefault()
      void runCommand(id)
    }
    window.addEventListener('keydown', onKey)
    // macOS native menu (H4b): same closed list and lock rule as a key press.
    const offMenu = window.api.window.onMenuCommand((id) => {
      if (isCommandId(id) && isUnlocked()) void runCommand(id)
    })
    return () => {
      window.removeEventListener('keydown', onKey)
      offMenu()
    }
  }, [isUnlocked, getStudio, ids, list])
}
