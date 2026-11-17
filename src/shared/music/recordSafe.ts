/**
 * Record-safe and record-on-signal (1.6.14). Pure TypeScript, Electron-free, never on the RT thread.
 *
 * Record-safe: a per-track lock that refuses arming (and therefore capture) while set.
 * Record-on-signal: when armed with this mode, capture starts only after the input crosses a
 * threshold; a pre-roll buffer keeps the attack. The control plane plans the keep-from sample;
 * the native recorder must honour the window (lane A follow-up if the service does not yet).
 *
 * Neutral names only. Patent-safe form: threshold-triggered record with pre-roll (pre-2010 DAW).
 */
import { canArm, type ArmCheck } from './recording'

/** Labs gate id (LABS_FLAGS row; default off). */
export const RECORD_SAFE_LABS_ID = 'labs.recordSafe' as const

export const RECORD_SAFE_UNDO_LABEL = 'Change record-safe'
export const RECORD_ON_SIGNAL_UNDO_LABEL = 'Change record-on-signal'

/** Threshold floor/ceiling (dBFS). */
export const MIN_SIGNAL_THRESHOLD_DB = -96
export const MAX_SIGNAL_THRESHOLD_DB = 0
export const DEFAULT_SIGNAL_THRESHOLD_DB = -24

/** Pre-roll buffer caps (samples). Default ~100 ms at 48 kHz. */
export const MAX_SIGNAL_PREROLL_SAMPLES = 480_000
export const DEFAULT_SIGNAL_PREROLL_SAMPLES = 4800

export interface RecordOnSignalSettings {
  /** When true, an armed track waits for the threshold before keeping audio. */
  enabled: boolean
  /** Input level (dBFS) that starts capture. */
  thresholdDb: number
  /** Samples kept before the trigger so the attack is not cut. */
  preRollSamples: number
}

export const DEFAULT_RECORD_ON_SIGNAL: RecordOnSignalSettings = {
  enabled: false,
  thresholdDb: DEFAULT_SIGNAL_THRESHOLD_DB,
  preRollSamples: DEFAULT_SIGNAL_PREROLL_SAMPLES
}

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n)

function clampDb(db: number): number {
  if (!Number.isFinite(db)) return DEFAULT_SIGNAL_THRESHOLD_DB
  return Math.min(MAX_SIGNAL_THRESHOLD_DB, Math.max(MIN_SIGNAL_THRESHOLD_DB, db))
}

export function thresholdDbToLinear(db: number): number {
  return Math.pow(10, clampDb(db) / 20)
}

/** Sanitize raw settings (unknown JSON / UI). Never throws. */
export function sanitizeRecordOnSignal(raw: unknown): RecordOnSignalSettings {
  const d = DEFAULT_RECORD_ON_SIGNAL
  if (typeof raw !== 'object' || raw === null) return { ...d }
  const o = raw as Record<string, unknown>
  const thresholdDb =
    typeof o.thresholdDb === 'number' && Number.isFinite(o.thresholdDb) ? clampDb(o.thresholdDb) : d.thresholdDb
  const preRollSamples =
    isInt(o.preRollSamples) && o.preRollSamples >= 0
      ? Math.min(o.preRollSamples, MAX_SIGNAL_PREROLL_SAMPLES)
      : d.preRollSamples
  return {
    enabled: o.enabled === true,
    thresholdDb,
    preRollSamples
  }
}

/** Reason why stored settings are invalid, or null. Absent / null is fine (feature unused). */
export function recordOnSignalProblem(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) return 'record-on-signal must be an object'
  const o = raw as Record<string, unknown>
  if (typeof o.enabled !== 'boolean') return 'record-on-signal enabled must be true or false'
  if (typeof o.thresholdDb !== 'number' || !Number.isFinite(o.thresholdDb) || o.thresholdDb < MIN_SIGNAL_THRESHOLD_DB || o.thresholdDb > MAX_SIGNAL_THRESHOLD_DB) {
    return `record-on-signal threshold must be ${MIN_SIGNAL_THRESHOLD_DB}..${MAX_SIGNAL_THRESHOLD_DB} dB`
  }
  if (!isInt(o.preRollSamples) || o.preRollSamples < 0 || o.preRollSamples > MAX_SIGNAL_PREROLL_SAMPLES) {
    return `record-on-signal pre-roll must be 0..${MAX_SIGNAL_PREROLL_SAMPLES} samples`
  }
  return null
}

/**
 * Arm check that also honours record-safe. When `recordSafe` is true the track cannot be armed
 * (capture stays off). Does not touch the audio thread.
 */
export function canArmRecordSafe(t: {
  hasInput: boolean
  deviceOpen: boolean
  recordSafe?: boolean
  /** Inactive tracks (1.6.14) are not loaded, so there is nothing to record into. */
  inactive?: boolean
}): ArmCheck {
  if (t.inactive === true) return { ok: false, reason: 'inactive' }
  if (t.recordSafe === true) return { ok: false, reason: 'record-safe' }
  return canArm(t)
}

/** UI reason text for a failed arm (record-safe aware). */
export function armSafeReasonLabel(reason: string | null): string | null {
  if (reason === 'inactive') return 'Make the track active to record.'
  if (reason === 'record-safe') return 'Record-safe is on for this track. Turn it off before arming.'
  if (reason === 'no device') return 'No audio input is open. Choose an input in device setup.'
  if (reason === 'no input assigned') return 'No input is set up for this track. Use Set up inputs under the mixer.'
  return reason
}

export interface SignalTriggerResult {
  /** First sample index where |x| >= threshold. */
  triggerAt: number
  /** First sample to keep (triggerAt − preRoll, floored at 0). */
  keepFrom: number
}

/**
 * Find where a mono (or already-mixed) input crosses the threshold and where the kept
 * region should start after applying pre-roll. Returns null when the threshold is never met.
 * Pure; does not mutate `samples`.
 */
export function findSignalTrigger(
  samples: ArrayLike<number>,
  thresholdDb: number,
  preRollSamples: number
): SignalTriggerResult | null {
  const thr = thresholdDbToLinear(thresholdDb)
  const pre =
    isInt(preRollSamples) && preRollSamples >= 0 ? Math.min(preRollSamples, MAX_SIGNAL_PREROLL_SAMPLES) : DEFAULT_SIGNAL_PREROLL_SAMPLES
  const n = samples.length
  for (let i = 0; i < n; i++) {
    const v = samples[i]!
    if (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) >= thr) {
      return { triggerAt: i, keepFrom: Math.max(0, i - pre) }
    }
  }
  return null
}

/**
 * Peak of interleaved or planar first channel for a short meter peek (control plane only).
 * Returns linear 0..1 peak.
 */
export function peakLinear(samples: ArrayLike<number>): number {
  let p = 0
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]!)
    if (Number.isFinite(a) && a > p) p = a
  }
  return p
}

/** True when record-on-signal is enabled and waiting for the threshold. */
export function waitingForSignal(settings: RecordOnSignalSettings | null | undefined, armed: boolean): boolean {
  return armed === true && settings?.enabled === true
}
