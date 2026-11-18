/**
 * Binds the Music Video assist commands (REVIEW-1.6.15 M4; ids `combined.assist*`, `combined.hitsApply`, `combined.takes*`,
 * `combined.angleOne..Nine` in shared/commands.ts) to the component that owns their state, while it is mounted and `active`. The registry calls the
 * same functions the bar buttons call. The latest closures are read through a ref, so the binding is made once and never
 * re-registered on each render. Unbound commands show in Ctrl K as "Not available right now".
 */
import { useEffect, useRef } from 'react'
import { registerCommands, type CommandBinding } from '../../store/commands'

export interface MvBinding {
  run: () => void
  /** Toggles: the on/off state shown in Ctrl K. */
  checked?: () => boolean
}

export function useMvCommands(active: boolean, bindings: Record<string, MvBinding>): void {
  const ref = useRef(bindings)
  ref.current = bindings
  const ids = Object.keys(bindings).join('\n')
  const toggles = Object.keys(bindings).filter((id) => bindings[id]!.checked).join('\n')
  useEffect(() => {
    if (!active) return
    const map: Record<string, CommandBinding> = {}
    const toggle = new Set(toggles.split('\n'))
    for (const id of ids.split('\n')) {
      map[id] = { run: () => ref.current[id]?.run(), ...(toggle.has(id) ? { checked: () => ref.current[id]?.checked?.() ?? false } : {}) }
    }
    return registerCommands(map)
  }, [active, ids, toggles])
}
