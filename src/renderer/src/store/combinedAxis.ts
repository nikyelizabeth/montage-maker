import { useSyncExternalStore } from 'react'

/**
 * Combined Studio shared time axis: the video timeline and the music arrangement show the same seconds at the same x,
 * so they publish/read one zoom (px per second) and one horizontal scroll here. UI state only; nothing is saved to the
 * project and the store is only written while a Combined Studio is mounted (`active`).
 */
export type CombinedAxisState = {
  active: boolean
  /** Effective px per second, published by the video timeline (it knows the fit zoom). */
  pps: number | null
  /** A zoom the music side asked for (null = none); the video timeline adopts it. */
  zoom: number | null
  scrollX: number
}

let current: CombinedAxisState = { active: false, pps: null, zoom: null, scrollX: 0 }
const listeners = new Set<() => void>()

export const getCombinedAxis = (): CombinedAxisState => current

export function patchCombinedAxis(patch: Partial<CombinedAxisState>): void {
  const next = { ...current, ...patch }
  if (next.active === current.active && next.pps === current.pps && next.zoom === current.zoom && next.scrollX === current.scrollX) return
  current = next
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export const useCombinedAxis = (): CombinedAxisState => useSyncExternalStore(subscribe, getCombinedAxis)
