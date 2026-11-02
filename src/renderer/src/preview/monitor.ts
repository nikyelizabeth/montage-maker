import { MONITOR_MIN_DB } from '../../../shared/types'

export { MONITOR_MIN_DB }

/**
 * How loud the preview plays on this computer. A listening setting kept in the UI preferences: it
 * is applied after the mix and its meters, and is never part of a project or an export.
 */
export interface Monitor {
  db: number
  mute: boolean
}

let current: Monitor = { db: 0, mute: false }
const listeners = new Set<(m: Monitor) => void>()

export const getMonitor = (): Monitor => current

/** In a pop-out window a change is sent on to the editor, which plays the sound (D3.6). */
let router: ((m: Monitor) => void) | null = null
export function setMonitorRouter(fn: ((m: Monitor) => void) | null): void {
  router = fn
}

export function setMonitor(m: Monitor): void {
  const next = { db: Math.max(MONITOR_MIN_DB, Math.min(0, m.db)), mute: !!m.mute }
  if (next.db === current.db && next.mute === current.mute) return
  current = next
  for (const l of listeners) l(current)
  router?.(current)
}

export function onMonitor(l: (m: Monitor) => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Linear gain of the monitor (0 when muted). */
export const monitorGain = (m: Monitor): number => (m.mute || m.db <= MONITOR_MIN_DB ? 0 : Math.pow(10, m.db / 20))
