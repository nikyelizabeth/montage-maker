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
export function pruneMixerView(existing: readonly string[]): void {
  const next = pruneView(view, existing)
  if (next.hidden.length !== view.hidden.length || next.collapsed.length !== view.collapsed.length || next.folded.length !== view.folded.length) set(next)
}
