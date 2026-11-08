import { useSyncExternalStore } from 'react'
import { DEFAULT_MIXER_VIEW, pruneView, setFaderHeight, showAll, toggleCollapsed, toggleFolded, toggleHidden, type MixerView } from '../../../shared/mixerView'

/** MX-1c: mixer view state (narrow/wide, hidden strips, collapsed folders). Not part of the project. */
let view: MixerView = DEFAULT_MIXER_VIEW
const listeners = new Set<() => void>()
const set = (v: MixerView): void => {
  view = v
  for (const l of listeners) l()
}

export function useMixerView(): MixerView {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => view)
}

export const setMixerWide = (wide: boolean): void => set({ ...view, wide })
export const toggleStripHidden = (id: string): void => set(toggleHidden(view, id))
export const toggleFolderCollapsed = (id: string): void => set(toggleCollapsed(view, id))
export const showAllStrips = (): void => set(showAll(view))
export const setMixerFaderHeight = (px: number): void => set(setFaderHeight(view, px))
export const toggleStripFolded = (id: string): void => set(toggleFolded(view, id))

/** MX-1b2: fader top, +6 dB (default) or +12 dB. A view preference: the fader travel changes, never a stored level. */
let faderTop: 6 | 12 = 6
const topListeners = new Set<() => void>()
export function useFaderTop(): 6 | 12 {
  return useSyncExternalStore((cb) => { topListeners.add(cb); return () => topListeners.delete(cb) }, () => faderTop)
}
export const setFaderTop = (top: 6 | 12): void => {
  faderTop = top
  for (const l of topListeners) l()
}

/** MX-1b2: strips pinned to the left edge of the scrolling strips. UI state only: not saved with the project, gone at restart. */
let pinned: readonly string[] = []
const pinListeners = new Set<() => void>()
const setPinned = (p: readonly string[]): void => {
  pinned = p
  for (const l of pinListeners) l()
}
export function usePinnedStrips(): readonly string[] {
  return useSyncExternalStore((cb) => { pinListeners.add(cb); return () => pinListeners.delete(cb) }, () => pinned)
}
export const toggleStripPinned = (id: string): void => setPinned(pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id])

export function pruneMixerView(existing: readonly string[]): void {
  const keep = new Set(existing)
  if (pinned.some((x) => !keep.has(x))) setPinned(pinned.filter((x) => keep.has(x)))
  const next = pruneView(view, existing)
  if (next.hidden.length !== view.hidden.length || next.collapsed.length !== view.collapsed.length || next.folded.length !== view.folded.length) set(next)
}
