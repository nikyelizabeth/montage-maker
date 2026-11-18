/**
 * Music Video studio assists, wave 2: CM-3 multicam performance takes (roadmap ADDENDUM-COMBINED-MUSIC-VIDEO).
 *
 *  - `takeEnvelope` + `syncTake`: where a performance take (a video with sound, e.g. the band filmed playing to the song)
 *    lines up with the song, by cross-correlating the onsets (energy rises) of the take's sound with the song's. Plain
 *    normalised cross-correlation, coarse then fine, with a parabolic peak refinement; a score and a "sure" flag say how
 *    clearly one alignment wins. Nothing is placed until the user asks.
 *  - `buildAngles`: the user's "Build angles" stacks every synced take on each footage clip of the video track as an
 *    alternate (kind 'take', SE-3 alternates), each with its own in point so it plays in sync with the song; an empty
 *    video track first gets the first take laid down in sync.
 *  - `switchAngle`: the user's angle button at the playhead (snapped to beat or bar with `snapTime`): the clip there is
 *    split (a hard cut) and the second half shows the chosen take, in sync. Every angle stays stacked, so any cut can be
 *    re-edited later with the ordinary alternates controls.
 *
 * Times are seconds on the Music Video clock (the shared Combined axis). The arrangement functions mutate the arrangement
 * they are given (an immer draft inside one `store.edit`, i.e. one undo step); the rest is pure.
 */
import { addAlternate, removeAlternate, selectAlternate, type ClipAlternate } from '../../../../shared/montage/alternates'
import { insertClips, locate, settleEdits, splitClip, type ClipRef } from '../../../../shared/montage/edit'
import type { Arrangement, ClipInstance, Scene, ScenePanel } from '../../../../shared/montage/model'
import { isRemapped } from '../../../../shared/montage/speed'
import type { MediaItem } from '../../../../shared/types'

/** Resolution of the sync envelopes: 20 values a second (the song's energy curve is made at the same step). */
export const SYNC_BIN_SEC = 0.05
/** The coarse pass works on every 5th value (0.25 s); the fine pass searches ±0.5 s around its best lag. */
const COARSE = 5
const FINE_RADIUS_SEC = 0.5
/** Waveform peaks from `preview.waveform`: 100 values a second, 0..255. */
export const TAKE_PEAK_RATE = 100

/** A take's sound level per `binSec` (0..1, loudest bin = 1) from its waveform peaks (`rate` peaks a second, 0..255). */
export function takeEnvelope(peaks: ArrayLike<number>, rate = TAKE_PEAK_RATE, binSec = SYNC_BIN_SEC): Float32Array {
  const per = rate * binSec
  if (!(per > 0) || !peaks.length) return new Float32Array(0)
  const n = Math.ceil(peaks.length / per)
  const out = new Float32Array(n)
  let max = 0
  for (let b = 0; b < n; b++) {
    const from = Math.floor(b * per)
    const to = Math.min(peaks.length, Math.max(from + 1, Math.floor((b + 1) * per)))
    let s = 0
    for (let i = from; i < to; i++) s += peaks[i]!
    out[b] = s / (to - from)
    if (out[b]! > max) max = out[b]!
  }
  if (max > 0) for (let b = 0; b < n; b++) out[b] = out[b]! / max
  return out
}

/** Onset strength (positive rise), zero-mean and unit-variance, so a quiet take and a loud song compare fairly. */
function onsets(env: ArrayLike<number>, step: number): Float64Array {
  const n = Math.floor(env.length / step)
  const lvl = new Float64Array(n)
  for (let b = 0; b < n; b++) {
    let s = 0
    for (let k = 0; k < step; k++) s += env[b * step + k] ?? 0
    lvl[b] = s / step
  }
  const d = new Float64Array(n)
  for (let b = 1; b < n; b++) d[b] = Math.max(0, lvl[b]! - lvl[b - 1]!)
  let mean = 0
  for (let b = 0; b < n; b++) mean += d[b]!
  mean = n ? mean / n : 0
  let v = 0
  for (let b = 0; b < n; b++) v += (d[b]! - mean) ** 2
  const sd = Math.sqrt(n ? v / n : 0)
  for (let b = 0; b < n; b++) d[b] = sd > 1e-12 ? (d[b]! - mean) / sd : 0
  return d
}

/** Normalised correlation of the take placed with its value 0 at song index `lag` (null: too little overlap). */
function corrAt(s: Float64Array, t: Float64Array, lag: number, minOverlap: number): number | null {
  const i0 = Math.max(0, -lag)
  const i1 = Math.min(t.length, s.length - lag)
  if (i1 - i0 < minOverlap) return null
  let st = 0
  let ss = 0
  let tt = 0
  for (let i = i0; i < i1; i++) {
    const a = s[i + lag]!
    const b = t[i]!
    st += a * b
    ss += a * a
    tt += b * b
  }
  return ss > 0 && tt > 0 ? st / Math.sqrt(ss * tt) : 0
}

export interface TakeSync {
  /** Song time (seconds) at which the take's first moment plays. Negative: the take started before the song. */
  offset: number
  /** Normalised correlation at the best alignment (about 0..1; higher is clearer). */
  score: number
  /** One alignment clearly wins (score high enough and well above the best alignment at least a second away). */
  sure: boolean
}

/** Minimum score for a sure sync, and how far the best must beat the runner-up (at least 1 s away). */
const SURE_SCORE = 0.25
const SURE_MARGIN = 1.3

/**
 * CM-3: where a take lines up with the song. `song` and `take` are level envelopes (0..1) at `binSec` (the song's
 * `energyCurve` and the take's `takeEnvelope`). Overlap must be at least 4 s and 60% of the shorter one. Null when either
 * is too short or silent.
 */
export function syncTake(song: ArrayLike<number>, take: ArrayLike<number>, binSec = SYNC_BIN_SEC): TakeSync | null {
  const cs = onsets(song, COARSE)
  const ct = onsets(take, COARSE)
  const coarseBin = binSec * COARSE
  const minOv = (n: number, bin: number): number => Math.max(Math.round(4 / bin), Math.floor(0.6 * n))
  const cMin = minOv(Math.min(cs.length, ct.length), coarseBin)
  if (Math.min(cs.length, ct.length) < cMin) return null
  const scores: Array<{ lag: number; r: number }> = []
  for (let lag = -(ct.length - cMin); lag <= cs.length - cMin; lag++) {
    const r = corrAt(cs, ct, lag, cMin)
    if (r !== null) scores.push({ lag, r })
  }
  if (!scores.length) return null
  let best = scores[0]!
  for (const s of scores) if (s.r > best.r) best = s
  if (!(best.r > 0)) return null
  const away = Math.ceil(1 / coarseBin)
  let second = 0
  for (const s of scores) if (Math.abs(s.lag - best.lag) >= away && s.r > second) second = s.r

  // Fine pass at full resolution around the coarse winner, then a parabola through the best three for sub-bin timing.
  const fs = onsets(song, 1)
  const ft = onsets(take, 1)
  const fMin = minOv(Math.min(fs.length, ft.length), binSec)
  const centre = best.lag * COARSE
  const radius = Math.ceil(FINE_RADIUS_SEC / binSec)
  let fBest = { lag: centre, r: -Infinity }
  const at = new Map<number, number>()
  for (let lag = centre - radius; lag <= centre + radius; lag++) {
    const r = corrAt(fs, ft, lag, fMin)
    if (r === null) continue
    at.set(lag, r)
    if (r > fBest.r) fBest = { lag, r }
  }
  if (!Number.isFinite(fBest.r)) return null
  let frac = 0
  const l = at.get(fBest.lag - 1)
  const h = at.get(fBest.lag + 1)
  if (l !== undefined && h !== undefined) {
    const den = l - 2 * fBest.r + h
    if (den < 0) frac = Math.max(-0.5, Math.min(0.5, (0.5 * (l - h)) / den))
  }
  const offset = Math.round((fBest.lag + frac) * binSec * 1000) / 1000
  return { offset, score: Math.round(best.r * 1000) / 1000, sure: best.r >= SURE_SCORE && best.r >= SURE_MARGIN * second }
}

// ---- angles on the timeline ----------------------------------------------------------------------------------------

/** A synced take: its media item, its length (seconds) and where it lines up with the song. */
export interface SyncedTake {
  sourceId: string
  offset: number
  length: number
}

export type AngleSnap = 'beat' | 'bar' | 'off'
export const ANGLE_SNAPS: readonly AngleSnap[] = ['beat', 'bar', 'off']

/** The time a switch happens: the nearest beat (or bar line) to `t` when a grid is known, then the nearest frame. */
export function snapTime(t: number, beats: readonly number[], perBar: number, snap: AngleSnap, fps: number): number {
  let out = t
  if (snap !== 'off' && beats.length) {
    const step = snap === 'bar' ? Math.max(1, perBar) : 1
    let bestD = Infinity
    for (let i = 0; i < beats.length; i += step) {
      const d = Math.abs(beats[i]! - t)
      if (d < bestD) {
        bestD = d
        out = beats[i]!
      }
    }
  }
  const f = Math.max(1, fps)
  return Math.round(Math.max(0, out) * f) / f
}

/** Song time at which a clip's first frame plays. */
const songStartOf = (scene: Scene, panel: ScenePanel, c: ClipInstance): number => scene.start + c.start - panel.offset

/** The panel angles go on: the scene's first own (not mirrored, not locked) panel. */
const anglePanel = (scene: Scene): ScenePanel | undefined => scene.panels.find((p) => p.mirrorOf === null && p.locked !== true)

/** In point of `take` for a clip whose first frame plays at song time `songStart`, or null when the take doesn't cover the clip. */
function takeIn(take: SyncedTake, songStart: number, duration: number, fps: number): number | null {
  const tol = 0.5 / Math.max(1, fps)
  const inPt = songStart - take.offset
  if (inPt < -tol || inPt + duration > take.length + tol) return null
  return Math.max(0, Math.round(inPt * 1000) / 1000)
}

/** Restacks the takes on one clip: old take alternates go, each other take that covers the clip is stacked in sync.
 *  Alternates the person stacked by hand stay, even of the same media (only `kind: 'take'` ones are restacked; L4). */
function stackTakes(c: ClipInstance, songStart: number, takes: readonly SyncedTake[], fps: number): number {
  const ids = new Set(takes.map((t) => t.sourceId))
  for (const alt of [...(c.alts ?? [])]) if (alt.kind === 'take' && alt.sourceId && ids.has(alt.sourceId)) removeAlternate(c, alt.id)
  let n = 0
  for (const t of takes) {
    if (t.sourceId === c.sourceId) continue
    const inPt = takeIn(t, songStart, c.duration, fps)
    if (inPt === null) continue
    if (addAlternate(c, { sourceId: t.sourceId, in: inPt, kind: 'take' })) n++
  }
  return n
}

/**
 * `selectAlternate`, but every choice keeps its own kind: the ring rotates the `kind` labels with the slots, which would
 * label the displaced original (or a shot stacked by hand) a take (REVIEW-1.6.15 L5). The original is a take only when
 * its media is one of the takes.
 */
function selectKeepingKinds(c: ClipInstance, id: string, takes: readonly SyncedTake[]): boolean {
  const key = (s: { sourceId: string | null; in?: number }): string => `${s.sourceId}|${s.in ?? 0}`
  const ownKind = c.sourceId && takes.some((t) => t.sourceId === c.sourceId) ? ('take' as const) : undefined
  const kinds = new Map<string, ClipAlternate['kind']>([[key(c), ownKind]])
  for (const a of c.alts ?? []) if (!kinds.has(key(a))) kinds.set(key(a), a.kind)
  if (!selectAlternate(c, id)) return false
  for (const a of c.alts ?? []) {
    const k = kinds.get(key(a))
    if (k) a.kind = k
    else delete a.kind
  }
  return true
}

/** A filler (no media) that carries more than its place: a title, effects, rules... (L6). */
const fillerHasFields = (c: ClipInstance): boolean => !c.sourceId && Object.keys(c).some((k) => !['id', 'sourceId', 'start', 'duration', 'hold', 'in'].includes(k))

export interface BuildAnglesResult {
  /** Clips laid down on an empty video track (one per scene at most). */
  laid: number
  /** Clips that now hold at least one take as an alternate. */
  stacked: number
  /** Footage clips left alone (speed/reverse/freeze changed, or no take covers them), and empty tracks not laid because
   *  a filler there carries a title or effects (they would be lost). */
  skipped: number
}

/**
 * "Build angles": on the first own panel of each scene, an empty track (no footage, fillers only) first gets the first
 * take laid down in sync (a filler before it when the take starts later); then every plain-speed footage clip gets the
 * other takes stacked as alternates, in sync. `songLength` bounds a single, not fixed scene (it grows with its clips).
 * Mutates `a` and settles it.
 */
export function buildAngles(a: Arrangement, takes: readonly SyncedTake[], fps: number, items: ReadonlyMap<string, MediaItem>, songLength: number): BuildAnglesResult {
  const res: BuildAnglesResult = { laid: 0, stacked: 0, skipped: 0 }
  const main = takes[0]
  const item = main ? items.get(main.sourceId) : undefined
  if (!main || !item) return res
  const frame = 1 / Math.max(1, fps)
  const own = a.scenes.filter((s) => !s.card)
  for (const scene of own) {
    const p = anglePanel(scene)
    if (!p || p.clips.some((c) => c.sourceId)) continue
    const grows = own.length === 1 && !scene.fixed
    const sceneEnd = grows ? Math.max(scene.start + scene.duration, songLength) : scene.start + scene.duration
    const from = Math.max(scene.start, main.offset)
    const to = Math.min(sceneEnd, main.offset + main.length)
    if (to - from < frame) continue
    if (p.clips.some(fillerHasFields)) {
      res.skipped++
      continue
    }
    p.clips = []
    const lead = from - scene.start + p.offset
    if (lead >= frame) {
      const [f] = insertClips(a, scene.id, p.id, null, [{ item, seconds: lead }], fps)
      const filler = f ? locate(a, f) : null
      if (filler) filler.clip.sourceId = null
    }
    const made = insertClips(a, scene.id, p.id, null, [{ item, seconds: to - from, trimIn: from - main.offset }], fps)
    if (made.length) res.laid++
  }
  settleEdits(a, fps)
  for (const scene of own) {
    const p = anglePanel(scene)
    if (!p) continue
    for (const c of p.clips) {
      if (!c.sourceId) continue
      if (isRemapped(c)) {
        res.skipped++
        continue
      }
      if (stackTakes(c, songStartOf(scene, p, c), takes, fps)) res.stacked++
      else res.skipped++
    }
  }
  settleEdits(a, fps)
  return res
}

export type SwitchResult = { ok: true; split: boolean } | { ok: false; reason: string }

/**
 * Switches the picture to `take` from song time `t` on: the clip playing there (first own panel of the scene) is split at
 * `t` (unless a clip starts within half a frame of it) and the clip from `t` shows the take, in sync, with every other
 * take still stacked behind it. Mutates `a` and settles it.
 */
export function switchAngle(a: Arrangement, t: number, take: SyncedTake, takes: readonly SyncedTake[], fps: number, items: ReadonlyMap<string, MediaItem>): SwitchResult {
  const half = 0.5 / Math.max(1, fps)
  const scene = a.scenes.find((s) => !s.card && t >= s.start - half && t < s.start + s.duration - half)
  const p = scene ? anglePanel(scene) : undefined
  if (!scene || !p) return { ok: false, reason: 'No video track here.' }
  const lane = t - scene.start + p.offset
  const c = p.clips.find((k) => lane >= k.start - half && lane < k.start + k.duration - half)
  if (!c?.sourceId) return { ok: false, reason: 'No footage here. Build angles first.' }
  if (isRemapped(c)) return { ok: false, reason: 'This clip plays at another speed, reversed or frozen.' }
  if (c.sourceId === take.sourceId) return { ok: false, reason: 'This angle is already showing here.' }
  const frame = 1 / Math.max(1, fps)
  const takeEnd = take.offset + take.length
  // The take must be rolling at the switch, with at least a frame left.
  if (t - take.offset < -half || t > takeEnd - frame + 1e-9) return { ok: false, reason: 'This take does not cover this part of the song.' }
  /** Splits `k` at lane time `at` and returns the second half, set up to play on seamlessly (null: too near an edge). */
  const cut = (k: ClipInstance, at: number): ClipInstance | null => {
    const ref: ClipRef | null = splitClip(a, { scene: scene.id, panel: p.id, clip: k.id }, at, fps, k.sourceId ? items.get(k.sourceId) : undefined)
    const second = ref ? locate(a, ref) : null
    if (!second) return null
    const moved = k.duration
    second.clip.start = k.start + moved
    // splitClip's clone shares the `alts` array with the first half: give the second half its own, each stacked choice
    // moved on by the same time as the active one (plain-speed clips only, checked above), so all stay in sync.
    if (second.clip.alts) second.clip.alts = second.clip.alts.map((s) => ({ ...s, in: Math.round(((s.in ?? 0) + moved) * 1000) / 1000 }))
    return second.clip
  }
  let target: ClipInstance = c
  let split = false
  if (lane - c.start > half) {
    const second = cut(c, lane)
    if (!second) return { ok: false, reason: 'Too close to the end of the clip.' }
    target = second
    split = true
  }
  const songStart = songStartOf(scene, p, target)
  // A take that stops before the clip does: the angle runs to the take's end, then the clip carries on as it was.
  if (takeEnd < songStart + target.duration - half && !cut(target, takeEnd - scene.start + p.offset)) return { ok: false, reason: 'This take ends too soon after this point.' }
  if (takeIn(take, songStart, target.duration, fps) === null) return { ok: false, reason: 'This take does not cover this part of the song.' }
  // The clip from the switch: restack the takes in sync for its new start, then bring the chosen one forward.
  stackTakes(target, songStart, takes, fps)
  const alt = target.alts?.find((k) => k.kind === 'take' && k.sourceId === take.sourceId)
  if (!alt || !selectKeepingKinds(target, alt.id, takes)) return { ok: false, reason: 'A clip can hold no more alternates.' }
  // The angle it replaced (now stacked) gets its in point re-synced too when it is a take.
  stackTakes(target, songStart, takes, fps)
  settleEdits(a, fps)
  return { ok: true, split }
}
