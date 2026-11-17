import { useRef, useSyncExternalStore } from 'react'
import {
  DEFAULT_METER_BRIDGE,
  holdLevel,
  meterBars,
  releaseLevel,
  sanitizeMeterBridge,
  tapLevel,
  vuLevel,
  type MeterBridgeOptions
} from '../../../../shared/meterBridge'
import type { StripLevel } from '../../../../shared/trackMeters'

/**
 * Mixer meter-bridge options (a per-profile view preference, never part of the project) and the per-strip display state that
 * applies them to the live reports.
 *
 * Pre-fader capability is learned from the reports themselves: the Pre-fader switch is enabled once any strip has received a
 * report with pre-fader levels (remembered per profile, since the bundled service does not change between runs). The stored
 * tap is kept as chosen; a strip whose report has no pre levels shows post-fader (tapLevel), so nothing is ever invented.
 */
const KEY = 'mm.meterBridge'
const PRE_KEY = 'mm.meterBridge.preFader'

let current: MeterBridgeOptions = load()
let preAvailable = loadPre()
const listeners = new Set<() => void>()

function load(): MeterBridgeOptions {
  try {
    return sanitizeMeterBridge(JSON.parse(window.localStorage.getItem(KEY) ?? 'null'), true)
  } catch {
    return DEFAULT_METER_BRIDGE
  }
}

function loadPre(): boolean {
  try {
    return window.localStorage.getItem(PRE_KEY) === '1'
  } catch {
    return false
  }
}

function notify(): void {
  for (const l of listeners) l()
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

/** A strip received a report carrying pre-fader levels: the engine meters pre-fader. */
function notePreFaderReported(): void {
  if (preAvailable) return
  preAvailable = true
  try {
    window.localStorage.setItem(PRE_KEY, '1')
  } catch {
    /* view preference only */
  }
  // Deferred: this runs while a strip renders, and listeners re-render other components.
  queueMicrotask(notify)
}

/** Whether the audio engine has reported pre-fader levels (enables the Pre-fader switch). */
export function usePreFaderAvailable(): boolean {
  return useSyncExternalStore(subscribe, () => preAvailable)
}

export function setMeterBridge(patch: Partial<MeterBridgeOptions>): void {
  current = sanitizeMeterBridge({ ...current, ...patch }, preAvailable)
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* view preference only */
  }
  notify()
}

export function useMeterBridge(): MeterBridgeOptions {
  return useSyncExternalStore(subscribe, () => current)
}

/** What a strip draws: peak bars (dBFS), one average bar (dBFS; RMS, VU-style or K base) and the hold line, after ballistics. */
export interface BridgeLevel {
  peakDbL: number
  peakDbR: number
  avgDb: number
  holdDb: number
  showPeak: boolean
  average: 'rms' | 'vu' | 'k' | null
}

interface Mem { lv: StripLevel | null; at: number; peakL: number; peakR: number; avg: number; vu: number; hold: { db: number; at: number } }

/**
 * Applies the options to a strip's reports. Each new report object advances the state once (ballistics need the time between
 * reports); re-renders without a new report keep the same values. A reset of the clip latch also clears the hold line.
 */
export function useBridgeLevel(lv: StripLevel, opts: MeterBridgeOptions): BridgeLevel {
  const mem = useRef<Mem>({ lv: null, at: 0, peakL: -Infinity, peakR: -Infinity, avg: -Infinity, vu: -Infinity, hold: { db: -Infinity, at: 0 } })
  const m = mem.current
  if (m.lv !== lv) {
    if (lv.pre) notePreFaderReported()
    const now = Date.now()
    const dt = m.at ? now - m.at : 0
    const t = tapLevel(lv, opts.tap)
    m.peakL = releaseLevel(m.peakL, t.peakDbL, dt, opts.ballistics)
    m.peakR = releaseLevel(m.peakR, t.peakDbR, dt, opts.ballistics)
    m.vu = vuLevel(m.vu, t.rmsDb, dt || 100)
    m.avg = releaseLevel(m.avg, t.rmsDb, dt, opts.ballistics)
    const top = Math.max(t.peakDbL, t.peakDbR)
    const cleared = lv.maxDb === -Infinity && m.lv !== null && m.lv.maxDb > -Infinity
    m.hold = holdLevel(cleared ? { db: -Infinity, at: now } : m.hold, top, now, opts.hold)
    m.lv = lv
    m.at = now
  }
  const bars = meterBars(opts.mode)
  return {
    peakDbL: m.peakL,
    peakDbR: m.peakR,
    avgDb: bars.average === 'vu' ? m.vu : m.avg,
    holdDb: m.hold.db,
    showPeak: bars.peak,
    average: bars.average
  }
}
