/**
 * Drift correction for a transport follower (R13; spec docs/spec/2026-11-04-timing-model.md section 2b). Pure: no timers.
 *
 * Audio is master and is never corrected. A follower (the video preview) runs its own clock at `rate` x real time and
 * compares its position with the master position from `masterPosition`/`audiblePositionAt` on every update:
 *
 *  - |drift| >= reseek            -> seek to the master position (jumps, loops, a stalled decoder).
 *  - correcting, |drift| > release -> slew: rate = 1 - drift / (sr * horizon), clamped to 1 +- maxSlew, so the error decays
 *                                     over about `horizon` seconds without a visible jump.
 *  - |drift| > engage              -> start correcting (hysteresis: engage > release, so the rate does not flutter).
 *  - otherwise                     -> hold at rate 1.
 *  - stale report (older than staleMs) -> hold at rate 1, never seek: an extrapolated master reading carries no new
 *                                     information about the follower's own clock error, so acting on it would be noise.
 *  - master stopped                -> seek when off by more than `release` (a paused picture must match exactly).
 *
 * Units: positions and drift in samples at the project rate; drift > 0 means the follower is ahead.
 */

export interface DriftPolicy {
  /** Stop correcting below this (seconds). */
  releaseSec: number
  /** Start correcting above this (seconds). */
  engageSec: number
  /** Seek at or above this (seconds). Matches RESEEK_THRESHOLD_SAMPLES (80 ms). */
  reseekSec: number
  /** Time the slew aims to remove the drift in (seconds). */
  horizonSec: number
  /** Largest rate change from 1 (0.05 = +-5 %). */
  maxSlew: number
  /** A report older than this (follower ms since arrival) is stale. */
  staleMs: number
}

export const DEFAULT_DRIFT_POLICY: Readonly<DriftPolicy> = Object.freeze({
  releaseSec: 0.002,
  engageSec: 0.01,
  reseekSec: 0.08,
  horizonSec: 0.5,
  maxSlew: 0.05,
  staleMs: 250,
})

export interface DriftInput {
  followerSample: number
  masterSample: number
  sampleRate: number
  masterPlaying: boolean
  /** Follower milliseconds since the report behind `masterSample` arrived. */
  reportAgeMs: number
  /** `correcting` from the previous decision (false at start and after a seek). */
  correcting: boolean
}

export interface DriftDecision {
  action: 'hold' | 'slew' | 'seek'
  /** Follower playback rate multiplier to use until the next update. */
  rate: number
  /** Sample to seek to (only for 'seek'). */
  seekTo: number | null
  driftSamples: number
  correcting: boolean
  stale: boolean
}

export function correctDrift(i: DriftInput, p: Readonly<DriftPolicy> = DEFAULT_DRIFT_POLICY): DriftDecision {
  const drift = i.followerSample - i.masterSample
  const abs = Math.abs(drift)
  const sec = (s: number) => s * i.sampleRate
  const hold = (stale: boolean): DriftDecision => ({ action: 'hold', rate: 1, seekTo: null, driftSamples: drift, correcting: false, stale })
  const seek = (): DriftDecision => ({ action: 'seek', rate: 1, seekTo: i.masterSample, driftSamples: drift, correcting: false, stale: false })
  if (i.reportAgeMs > p.staleMs) return hold(true)
  if (!i.masterPlaying) return abs > sec(p.releaseSec) ? seek() : hold(false)
  if (abs >= sec(p.reseekSec)) return seek()
  const correcting = i.correcting ? abs > sec(p.releaseSec) : abs > sec(p.engageSec)
  if (!correcting) return hold(false)
  const rate = 1 - Math.max(-p.maxSlew, Math.min(p.maxSlew, drift / sec(p.horizonSec)))
  return { action: 'slew', rate, seekTo: null, driftSamples: drift, correcting: true, stale: false }
}
