/**
 * Music Video studio assists, wave 2: CM-4 music-driven effects (roadmap ADDENDUM-COMBINED-MUSIC-VIDEO).
 *
 *  - `detectHits`: the song's hits (sudden rises of the song energy, e.g. kicks and snares) from the same energy curve
 *    CM-1 draws, at a finer resolution. Rule-based peak picking; nothing is snapped or applied automatically.
 *  - `applyHitEffects`: the user's explicit "Apply" puts a short effect on the picture at each chosen hit: the clips are
 *    split there (the halves play on seamlessly) and the second half gets a short transition centred on the hit (Zoom =
 *    pulse zoom, Flash = fade through white, Swell = breathe). Transitions are centred on the join and never move a clip,
 *    so the picture stays in sync with the song, and preview and export draw them with the existing transition code.
 *
 * Times are seconds on the Music Video clock (the shared Combined axis). `applyHitEffects` mutates the arrangement it is
 * given (an immer draft inside one `store.edit`, i.e. one undo step); everything else here is pure.
 */
import { locate, setClipFields, splitClip, type ClipRef } from '../../../../shared/montage/edit'
import type { Arrangement } from '../../../../shared/montage/model'
import type { MediaItem, Transition, TransitionKind } from '../../../../shared/types'

/** Energy resolution for hit detection: 20 values a second (a kick is ~50-100 ms of rise). */
export const HIT_BIN_SEC = 0.05

export type HitSensitivity = 'low' | 'medium' | 'high'
export const HIT_SENSITIVITIES: readonly HitSensitivity[] = ['low', 'medium', 'high']
/** Minimum energy rise (0..1 scale, over the previous 0.15 s) for a hit, per sensitivity. */
const HIT_MIN_RISE: Record<HitSensitivity, number> = { low: 0.3, medium: 0.18, high: 0.1 }
/** Hits never come closer than this (seconds), whatever the tempo. */
export const HIT_MIN_GAP_SEC = 0.12

export interface MusicHit {
  /** Seconds on the Music Video clock. */
  t: number
  /** Size of the energy rise, 0..1. */
  strength: number
  /** Bar (1-based) and beat in the bar (1-based) of the nearest beat, when a beat grid is known. */
  bar?: number
  beat?: number
}

export interface HitInput {
  /** Song energy (0..1) per `binSec`, from `energyCurve`. */
  energy: ArrayLike<number>
  binSec?: number
  duration: number
  /** Beat times in seconds (may be empty), used only to label hits and to keep them a quarter beat apart. */
  beats: readonly number[]
  beatsPerBar: number
  sensitivity: HitSensitivity
}

/** Stable key of a hit time (millisecond rounding) for the skipped set. */
export const hitKey = (t: number): string => (Math.round(t * 1000) / 1000).toFixed(3)

function nearestBeat(beats: readonly number[], t: number): number {
  let lo = 0
  let hi = beats.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (beats[mid]! < t) lo = mid + 1
    else hi = mid
  }
  return lo > 0 && Math.abs(beats[lo - 1]! - t) <= Math.abs(beats[lo]! - t) ? lo - 1 : lo
}

/**
 * CM-4: the song's hits, sorted by time. A bin is a hit when the energy there rises by at least the sensitivity's
 * threshold over the mean of the previous 0.15 s, the rise is the largest within ±0.1 s, and the song is not near
 * silent there (energy ≥ 0.15). Hits keep at least max(0.12 s, a quarter beat) apart; the stronger one wins.
 */
export function detectHits(i: HitInput): MusicHit[] {
  const bin = i.binSec ?? HIT_BIN_SEC
  const n = Math.min(i.energy.length, Math.ceil(i.duration / bin))
  if (!(bin > 0) || n < 3) return []
  const back = Math.max(1, Math.round(0.15 / bin))
  const rise = new Float64Array(n)
  for (let b = 0; b < n; b++) {
    let before = 0
    for (let k = 1; k <= back; k++) before += i.energy[b - k] ?? 0
    rise[b] = Math.max(0, (i.energy[b] ?? 0) - before / back)
  }
  const peakWin = Math.max(1, Math.round(0.1 / bin))
  const min = HIT_MIN_RISE[i.sensitivity]
  const cands: MusicHit[] = []
  for (let b = 1; b < n; b++) {
    const r = rise[b]!
    if (r < min || (i.energy[b] ?? 0) < 0.15) continue
    let isPeak = true
    for (let k = Math.max(0, b - peakWin); k <= Math.min(n - 1, b + peakWin) && isPeak; k++) if (rise[k]! > r || (rise[k] === r && k < b)) isPeak = false
    if (!isPeak) continue
    const t = Math.round(b * bin * 1000) / 1000
    if (t <= 0 || t >= i.duration) continue
    const hit: MusicHit = { t, strength: Math.min(1, r) }
    if (i.beats.length) {
      const idx = nearestBeat(i.beats, t)
      const per = Math.max(1, i.beatsPerBar)
      hit.bar = Math.floor(idx / per) + 1
      hit.beat = (idx % per) + 1
    }
    cands.push(hit)
  }
  const beatLen = i.beats.length > 1 ? (i.beats[i.beats.length - 1]! - i.beats[0]!) / (i.beats.length - 1) : 0
  const gap = Math.max(HIT_MIN_GAP_SEC, beatLen / 4) - 1e-6
  const chosen: MusicHit[] = []
  for (const h of [...cands].sort((a, b) => b.strength - a.strength || a.t - b.t)) if (!chosen.some((k) => Math.abs(k.t - h.t) < gap)) chosen.push(h)
  return chosen.sort((a, b) => a.t - b.t)
}

// ---- hit effects ---------------------------------------------------------------------------------------------------

export type HitEffect = 'zoom' | 'flash' | 'swell'
export const HIT_EFFECTS: readonly HitEffect[] = ['zoom', 'flash', 'swell']
export const HIT_EFFECT_LABEL: Record<HitEffect, string> = { zoom: 'Zoom', flash: 'Flash', swell: 'Swell' }
const HIT_EFFECT_KIND: Record<HitEffect, TransitionKind> = { zoom: 'pulseZoom', flash: 'fade', swell: 'breathe' }
/** Longest effect (seconds) per kind; shorter at fast tempos (never more than half a beat). */
const HIT_EFFECT_MAX_SEC: Record<HitEffect, number> = { zoom: 0.3, flash: 0.16, swell: 0.4 }

/** The transition a hit effect puts on the join at a hit: `beatLen` 0 = no grid known. Never shorter than 2 frames. */
export function hitTransition(effect: HitEffect, beatLen: number, fps: number): Transition {
  const max = HIT_EFFECT_MAX_SEC[effect]
  const d = Math.max(2 / Math.max(1, fps), beatLen > 0 ? Math.min(max, beatLen / 2) : max)
  const base: Transition = { kind: HIT_EFFECT_KIND[effect], duration: Math.round(d * 1000) / 1000 }
  if (effect === 'flash') base.color = '#ffffff' // design-check-allow: the transition's colour saved in the project (flash to white), not UI styling
  if (effect === 'zoom') base.intensity = 0.35
  if (effect === 'swell') base.intensity = 0.3
  return base
}

export interface HitApplyResult {
  /** Hits that got an effect (on at least one clip). */
  applied: number
  /** Clips split to make a join at a hit. */
  split: number
  /** Hits with no footage under them, or only on locked lanes (nothing to put an effect on). */
  skipped: number
  /** Joins whose own transition (an override already there) was replaced by the hit effect (REVIEW-1.6.15 L12). */
  replaced: number
}

/**
 * Puts `transition` on a join at each time in `times` (seconds, any order). Under each time, every clip of every
 * non-mirror panel of the scene there is split (unless a clip already starts within half a frame of it, whose own join
 * is used), and the clip that starts at the time gets the transition as its own override. Fillers (no source) are left
 * alone. Mutates `a`; the caller settles the edit (`settleEdits`) inside the same undo step.
 */
export function applyHitEffects(
  a: Arrangement,
  times: readonly number[],
  transition: Transition,
  fps: number,
  items: ReadonlyMap<string, MediaItem>
): HitApplyResult {
  const half = 0.5 / Math.max(1, fps)
  const fields = { rules: { transition: { mode: 'override' as const, value: { pick: 'single' as const, options: [{ ...transition }] } } } }
  let applied = 0
  let split = 0
  let skipped = 0
  let replaced = 0
  for (const t of [...times].sort((x, y) => x - y)) {
    const scene = a.scenes.find((s) => !s.card && t > s.start + half && t < s.start + s.duration - half)
    if (!scene) {
      skipped++
      continue
    }
    const local = t - scene.start
    let did = false
    for (const p of scene.panels) {
      // A locked lane refuses inserts, trims, moves and deletes (model.ts), so no split or effect lands on it (M3).
      if (p.mirrorOf !== null || p.locked === true) continue
      const lane = local + p.offset
      // A clip already starting here: use its join. Otherwise split the clip playing here (if any).
      let target: ClipRef | null = null
      const starting = p.clips.find((c) => c.sourceId && c.start > half && Math.abs(c.start - lane) <= half)
      if (starting) target = { scene: scene.id, panel: p.id, clip: starting.id }
      else {
        const under = p.clips.find((c) => c.sourceId && c.start < lane - half && c.start + c.duration > lane + half)
        if (under) {
          target = splitClip(a, { scene: scene.id, panel: p.id, clip: under.id }, lane, fps, items.get(under.sourceId!))
          if (target) {
            split++
            // splitClip leaves the second half's start for settleEdits; set it now so later hits in this panel find it.
            const second = locate(a, target)
            if (second) second.clip.start = under.start + under.duration
          }
        }
      }
      const l = target ? locate(a, target) : null
      if (!l) continue
      if (l.clip.effects?.transition?.mode === 'override') replaced++
      setClipFields(l.clip, fields)
      did = true
    }
    if (did) applied++
    else skipped++
  }
  return { applied, split, skipped, replaced }
}
