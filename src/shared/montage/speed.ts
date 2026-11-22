// Clip speed, reverse and freeze frame (K4): how a clip's output frames map to source time, and what the
// sound does. Pure, shared by the op layer, the Preview and the export so they agree.
//
// CE-slowmo-conform: Remap.conform allows speeds below SPEED_MIN (down to CONFORM_SPEED_MIN) when the
// speed was set by high-fps conform. Manual speed UI and clampSpeed stay at 0.25..4.

export const SPEED_MIN = 0.25
export const SPEED_MAX = 4
/** Floor for conform-only speeds (240→24 ≈ 0.1; margin for 23.976/240). Manual clamp stays at SPEED_MIN. */
export const CONFORM_SPEED_MIN = 0.05
export const SPEED_PRESETS: readonly number[] = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]
/** Longest stretch of source (seconds) a reversed clip may use: the export holds those frames in memory (scaled to at most twice the panel). */
export const MAX_REVERSE_SOURCE = 20

/** SF-1 feature id stamped into a project's `requires` when a clip carries a speed ramp. */
export const SPEED_RAMP_FEATURE = 'speed-ramp'
/** Most keys one ramp may have. */
export const RAMP_MAX_KEYS = 32

/**
 * One key of a speed ramp: at `t` output seconds from the clip's start (play time) the speed is `speed`.
 * Speed is linear between keys and held before the first / after the last key.
 */
export interface SpeedKey {
  t: number
  speed: number
}

/** The properties a clip carries for time remapping (all optional; unset is normal playback). */
export interface Remap {
  /**
   * SF-1 variable speed (TL-retime-map): ascending keys (>= 2). When set, it replaces the constant `speed` for picture
   * timing; `speed` stays stored as the constant fallback older builds play (the project `requires` 'speed-ramp').
   * Policy: nearest-source-frame timing (no frame blending, no optical flow: deferred); ramped sound is silent
   * (pitch-kept `atempo` cannot follow a curve), exactly like reverse. Ignored on a freeze.
   */
  ramp?: SpeedKey[]
  /** 0.25..4 normally; with `conform`, down to CONFORM_SPEED_MIN. Unset: 1. */
  speed?: number
  /**
   * Set when speed came from high-fps conform (CE-slowmo-conform). Allows values below SPEED_MIN.
   * Cleared when the user picks a normal speed or "Use real-time speed". Older builds ignore it
   * (they clamp the stored speed on load via migrate).
   */
  conform?: boolean
  /** Plays the used stretch of the source backwards. */
  reverse?: boolean
  /** Shows the single source frame at the clip's `in` for the whole clip. */
  freeze?: boolean
  /**
   * Boomerang (TL-freeze-reverse): seconds of source in ONE leg. The clip plays `in`..`in + leg` forward, then back to `in`,
   * and repeats for the clip's whole length (silent; never with reverse, freeze or a ramp). The turn-around frame is shown
   * once (half-frame sampling), so the seam has no doubled frame. Older builds ignore it (plain forward play).
   */
  boomerang?: number
  /** The clip's own sound is left out. */
  muteAudio?: boolean
  /** Disabled clips stay on the timeline but contribute neither picture nor sound. */
  disabled?: boolean
}

const round3 = (v: number): number => Math.round(v * 1000) / 1000

export const clampSpeed = (v: number): number => (Number.isFinite(v) ? Math.min(SPEED_MAX, Math.max(SPEED_MIN, round3(v))) : 1)

/** Clamp for conform path only (does not raise SPEED_MIN). */
export const clampConformSpeed = (v: number): number =>
  Number.isFinite(v) ? Math.min(SPEED_MAX, Math.max(CONFORM_SPEED_MIN, round3(v))) : 1

/** The effective speed (1 for a freeze and when unset). Honour `conform` so 240→24 = 0.1 is not raised to 0.25. */
export const clipSpeed = (c: Remap): number => {
  if (c.freeze) return 1
  if (!c.speed || !(c.speed > 0)) return 1
  return c.conform ? clampConformSpeed(c.speed) : clampSpeed(c.speed)
}

/**
 * Validates and normalises ramp keys: finite, t >= 0 sorted ascending (later key wins on a duplicate t),
 * speeds clamped to SPEED_MIN..SPEED_MAX, at most RAMP_MAX_KEYS. Fewer than two keys, or all keys equal speed, is
 * not a ramp: returns undefined (use the constant speed instead).
 */
export function cleanRamp(keys: unknown): SpeedKey[] | undefined {
  if (!Array.isArray(keys)) return undefined
  const byT = new Map<number, number>()
  for (const k of keys) {
    const t = (k as SpeedKey | null)?.t
    const s = (k as SpeedKey | null)?.speed
    if (typeof t !== 'number' || typeof s !== 'number' || !Number.isFinite(t) || !Number.isFinite(s) || t < 0) continue
    byT.set(round3(t), clampSpeed(s))
  }
  const out = [...byT].sort((a, b) => a[0] - b[0]).map(([t, speed]) => ({ t, speed }))
  if (out.length < 2 || out.length > RAMP_MAX_KEYS) return undefined
  return out.every((k) => k.speed === out[0].speed) ? undefined : out
}

/** The clip's active ramp (valid keys, not a freeze), else undefined. */
export const activeRamp = (c: Remap): SpeedKey[] | undefined => (c.freeze ? undefined : cleanRamp(c.ramp))

/** Speed at output time `t` of a ramp (linear between keys, held outside). */
export function rampSpeedAt(ramp: readonly SpeedKey[], t: number): number {
  if (t <= ramp[0].t) return ramp[0].speed
  const last = ramp[ramp.length - 1]
  if (t >= last.t) return last.speed
  for (let i = 1; i < ramp.length; i++) {
    const b = ramp[i]
    if (t <= b.t) {
      const a = ramp[i - 1]
      return a.speed + ((b.speed - a.speed) * (t - a.t)) / (b.t - a.t)
    }
  }
  return last.speed
}

/** Source seconds advanced after `t` output seconds: the integral of the ramp's speed (monotonic: speed > 0). */
export function rampSourceAt(ramp: readonly SpeedKey[], t: number): number {
  if (!(t > 0)) return 0
  let acc = 0
  let prevT = 0
  let prevS = ramp[0].speed
  const seg = (t0: number, s0: number, t1: number, s1: number): number => ((s0 + s1) / 2) * (t1 - t0)
  for (const k of ramp) {
    if (k.t <= prevT) {
      prevS = k.speed
      continue
    }
    if (t <= k.t) return acc + seg(prevT, prevS, t, prevS + ((k.speed - prevS) * (t - prevT)) / (k.t - prevT))
    acc += seg(prevT, prevS, k.t, k.speed)
    prevT = k.t
    prevS = k.speed
  }
  return acc + prevS * (t - prevT)
}

/** Output seconds needed to advance `source` seconds through the ramp (inverse of rampSourceAt, by bisection). */
export function rampOutputAt(ramp: readonly SpeedKey[], source: number): number {
  if (!(source > 0)) return 0
  let lo = 0
  let hi = Math.max(1, source / SPEED_MIN)
  while (rampSourceAt(ramp, hi) < source) hi *= 2
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (rampSourceAt(ramp, mid) < source) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** Whether the clip's picture needs more than plain playback. */
export const isRemapped = (c: Remap): boolean => !!c.freeze || !!c.reverse || !!c.boomerang || !!activeRamp(c) || clipSpeed(c) !== 1

/**
 * Whether the clip's own sound is heard. Reversed, frozen and disabled clips are silent (stated in the inspector):
 * a reversed or still soundtrack is not offered, the pitch-kept stretch only applies to forward playback.
 */
export const clipAudible = (c: Remap): boolean => !c.reverse && !c.freeze && !c.boomerang && !c.muteAudio && !c.disabled && !activeRamp(c)

/** Whether the clip paints its source picture (disabled clips are black fillers; sourceId stays on the stored clip). */
export const clipShowsPicture = (c: { disabled?: boolean }): boolean => !c.disabled

/**
 * Seconds of source the clip uses (the clip plays `play` seconds of output): `play × speed`, cut at the end of a
 * reversed clip's source (a reversed clip does not loop).
 */
export function sourceSpan(c: Remap & { in?: number }, playSeconds: number, natural: number | null): number {
  if (c.freeze) return 0
  if (c.boomerang) return Math.min(c.boomerang, natural && natural > 0 ? Math.max(0, natural - (c.in ?? 0)) : Infinity, MAX_REVERSE_SOURCE)
  const ramp = activeRamp(c)
  const w = ramp ? rampSourceAt(ramp, playSeconds) : playSeconds * clipSpeed(c)
  if (!c.reverse) return w
  const room = natural && natural > 0 ? Math.max(0, natural - (c.in ?? 0)) : Infinity
  return Math.min(w, room, MAX_REVERSE_SOURCE)
}

/**
 * Source time to show for the clip's output frame `k` (0-based within the clip, k < play frames). Matches the
 * export (`setpts=PTS/speed` then `fps`, or `reverse`): the source frame nearest to `k × speed` frames in.
 */
export function remapTime(c: Remap & { in?: number }, k: number, playFrames: number, fps: number, natural: number | null): number {
  const inPoint = c.in ?? 0
  const s = clipSpeed(c)
  const ramp = activeRamp(c)
  // Source advance after k output frames: constant `k × s`, or the ramp's integral at k/fps (equal for a flat ramp).
  const adv = ramp ? rampSourceAt(ramp, k / fps) * fps : k * s
  let t: number
  if (c.freeze) t = inPoint + 0.5 / fps
  else if (c.boomerang && c.boomerang > 0) {
    // Ping-pong over whole source frames: 0..N-1 then back to 1 (period 2N-2), so the turn-around frames show once.
    const leg = natural && natural > 0 ? Math.min(c.boomerang, Math.max(0, natural - inPoint)) : c.boomerang
    const n = Math.max(1, Math.round(leg * fps))
    const period = Math.max(1, 2 * n - 2)
    const m = Math.floor(adv + 1e-9) % period
    t = inPoint + ((m <= n - 1 ? m : period - m) + 0.5) / fps
  } else if (c.reverse) {
    const w = sourceSpan(c, playFrames / fps, natural)
    t = Math.max(inPoint, inPoint + w - (adv + 0.5) / fps)
  } else {
    t = inPoint + (adv + 0.5) / fps
    if (natural && natural > 0) t %= natural
  }
  return Math.max(0, t - 0.0005)
}

/** `atempo` filters for a speed (each takes 0.5..100, so slower than 0.5 chains); '' at 1. */
export function atempoChain(rate: number): string[] {
  if (Math.abs(rate - 1) < 1e-6) return []
  const out: string[] = []
  let r = rate
  while (r < 0.5) {
    out.push('atempo=0.5')
    r /= 0.5
  }
  out.push(`atempo=${r.toFixed(6)}`)
  return out
}

/** Short badge for the timeline ("2×", "0.5×", "◀", "❄", "Conform 0.2×"), or '' for normal playback. */
export function speedBadge(c: Remap): string {
  if (c.freeze) return 'Freeze'
  if (c.boomerang) return 'Boomerang'
  const ramp = activeRamp(c)
  if (ramp) {
    const lo = Math.min(...ramp.map((k) => k.speed))
    const hi = Math.max(...ramp.map((k) => k.speed))
    return `${c.reverse ? 'Rev ' : ''}Ramp ${+lo.toFixed(2)}–${+hi.toFixed(2)}×`
  }
  const s = clipSpeed(c)
  const parts: string[] = []
  if (c.reverse) parts.push('Rev')
  if (c.conform && s !== 1) parts.push(`Conform ${+s.toFixed(3)}×`)
  else if (s !== 1) parts.push(`${+s.toFixed(3)}×`)
  return parts.join(' ')
}
