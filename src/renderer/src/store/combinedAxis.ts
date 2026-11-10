import { useSyncExternalStore } from 'react'
import type { AxisStore, TimeAxis } from '../../../shared/studioFramework/time'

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

/**
 * B2 (ADR-001 §3, audit §6): the shared axis seen through the framework's `TimeAxis` contract, in seconds. A view of `s`
 * (default: the current state), no state of its own: toPx(t) = t·pps − scrollX, exactly what the Music Video playhead and
 * lanes compute. `pps` is 0 until the video timeline has published one. zoomAround/fit write the same `zoom`/`scrollX`
 * fields the music side writes today.
 */
export function combinedTimeAxis(s: CombinedAxisState = current): TimeAxis {
  const pps = s.pps ?? 0
  const scrollX = s.scrollX
  return {
    unit: 'seconds',
    pps,
    scrollX,
    toPx: (t) => t * pps - scrollX,
    fromPx: (px) => (pps > 0 ? (px + scrollX) / pps : 0),
    zoomAround(anchorPx, factor) {
      if (!(pps > 0) || !(factor > 0)) return
      patchCombinedAxis({ zoom: pps * factor, scrollX: Math.max(0, (anchorPx + scrollX) * factor - anchorPx) })
    },
    fit(duration, widthPx) {
      if (duration > 0 && widthPx > 0) patchCombinedAxis({ zoom: widthPx / duration, scrollX: 0 })
    }
  }
}

let axisFor: CombinedAxisState | null = null
let axisCached: TimeAxis | null = null

/** The combined axis as a framework `AxisStore` (same listeners, same state). `get()` is stable while the state is unchanged. */
export const combinedAxisStore: AxisStore = {
  get() {
    if (axisFor !== current || !axisCached) {
      axisFor = current
      axisCached = combinedTimeAxis(current)
    }
    return axisCached
  },
  subscribe,
  patch(p) {
    patchCombinedAxis({ ...(p.pps !== undefined ? { zoom: p.pps } : {}), ...(p.scrollX !== undefined ? { scrollX: p.scrollX } : {}) })
  }
}
