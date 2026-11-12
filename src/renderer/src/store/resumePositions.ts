/**
 * Per-profile resume positions for Home Continue / Today (UI prefs only).
 */
import { useSyncExternalStore } from 'react'
import { parseResumeMap, repairResumePosition, type ResumePosition } from '../../../shared/resumePosition'

const PREFIX = 'mm.resumePos.'
const listeners = new Set<() => void>()
const bump = (): void => {
  for (const l of listeners) l()
}

function key(profile: string | null | undefined): string {
  return PREFIX + (profile?.trim() || '_')
}

function readMap(profile: string | null | undefined): Record<string, ResumePosition> {
  try {
    return parseResumeMap(localStorage.getItem(key(profile)))
  } catch {
    return {}
  }
}

function writeMap(profile: string | null | undefined, map: Record<string, ResumePosition>): void {
  try {
    const entries = Object.entries(map).slice(0, 40)
    if (!entries.length) localStorage.removeItem(key(profile))
    else localStorage.setItem(key(profile), JSON.stringify(Object.fromEntries(entries)))
  } catch {
    /* quota */
  }
  bump()
}

export function rememberResumePosition(profile: string | null | undefined, pos: ResumePosition): void {
  const repaired = repairResumePosition(pos)
  if (!repaired) return
  const map = readMap(profile)
  map[repaired.file] = repaired
  writeMap(profile, map)
}

export function clearResumePosition(profile: string | null | undefined, file: string): void {
  const map = readMap(profile)
  if (!(file in map)) return
  delete map[file]
  writeMap(profile, map)
}

export function getResumePosition(profile: string | null | undefined, file: string | null | undefined): ResumePosition | null {
  if (!file) return null
  return readMap(profile)[file] ?? null
}

export function useResumePosition(profile: string | null | undefined, file: string | null | undefined): ResumePosition | null {
  const snap = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => localStorage.getItem(key(profile)) ?? ''
  )
  void snap
  return getResumePosition(profile, file)
}
