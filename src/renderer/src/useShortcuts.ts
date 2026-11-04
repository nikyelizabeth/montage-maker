import { useEffect } from 'react'
import { commandForKey } from '../../shared/shortcuts'
import type { AccPlatform } from '../../shared/accelerator'
import { runCommand } from './store/commands'

function platformOf(): AccPlatform {
  const p = typeof navigator === 'undefined' ? '' : navigator.platform
  return /mac/i.test(p) ? 'darwin' : /linux/i.test(p) ? 'linux' : 'win32'
}

/** The one global shortcut listener of the editor (replaces the three App.tsx key handlers). */
export function useShortcuts(isUnlocked: () => boolean): void {
  useEffect(() => {
    const platform = platformOf()
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement | null
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      const id = commandForKey(e, platform, { typing, unlocked: isUnlocked() })
      if (!id) return
      e.preventDefault()
      void runCommand(id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isUnlocked])
}
