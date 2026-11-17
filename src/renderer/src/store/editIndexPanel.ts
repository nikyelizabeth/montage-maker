/**
 * Open state for the Edit index panel (CE-edit-index). Session UI only — not project or undo.
 */
import { useSyncExternalStore } from 'react'

let open = false
const listeners = new Set<() => void>()

export function setEditIndexOpen(v: boolean): void {
  if (v === open) return
  open = v
  for (const l of listeners) l()
}

export function useEditIndexOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => open
  )
}

if (typeof window !== 'undefined') {
  ;(window as unknown as { __mmEditIndex?: unknown }).__mmEditIndex = {
    open: () => setEditIndexOpen(true),
    close: () => setEditIndexOpen(false),
    isOpen: () => open
  }
}
