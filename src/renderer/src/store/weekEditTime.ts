/**
 * Per-profile edit-time accumulator for the Home weekly summary.
 * Heartbeat from App while a project is open; never invents time offline.
 */
import { useSyncExternalStore } from 'react'
import { WEEK_MS, weekWindowStart } from '../../../shared/weekActivity'

const PREFIX = 'mm.weekEdit.'
const listeners = new Set<() => void>()
const bump = (): void => {
  for (const l of listeners) l()
}

type Bucket = { weekStart: number; ms: number }

function key(profile: string | null | undefined): string {
  return PREFIX + (profile?.trim() || '_')
}

function read(profile: string | null | undefined, now = Date.now()): Bucket {
  const start = weekWindowStart(now)
  try {
    const raw = localStorage.getItem(key(profile))
    if (!raw) return { weekStart: start, ms: 0 }
    const v: unknown = JSON.parse(raw)
    if (!v || typeof v !== 'object') return { weekStart: start, ms: 0 }
    const o = v as Record<string, unknown>
    const weekStart = typeof o.weekStart === 'number' && Number.isFinite(o.weekStart) ? o.weekStart : start
    const ms = typeof o.ms === 'number' && Number.isFinite(o.ms) ? Math.max(0, Math.floor(o.ms)) : 0
    // Rolling window: drop accumulator when the stored week start is older than a week.
    if (weekStart < start - WEEK_MS) return { weekStart: start, ms: 0 }
    if (weekStart < start) return { weekStart: start, ms: 0 }
    return { weekStart, ms }
  } catch {
    return { weekStart: start, ms: 0 }
  }
}

function write(profile: string | null | undefined, bucket: Bucket): void {
  try {
    localStorage.setItem(key(profile), JSON.stringify(bucket))
  } catch {
    /* quota */
  }
  bump()
}

/** Add real elapsed ms (call from a heartbeat while a project is open). */
export function recordEditMs(profile: string | null | undefined, deltaMs: number, now = Date.now()): number {
  if (!(deltaMs > 0) || !Number.isFinite(deltaMs)) return read(profile, now).ms
  const cur = read(profile, now)
  const next = { weekStart: weekWindowStart(now), ms: cur.ms + Math.floor(deltaMs) }
  write(profile, next)
  return next.ms
}

export function weekEditMs(profile: string | null | undefined, now = Date.now()): number {
  return read(profile, now).ms
}

export function useWeekEditMs(profile: string | null | undefined): number {
  const snap = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => localStorage.getItem(key(profile)) ?? ''
  )
  void snap
  return weekEditMs(profile)
}
