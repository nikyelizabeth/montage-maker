import { useEffect, useSyncExternalStore } from 'react'
import {
  classifyDropout, pushDropout, validPerfReport, type DropoutEntry, type PerfReport, type PluginLate,
} from '../../../shared/music/perfDiagnostics'
import { allSlotRuntime, type SlotRuntime } from './plugins'

/**
 * DAW-E6c: performance panel figures in the editor window (main's `audio:perf` notices: graph track ids and numbers only) and
 * the dropout log. Runtime only, never stored in the project. Main asks the engine only while the panel says it is open, so
 * the log covers the time the panel was open (newest first, at most 200 entries; cleared with the project or by the user).
 */
export interface PerfState { report: PerfReport | null; log: DropoutEntry[] }

let state: PerfState = { report: null, log: [] }
let prevPlugins: PluginLate[] = []
const listeners = new Set<() => void>()
let names: (id: string) => string | undefined = () => undefined

const emit = (): void => listeners.forEach((l) => l())

/** The hosted slots' late-block counters and CPU, as the classifier wants them. */
export function pluginLates(rt: ReadonlyMap<string, SlotRuntime>): PluginLate[] {
  const out: PluginLate[] = []
  for (const s of rt.values()) if (s.metrics) out.push({ track: s.chain, slotId: s.slotId, name: s.pluginName, hostLate: s.metrics.hostLate, cpu: s.metrics.cpu })
  return out
}

/** Applies one notice (exported for tests). Returns the new log entry when this report showed a dropout, else null. */
export function applyPerfNotice(raw: unknown, plugins: PluginLate[] = pluginLates(allSlotRuntime()), now = Date.now()): DropoutEntry | null {
  const r = validPerfReport(raw)
  if (!r) return null
  const prev = state.report
  let entry: DropoutEntry | null = null
  // a counter that went backwards = a new service (restart): start comparing from this report
  if (prev && r.xruns >= prev.xruns && r.callbackOverruns >= prev.callbackOverruns) {
    const map = new Map<string, string>()
    for (const n of r.nodes) { const v = names(n.track); if (v) map.set(n.track, v) }
    for (const p of plugins) { const v = names(p.track); if (v) map.set(p.track, v) }
    entry = classifyDropout(prev, r, prevPlugins, plugins, map, now)
  }
  prevPlugins = plugins
  state = { report: r, log: entry ? pushDropout(state.log, entry) : state.log }
  emit()
  return entry
}

export const getPerf = (): PerfState => state

/** Empties the dropout log (the panel's Clear button). */
export function clearDropouts(): void {
  state = { ...state, log: [] }
  emit()
}

/** Clears everything (project change, tests). */
export function resetPerf(): void {
  state = { report: null, log: [] }
  prevPlugins = []
  emit()
}

/** Track names for log texts (the panel sets it from the open project; ids never leave the window as names). */
export function setPerfNames(fn: (id: string) => string | undefined): void { names = fn }

// In-app checks feed notices through the same validator + classifier the engine's notices take (layout of a busy log); like
// __mmSel, it only reaches this window's runtime figures, never the project or the engine.
if (typeof window !== 'undefined') (window as unknown as { __mmPerf?: unknown }).__mmPerf = { apply: (raw: unknown) => applyPerfNotice(raw), get: getPerf }

let started = false
function start(): void {
  if (started || typeof window === 'undefined' || typeof window.api?.audio?.playback?.onPerf !== 'function') return
  started = true
  window.api.audio.playback.onPerf((raw) => { applyPerfNotice(raw) })
}

/** Latest figures + log; while mounted with `watch` the panel counts as open (main asks the engine at 2 Hz). */
export function usePerf(watch: boolean): PerfState {
  useEffect(() => {
    if (!watch || typeof window === 'undefined' || typeof window.api?.audio?.playback?.watchPerf !== 'function') return
    start()
    // a fresh open compares against fresh figures (no stale counters from an earlier open)
    state = { ...state, report: null }
    prevPlugins = []
    emit()
    void window.api.audio.playback.watchPerf(true).catch(() => undefined)
    return () => { void window.api.audio.playback.watchPerf(false).catch(() => undefined) }
  }, [watch])
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
}
