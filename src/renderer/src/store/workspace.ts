import { useSyncExternalStore } from 'react'
import type { PanelId } from '../../../shared/workspace'

/** Which panels are in windows of their own (main tells the editor; D3.4). */
let detached: readonly PanelId[] = []
const listeners = new Set<() => void>()

export function startWorkspaceState(): () => void {
  const set = (p: string[]): void => {
    detached = p as PanelId[]
    for (const l of listeners) l()
  }
  void window.api.workspace.state().then(set)
  return window.api.workspace.onState(set)
}

export function useDetached(): readonly PanelId[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => detached
  )
}
