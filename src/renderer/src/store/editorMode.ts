import { useSyncExternalStore } from 'react'

/**
 * Whether the editor is in Advanced Mode (spec §23), for controls deep in the tree (preview framing
 * and scene-layout editing) that only Advanced offers. The mode is an interface setting: switching it
 * never changes the project.
 */
let advanced = true
const listeners = new Set<() => void>()

export function setAdvancedMode(v: boolean): void {
  if (v === advanced) return
  advanced = v
  for (const l of listeners) l()
}

export const isAdvancedMode = (): boolean => advanced

export function useAdvancedMode(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => advanced
  )
}
