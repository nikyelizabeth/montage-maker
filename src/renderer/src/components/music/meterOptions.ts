import { useRef, useSyncExternalStore } from 'react'
import {
  DEFAULT_METER_BRIDGE,
  holdLevel,
  meterBars,
  releaseLevel,
  sanitizeMeterBridge,
  vuLevel,
  type MeterBridgeOptions
} from '../../../../shared/meterBridge'
import type { StripLevel } from '../../../../shared/trackMeters'

/**
 * Mixer meter-bridge options (a per-profile view preference, never part of the project) and the per-strip display state that
 * applies them to the live reports. Pre-fader metering is not reported by the engine yet, so `tap` stays post-fader.
 */
const KEY = 'mm.meterBridge'
export const PRE_FADER_METERS_AVAILABLE = false

let current: MeterBridgeOptions = load()
const listeners = new Set<() => void>()

function load(): MeterBridgeOptions {
  try {
    return sanitizeMeterBridge(JSON.parse(window.localStorage.getItem(KEY) ?? 'null'), PRE_FADER_METERS_AVAILABLE)
  } catch {
    return DEFAULT_METER_BRIDGE
  }
}

export function setMeterBridge(patch: Partial<MeterBridgeOptions>): void {
  current = sanitizeMeterBridge({ ...current, ...patch }, PRE_FADER_METERS_AVAILABLE)
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* view preference only */
  }
  for (const l of listeners) l()
}

export function useMeterBridge(): MeterBridgeOptions {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => current
  )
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
    const now = Date.now()
    const dt = m.at ? now - m.at : 0
    m.peakL = releaseLevel(m.peakL, lv.peakDbL, dt, opts.ballistics)
    m.peakR = releaseLevel(m.peakR, lv.peakDbR, dt, opts.ballistics)
    m.vu = vuLevel(m.vu, lv.rmsDb, dt || 100)
    m.avg = releaseLevel(m.avg, lv.rmsDb, dt, opts.ballistics)
    const top = Math.max(lv.peakDbL, lv.peakDbR)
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
