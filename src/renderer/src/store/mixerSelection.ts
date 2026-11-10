import { useSyncExternalStore } from 'react'

/**
 * MX-1b: which mixer strips are selected for a multi-strip fader move. Selection is view state only: it is never saved with the
 * project and never creates a group (a group is a real track of the mix). Ids of removed tracks are simply ignored.
 */
let selected: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()

const emit = (): void => {
  for (const l of listeners) l()
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useMixerSelection(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, () => selected)
}

/**
 * Click (or Enter/Space) on a strip name: a plain pick selects only that strip; with Ctrl/Cmd/Shift the strip is added or
 * removed. Picking the only selected strip again clears the selection.
 */
export function pickStrip(id: string, additive: boolean): void {
  const next = new Set(additive ? selected : [])
  if (additive && next.has(id)) next.delete(id)
  else if (!additive && selected.has(id) && selected.size === 1) next.clear()
  else next.add(id)
  selected = next
  emit()
}

/** Non-reactive read for command handlers. */
export function pickedStrips(): ReadonlySet<string> {
  return selected
}

export function clearStripSelection(): void {
  if (selected.size === 0) return
  selected = new Set()
  emit()
}
