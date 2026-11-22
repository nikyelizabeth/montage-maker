import {
  activeRamp,
  cleanRamp,
  clipSpeed,
  rampOutputAt,
  rampSourceAt,
  SPEED_MAX,
  SPEED_MIN,
  type Remap,
  type SpeedKey
} from '../../../shared/montage/speed'

/** Named starting curves for the speed-ramp editor; `play` is the clip's play time (seconds). Times are output seconds. */
export const RAMP_PRESETS: readonly { id: string; label: string; title: string; keys: (play: number) => SpeedKey[] }[] = [
  { id: 'slow-down', label: 'Slow down', title: 'Normal speed easing down to quarter speed', keys: (p) => [{ t: 0, speed: 1 }, { t: p, speed: SPEED_MIN }] },
  { id: 'speed-up', label: 'Speed up', title: 'Normal speed accelerating to double speed', keys: (p) => [{ t: 0, speed: 1 }, { t: p, speed: 2 }] },
  { id: 'dip', label: 'Slow-mo dip', title: 'Normal, a slow-motion moment in the middle, normal again', keys: (p) => [{ t: 0, speed: 1 }, { t: p * 0.4, speed: 1 }, { t: p * 0.5, speed: SPEED_MIN }, { t: p * 0.6, speed: 1 }, { t: p, speed: 1 }] },
  { id: 'pulse', label: 'Fast-slow-fast', title: 'Fast, slow in the middle, fast again', keys: (p) => [{ t: 0, speed: 2 }, { t: p / 2, speed: 0.5 }, { t: p, speed: 2 }] }
]

/** The keys the editor starts from: the clip's ramp, else a flat line at its constant speed (not yet a ramp). */
export function startKeys(c: Remap, play: number): SpeedKey[] {
  const r = activeRamp(c)
  if (r) return r.map((k) => ({ ...k }))
  const s = clipSpeed(c)
  return [{ t: 0, speed: s }, { t: Math.max(play, 0.1), speed: s }]
}

export interface RampOutcome {
  /** The keys form a valid ramp (2 to 32 keys, two different speeds). */
  valid: boolean
  /** Clip play time before / after. */
  playBefore: number
  playAfter: number
  /** Source seconds used before / after. */
  sourceBefore: number
  sourceAfter: number
}

/** What applying `keys` does to a clip of `play` seconds: with ripple the length follows the speed, without it the used video does. */
export function rampOutcome(c: Remap, play: number, keys: readonly SpeedKey[], ripple: boolean): RampOutcome {
  const old = activeRamp(c)
  const sourceBefore = old ? rampSourceAt(old, play) : play * clipSpeed(c)
  const next = cleanRamp(keys)
  if (!next) return { valid: false, playBefore: play, playAfter: play, sourceBefore, sourceAfter: sourceBefore }
  return ripple
    ? { valid: true, playBefore: play, playAfter: rampOutputAt(next, sourceBefore), sourceBefore, sourceAfter: sourceBefore }
    : { valid: true, playBefore: play, playAfter: play, sourceBefore, sourceAfter: rampSourceAt(next, play) }
}

/** One key edited numerically or by dragging: time kept between its neighbours, speed within the allowed range. */
export function moveKey(keys: readonly SpeedKey[], i: number, t: number, speed: number): SpeedKey[] {
  const lo = i === 0 ? 0 : keys[i - 1].t + 0.01
  const hi = i === keys.length - 1 ? Infinity : keys[i + 1].t - 0.01
  const nt = i === 0 ? 0 : Math.min(hi, Math.max(lo, t))
  const ns = Math.min(SPEED_MAX, Math.max(SPEED_MIN, speed))
  return keys.map((k, j) => (j === i ? { t: Math.round(nt * 1000) / 1000, speed: Math.round(ns * 1000) / 1000 } : k))
}

/** A new key halfway through the widest gap, on the line between its neighbours. Null when full or no room. */
export function addKeyInGap(keys: readonly SpeedKey[], max = 32): SpeedKey[] | null {
  if (keys.length >= max || keys.length < 2) return null
  let at = 1
  for (let i = 1; i < keys.length; i++) if (keys[i].t - keys[i - 1].t > keys[at].t - keys[at - 1].t) at = i
  const a = keys[at - 1]
  const b = keys[at]
  if (b.t - a.t < 0.04) return null
  const mid = { t: Math.round(((a.t + b.t) / 2) * 1000) / 1000, speed: Math.round(((a.speed + b.speed) / 2) * 1000) / 1000 }
  return [...keys.slice(0, at), mid, ...keys.slice(at)]
}

/** Removes key `i` (never the first or last, never below two keys). */
export function removeKeyAt(keys: readonly SpeedKey[], i: number): SpeedKey[] {
  if (keys.length <= 2 || i <= 0 || i >= keys.length - 1) return keys.slice()
  return keys.filter((_, j) => j !== i)
}
