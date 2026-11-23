/**
 * Auto Montage core (AU-montage-core, NF-1). Pure and deterministic: no Electron, React, files or network.
 *
 * Pipeline: `scoreShot` (explainable 0..1 score from whatever analysis exists) -> `planAutoMontage` (drops excluded
 * and duplicate shots, honours kept shots, places cuts on the song's beat grid via `beatGrid`, picks the best shot per
 * slot, fixed-seed tie-breaks) -> an `EdlEntry` list that says why each shot was chosen, plus ordinary ops batches
 * (`scene.add` + `clip.add`, chunked by `montagePlan.chunk`) so the result is a normal editable timeline and the whole
 * thing is one undo step per batch through the ops registry. Beats come from the existing beat sources (callers pass
 * `beats`/`downbeats`); this module never analyses audio and never starts the audio service, so video-only projects
 * are unaffected. Protected media: callers set `protectedAssets`; those shots are refused, never scored or listed.
 * `applyMontageOp` is the keep / exclude / more-of / less-of / regenerate state machine (immutable state in, state out).
 */
import type { Batch, OpCall } from '../oplayer/types'
import { chunk } from '../assistant/montagePlan'
import { rng } from '../timeline'
import { beatGrid, type BeatStep } from './cutToBeat'

export const MIN_TARGET = 5
export const MAX_TARGET = 3600
export const MAX_CUTS = 400
const MIN_SLOT = 0.4
const IMAGE_SECONDS = 4

export interface ShotFeatures {
  /** Each 0..1, higher = better; unknown = not scored. */
  sharpness?: number
  exposure?: number
  /** Amount of motion (0 static .. 1 busy); mild motion scores best. */
  motion?: number
  /** Camera shake 0..1, lower is better. */
  shake?: number
  /** Subjects (faces, people) found, 0..1. */
  subjects?: number
  /** Audio events / speech worth keeping, 0..1. */
  audioEvents?: number
}

export interface ShotMoment {
  /** Source seconds. */
  start: number
  end: number
  /** 0..1 peak interest. */
  score: number
}

export interface Shot {
  assetId: string
  kind: 'video' | 'image'
  seconds: number | null
  features?: ShotFeatures
  moments?: ShotMoment[]
  tags?: string[]
  /** Shots with the same group are near-duplicates; only the best of a group is used. */
  duplicateGroup?: string
}

export interface SongSection {
  start: number
  end: number
  /** 0..1 energy; high = faster cutting. */
  energy: number
}

export interface MontageState {
  seed: number
  targetSeconds: number
  /** Shots always used (first), in this order. */
  keep: string[]
  /** Shots never used. */
  exclude: string[]
  /** Tag -> bias in -1..1 (more / less of). */
  tagBias: Record<string, number>
}

export interface AutoMontageInput {
  state: MontageState
  shots: readonly Shot[]
  beats?: readonly number[]
  downbeats?: readonly number[]
  beatsPerBar?: number
  /** Default cut grid when no sections are given. */
  step?: BeatStep
  sections?: readonly SongSection[]
  /** Seconds per cut when there are no beats. */
  fallbackCutSeconds?: number
  /** Asset ids of protected media: refused outright. */
  protectedAssets?: readonly string[]
  existing?: { cardIds: readonly string[] }
}

export interface EdlEntry {
  index: number
  assetId: string
  /** Program time, seconds. */
  start: number
  duration: number
  /** Advisory source in-point (best moment); clip.add cannot set it yet. */
  sourceStart: number
  score: number
  onBeat: boolean
  why: string[]
}

export interface AutoMontageStats {
  seconds: number
  cuts: number
  assetsUsed: number
  assetsAvailable: number
  onBeat: number
  excluded: number
  duplicates: number
}

export type AutoMontagePlan =
  | { ok: true; edl: EdlEntry[]; batches: Batch[]; stats: AutoMontageStats; notes: string[] }
  | { ok: false; reason: 'bad-target' | 'no-material' | 'protected'; message: string }

export const newMontageState = (targetSeconds: number, seed = 1): MontageState => ({ seed, targetSeconds, keep: [], exclude: [], tagBias: {} })

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))
const r3 = (n: number): number => Math.round(n * 1000) / 1000
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 1) : null)

// ---- scoring ---------------------------------------------------------------------------------------

export interface ScoreResult {
  score: number
  why: string[]
}

/** Explainable 0..1 score: weighted mean of the signals that exist, plus tag bias. Unknown signals are skipped. */
export function scoreShot(shot: Shot, tagBias: Readonly<Record<string, number>> = {}): ScoreResult {
  const f = shot.features ?? {}
  const parts: [string, number | null, number][] = [
    ['sharp', num(f.sharpness), 2],
    ['well exposed', num(f.exposure), 1.5],
    ['steady', f.shake === undefined ? null : 1 - (num(f.shake) ?? 0), 1.5],
    ['subject in frame', num(f.subjects), 2],
    ['audio event', num(f.audioEvents), 1],
    // Mild motion is best: peak at 0.4, zero at 0 and 1.
    ['lively', f.motion === undefined ? null : 1 - Math.min(1, Math.abs((num(f.motion) ?? 0) - 0.4) / 0.6), 1]
  ]
  let sum = 0
  let w = 0
  const why: string[] = []
  for (const [label, v, weight] of parts) {
    if (v === null) continue
    sum += v * weight
    w += weight
    if (v >= 0.7) why.push(label)
  }
  let score = w > 0 ? sum / w : 0.5
  if (w === 0) why.push('no analysis (neutral)')
  for (const t of shot.tags ?? []) {
    const b = tagBias[t.toLowerCase()]
    if (typeof b === 'number' && b !== 0) {
      score += clamp(b, -1, 1) * 0.3
      why.push(b > 0 ? `more of ${t}` : `less of ${t}`)
    }
  }
  return { score: r3(clamp(score, 0, 1)), why }
}

function shotLen(s: Shot): number {
  return s.kind === 'image' ? IMAGE_SECONDS : Math.min(s.seconds ?? 0, 86_400)
}

function usable(s: Shot): boolean {
  if (typeof s.assetId !== 'string' || !s.assetId || s.assetId.length > 120) return false
  return s.kind === 'image' || (s.kind === 'video' && typeof s.seconds === 'number' && Number.isFinite(s.seconds) && s.seconds >= MIN_SLOT)
}

/** Best moment start for a slot of `len` seconds: the highest-scoring moment that still fits, else the shot start. */
export function pickMoment(shot: Shot, len: number): { start: number; why: string | null } {
  const total = shot.seconds ?? 0
  if (shot.kind === 'image' || total <= len) return { start: 0, why: null }
  let best: ShotMoment | null = null
  for (const m of shot.moments ?? []) {
    if (!(m.score >= 0) || !(m.end > m.start) || m.start < 0 || m.start >= total) continue
    if (!best || m.score > best.score) best = m
  }
  if (!best) return { start: 0, why: null }
  const start = clamp(best.start, 0, Math.max(0, total - len))
  return { start: r3(start), why: 'best moment' }
}

// ---- cut slots -------------------------------------------------------------------------------------

interface Slot {
  start: number
  duration: number
  onBeat: boolean
}

function stepForEnergy(e: number): BeatStep {
  return e >= 0.66 ? 1 : e >= 0.33 ? 2 : 4
}

/** Cut slots covering [0, target]: beat-grid cuts (by section energy when sections exist), else even cuts. */
function buildSlots(input: AutoMontageInput, target: number): Slot[] {
  const beats = (input.beats ?? []).filter((b) => Number.isFinite(b) && b >= 0).sort((a, b) => a - b)
  const cuts: number[] = [0]
  let onGrid = beats.length >= 2
  if (onGrid) {
    const bpb = input.beatsPerBar ?? 4
    const down = input.downbeats ?? []
    const secs = input.sections ?? []
    const gridFor = (step: BeatStep): number[] => beatGrid(beats, down, bpb, step)
    const base = gridFor(input.step ?? 2)
    const pool = secs.length
      ? [...new Set(secs.flatMap((s) => gridFor(stepForEnergy(s.energy)).filter((t) => t >= s.start && t < s.end)))].sort((a, b) => a - b)
      : base
    for (const t of pool) if (t > cuts[cuts.length - 1] + MIN_SLOT && t < target - MIN_SLOT) cuts.push(t)
    if (cuts.length < 2) onGrid = false
  }
  if (!onGrid) {
    const each = Math.max(MIN_SLOT, input.fallbackCutSeconds ?? 3)
    for (let t = each; t < target - MIN_SLOT; t += each) cuts.push(t)
  }
  cuts.push(target)
  const slots: Slot[] = []
  for (let i = 0; i < cuts.length - 1 && slots.length < MAX_CUTS; i++) slots.push({ start: cuts[i], duration: cuts[i + 1] - cuts[i], onBeat: onGrid && i > 0 })
  // The last slot always ends on `target`.
  if (slots.length && slots.length === cuts.length - 1) slots[slots.length - 1].duration = target - slots[slots.length - 1].start
  return slots
}

// ---- the planner -----------------------------------------------------------------------------------

export function planAutoMontage(input: AutoMontageInput): AutoMontagePlan {
  const { state } = input
  const target = state.targetSeconds
  if (!Number.isFinite(target) || target < MIN_TARGET || target > MAX_TARGET) {
    return { ok: false, reason: 'bad-target', message: `The length must be between ${MIN_TARGET} seconds and ${MAX_TARGET / 60} minutes.` }
  }
  const blocked = new Set(input.protectedAssets ?? [])
  const excluded = new Set(state.exclude)
  let excludedN = 0
  const seen = new Set<string>()
  const candidates: { shot: Shot; sc: ScoreResult }[] = []
  for (const s of input.shots) {
    if (!usable(s) || seen.has(s.assetId) || blocked.has(s.assetId)) continue
    seen.add(s.assetId)
    if (excluded.has(s.assetId)) {
      excludedN++
      continue
    }
    candidates.push({ shot: s, sc: scoreShot(s, state.tagBias) })
  }
  if (!candidates.length) {
    return blocked.size && input.shots.some((s) => blocked.has(s.assetId))
      ? { ok: false, reason: 'protected', message: 'Protected media cannot be used for Auto Montage.' }
      : { ok: false, reason: 'no-material', message: 'There is no usable video or picture to build a montage from.' }
  }

  // Duplicates: keep the best of each group (a kept shot always wins).
  const keepSet = new Set(state.keep)
  const bestOf = new Map<string, { shot: Shot; sc: ScoreResult }>()
  const singles: { shot: Shot; sc: ScoreResult }[] = []
  for (const c of candidates) {
    const g = c.shot.duplicateGroup
    if (!g) {
      singles.push(c)
      continue
    }
    const cur = bestOf.get(g)
    const better = !cur || (keepSet.has(c.shot.assetId) && !keepSet.has(cur.shot.assetId)) || (keepSet.has(c.shot.assetId) === keepSet.has(cur.shot.assetId) && c.sc.score > cur.sc.score)
    if (better) bestOf.set(g, c)
  }
  const pool = [...singles, ...bestOf.values()]
  const duplicates = candidates.length - pool.length

  // Fixed-seed jitter breaks ties; kept shots go first in the order given, the rest by score.
  const rand = rng(state.seed)
  const ranked = pool
    .map((c, i) => ({ ...c, i, j: rand() * 0.02 }))
    .sort((a, b) => {
      const ka = state.keep.indexOf(a.shot.assetId)
      const kb = state.keep.indexOf(b.shot.assetId)
      if (ka >= 0 || kb >= 0) return ka >= 0 && kb >= 0 ? ka - kb : ka >= 0 ? -1 : 1
      return b.sc.score + b.j - (a.sc.score + a.j) || a.i - b.i
    })

  const slots = buildSlots(input, target)
  const edl: EdlEntry[] = []
  const used = new Map<string, number>()
  const notes: string[] = []
  for (const slot of slots) {
    // Prefer an unused shot long enough for the slot; then any unused; then the least-used (best score first).
    const fits = (c: (typeof ranked)[number]): boolean => shotLen(c.shot) + 1e-6 >= slot.duration
    const pick =
      ranked.find((c) => !used.has(c.shot.assetId) && fits(c)) ??
      ranked.find((c) => !used.has(c.shot.assetId)) ??
      [...ranked].sort((a, b) => (used.get(a.shot.assetId) ?? 0) - (used.get(b.shot.assetId) ?? 0) || 0)[0]
    const len = Math.max(MIN_SLOT * 0.1, Math.min(slot.duration, shotLen(pick.shot)))
    const times = used.get(pick.shot.assetId) ?? 0
    used.set(pick.shot.assetId, times + 1)
    const why = [...pick.sc.why]
    if (keepSet.has(pick.shot.assetId)) why.unshift('kept by you')
    if (times > 0) why.push('reused (not enough material)')
    const moment = pickMoment(pick.shot, len)
    if (moment.why) why.push(moment.why)
    if (slot.onBeat) why.push('cut on the beat')
    edl.push({ index: edl.length, assetId: pick.shot.assetId, start: r3(slot.start), duration: r3(len), sourceStart: moment.start, score: pick.sc.score, onBeat: slot.onBeat, why })
  }
  // A short shot can leave the program shorter than the target: close up the program times and say so.
  let t = 0
  for (const e of edl) {
    e.start = r3(t)
    t += e.duration
  }
  if (Math.abs(t - target) > 0.05) notes.push(`Short material: the montage is ${r3(t)} s instead of ${target} s.`)
  if (edl.some((e) => e.why.includes('reused (not enough material)'))) notes.push('Some shots are used more than once because there is not enough material.')

  // Ordinary ops: one scene + one clip per cut (an editable timeline, not a black box).
  const taken = new Set(input.existing?.cardIds ?? [])
  const nextCard = (): string => {
    let n = 1
    while (taken.has(`card${n}`)) n++
    taken.add(`card${n}`)
    return `card${n}`
  }
  const ops: OpCall[] = []
  const add = (op: string, args: Record<string, unknown>): void => {
    ops.push({ id: `o${ops.length + 1}`, op, args: args as never })
  }
  for (const e of edl) {
    const id = nextCard()
    add('scene.add', { duration: e.duration, color: '#000000', cols: 1, rows: 1 })
    add('clip.add', { scene: id, panel: 'p1', asset: e.assetId, seconds: e.duration })
  }
  const batches = chunk(ops, `Auto Montage (${Math.round(t)} s)`)

  return {
    ok: true,
    edl,
    batches,
    stats: { seconds: r3(t), cuts: edl.length, assetsUsed: used.size, assetsAvailable: pool.length, onBeat: edl.filter((e) => e.onBeat).length, excluded: excludedN, duplicates },
    notes
  }
}

// ---- keep / exclude / more / less / regenerate -----------------------------------------------------

export type MontageOp =
  | { op: 'regenerate' }
  | { op: 'keep'; assetId: string }
  | { op: 'exclude'; assetId: string }
  | { op: 'restore'; assetId: string }
  | { op: 'moreOf'; tag: string }
  | { op: 'lessOf'; tag: string }
  | { op: 'setTarget'; seconds: number }

const BIAS_STEP = 0.5

/** Returns the next state; never mutates. Keep and exclude are mutually exclusive. Each call is one undoable step. */
export function applyMontageOp(s: MontageState, o: MontageOp): MontageState {
  switch (o.op) {
    case 'regenerate':
      return { ...s, seed: s.seed + 1 }
    case 'keep':
      return { ...s, keep: s.keep.includes(o.assetId) ? s.keep : [...s.keep, o.assetId], exclude: s.exclude.filter((x) => x !== o.assetId) }
    case 'exclude':
      return { ...s, exclude: s.exclude.includes(o.assetId) ? s.exclude : [...s.exclude, o.assetId], keep: s.keep.filter((x) => x !== o.assetId) }
    case 'restore':
      return { ...s, exclude: s.exclude.filter((x) => x !== o.assetId) }
    case 'moreOf':
    case 'lessOf': {
      const tag = o.tag.trim().toLowerCase().slice(0, 30)
      if (!tag) return s
      const next = clamp((s.tagBias[tag] ?? 0) + (o.op === 'moreOf' ? BIAS_STEP : -BIAS_STEP), -1, 1)
      return { ...s, tagBias: { ...s.tagBias, [tag]: next } }
    }
    case 'setTarget':
      return Number.isFinite(o.seconds) ? { ...s, targetSeconds: clamp(o.seconds, MIN_TARGET, MAX_TARGET) } : s
  }
}

/** Reads a saved state, tolerating missing / unknown fields (old projects have none: returns null). */
export function parseMontageState(v: unknown): MontageState | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const r = v as Record<string, unknown>
  if (typeof r.targetSeconds !== 'number' || !Number.isFinite(r.targetSeconds)) return null
  const strs = (x: unknown): string[] => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string').slice(0, 500) : [])
  const bias: Record<string, number> = {}
  if (r.tagBias && typeof r.tagBias === 'object') for (const [k, b] of Object.entries(r.tagBias as object)) if (typeof b === 'number' && Number.isFinite(b)) bias[k.slice(0, 30)] = clamp(b, -1, 1)
  return {
    seed: typeof r.seed === 'number' && Number.isFinite(r.seed) ? Math.floor(r.seed) : 1,
    targetSeconds: clamp(r.targetSeconds, MIN_TARGET, MAX_TARGET),
    keep: strs(r.keep),
    exclude: strs(r.exclude),
    tagBias: bias
  }
}
