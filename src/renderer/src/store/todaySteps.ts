/**
 * Cached Home Today next-steps per profile (UX-home-today-card).
 * Written when a project is opened or saved; never invents steps for unread projects.
 */
import { useSyncExternalStore } from 'react'
import type { NextStepFocus, NextStepKind } from '../../../shared/projectNextStep'

export interface TodayStepEntry {
  file: string
  name: string
  label: string
  kind: NextStepKind
  focus?: NextStepFocus
  /** When this summary was last derived from real project state. */
  at: number
}

const PREFIX = 'mm.todaySteps.'
const listeners = new Set<() => void>()
const bump = (): void => {
  for (const l of listeners) l()
}

function key(profile: string | null | undefined): string {
  return PREFIX + (profile?.trim() || '_')
}

function read(profile: string | null | undefined): TodayStepEntry[] {
  try {
    const raw = localStorage.getItem(key(profile))
    if (!raw) return []
    const v: unknown = JSON.parse(raw)
    if (!Array.isArray(v)) return []
    const out: TodayStepEntry[] = []
    const seen = new Set<string>()
    for (const x of v) {
      if (!x || typeof x !== 'object') continue
      const o = x as Record<string, unknown>
      const file = typeof o.file === 'string' ? o.file : ''
      const name = typeof o.name === 'string' ? o.name : ''
      const label = typeof o.label === 'string' ? o.label : ''
      const kind = typeof o.kind === 'string' ? (o.kind as NextStepKind) : 'up-to-date'
      if (!file || !label || seen.has(file)) continue
      seen.add(file)
      const at = typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0
      const focus = o.focus && typeof o.focus === 'object' ? (o.focus as NextStepFocus) : undefined
      out.push({ file, name: name || file, label, kind, focus, at })
    }
    return out
  } catch {
    return []
  }
}

function write(profile: string | null | undefined, rows: TodayStepEntry[]): void {
  try {
    localStorage.setItem(key(profile), JSON.stringify(rows.slice(0, 24)))
  } catch {
    /* quota */
  }
  bump()
}

/** Upsert one project's real next-step (call after open/save with a derived summary). */
export function rememberTodayStep(profile: string | null | undefined, entry: Omit<TodayStepEntry, 'at'> & { at?: number }): void {
  if (!entry.file || !entry.label) return
  const prev = read(profile).filter((r) => r.file !== entry.file)
  write(profile, [{ ...entry, at: entry.at ?? Date.now() }, ...prev])
}

export function clearTodayStep(profile: string | null | undefined, file: string): void {
  write(
    profile,
    read(profile).filter((r) => r.file !== file)
  )
}

export function listTodaySteps(profile: string | null | undefined): TodayStepEntry[] {
  return read(profile)
}

/**
 * Rows for the Today card: prefer live open-project summary, then cached recent entries
 * that match the current recent/open set. Never fabricates a step for an unread file.
 */
export function todayRowsFor(
  profile: string | null | undefined,
  recent: readonly string[],
  live: TodayStepEntry | null
): TodayStepEntry[] {
  const cached = read(profile)
  const byFile = new Map(cached.map((r) => [r.file, r]))
  if (live?.file) byFile.set(live.file, live)
  const order: string[] = []
  const seen = new Set<string>()
  if (live?.file) {
    order.push(live.file)
    seen.add(live.file)
  }
  for (const f of recent) {
    if (!f || seen.has(f) || !byFile.has(f)) continue
    order.push(f)
    seen.add(f)
    if (order.length >= 8) break
  }
  return order.map((f) => byFile.get(f)!).filter(Boolean)
}

export function useTodaySteps(profile: string | null | undefined, recent: readonly string[], live: TodayStepEntry | null): TodayStepEntry[] {
  const snap = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => localStorage.getItem(key(profile)) ?? ''
  )
  void snap
  return todayRowsFor(profile, recent, live)
}
