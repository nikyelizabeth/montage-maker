import { useEffect } from 'react'
import type { AccPlatform } from '../../shared/accelerator'
import { isCommandId } from '../../shared/commands'
import type { WorkspaceMode } from '../../shared/workspaceMode'
import { runCommand } from './store/commands'
import { effectiveCommands, globalCommandForKey } from './store/keymap'

function platformOf(): AccPlatform {
  const p = typeof navigator === 'undefined' ? '' : navigator.platform
  return /mac/i.test(p) ? 'darwin' : /linux/i.test(p) ? 'linux' : 'win32'
}

/** The one global shortcut listener of the editor (replaces the three App.tsx key handlers). */
export function useShortcuts(isUnlocked: () => boolean, getStudio: () => WorkspaceMode = () => 'video'): void {
  useEffect(() => {
    const platform = platformOf()
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement | null
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      const id = globalCommandForKey(e, platform, { typing, unlocked: isUnlocked(), studio: getStudio() }, effectiveCommands())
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
  }, [isUnlocked, getStudio])
}
