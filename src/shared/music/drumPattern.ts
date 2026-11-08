/** DAW-D12 cp1: drum pattern model (steps with velocity, probability, ratchets) and deterministic event generation.
 *  Pure: no UI, no audio, no scheduler. Playback and MIDI conversion consume `drumPatternEvents` output; they do not
 *  implement their own timing. Unknown fields are preserved on validation. */
import { isInt, isMusicId, isObj } from './check'
import { TICKS_PER_QUARTER } from './timebase'

export const DRUM_PATTERN_FORMAT_VERSION = 1
export const DRUM_LIMITS = { steps: 64, rows: 32, patterns: 32, ratchet: 4, velocity: 127, name: 64, stepTicksMax: TICKS_PER_QUARTER * 4 } as const
/** Default step grid: sixteenth notes. */
export const DEFAULT_DRUM_STEP_TICKS = TICKS_PER_QUARTER / 4

export interface DrumStep {
  on: boolean
  /** 1..127 */
  velocity: number
  /** Integer percent 0..100. 100 always plays when on; 0 never plays. */
  probability: number
  /** Evenly spaced hits inside the step, 1..4. */
  ratchet: number
  [unknown: string]: unknown
}
export interface DrumRow {
  id: string
  name: string
  /** MIDI note number 0..127 (drum map pitch). */
  pitch: number
  /** Exactly `length` steps. */
  steps: DrumStep[]
  [unknown: string]: unknown
}
export interface DrumPattern {
  formatVersion: number
  id: string
  /** Number of steps in one cycle, 1..64. */
  length: number
  /** Ticks per step, 1..TICKS_PER_QUARTER*4 and at least DRUM_LIMITS.ratchet so every ratchet hit is distinct. */
  stepTicks: number
  rows: DrumRow[]
  [unknown: string]: unknown
}
export interface DrumEvent { tick: number; duration: number; pitch: number; velocity: number; rowId: string }

export const emptyDrumStep = (): DrumStep => ({ on: false, velocity: 100, probability: 100, ratchet: 1 })

export function createDrumPattern(id: string, length = 16, stepTicks = DEFAULT_DRUM_STEP_TICKS): DrumPattern {
  requireDrum(isMusicId(id), 'Drum pattern id invalid')
  requireDrum(isInt(length) && length >= 1 && length <= DRUM_LIMITS.steps, 'Drum pattern length out of range')
  return { formatVersion: DRUM_PATTERN_FORMAT_VERSION, id, length, stepTicks, rows: [] }
}

export function addDrumRow(p: DrumPattern, row: { id: string; name: string; pitch: number }): DrumPattern {
  requireDrum(p.rows.length < DRUM_LIMITS.rows, 'Too many drum rows')
  requireDrum(!p.rows.some((r) => r.id === row.id), 'Duplicate drum row id')
  const next: DrumRow = { id: row.id, name: row.name, pitch: row.pitch, steps: Array.from({ length: p.length }, emptyDrumStep) }
  const out = { ...p, rows: [...p.rows, next] }
  validateDrumPattern(out)
  return out
}

function requireDrum(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}
const whole = (v: unknown, min: number, max: number): v is number => isInt(v) && v >= min && v <= max

/** Validate without normalizing or dropping unknown fields. Throws with a plain message on the first problem. */
export function validateDrumPattern(raw: unknown): DrumPattern {
  requireDrum(isObj(raw), 'Drum pattern must be an object')
  requireDrum(raw.formatVersion === DRUM_PATTERN_FORMAT_VERSION, `Drum pattern format ${String(raw.formatVersion)} is unsupported`)
  requireDrum(isMusicId(raw.id), 'Drum pattern id invalid')
  requireDrum(whole(raw.length, 1, DRUM_LIMITS.steps), 'Drum pattern length out of range')
  requireDrum(whole(raw.stepTicks, DRUM_LIMITS.ratchet, DRUM_LIMITS.stepTicksMax), 'Drum step length out of range')
  requireDrum(Array.isArray(raw.rows) && raw.rows.length <= DRUM_LIMITS.rows, 'Drum rows missing or over cap')
  const ids = new Set<string>()
  for (const r of raw.rows) {
    requireDrum(isObj(r) && isMusicId(r.id) && !ids.has(r.id as string), 'Invalid or duplicate drum row id')
    ids.add(r.id as string)
    requireDrum(typeof r.name === 'string' && r.name.length <= DRUM_LIMITS.name, 'Drum row name invalid')
    requireDrum(whole(r.pitch, 0, 127), 'Drum row pitch invalid')
    requireDrum(Array.isArray(r.steps) && r.steps.length === raw.length, 'Drum row must have one entry per step')
    for (const s of r.steps) {
      requireDrum(isObj(s) && typeof s.on === 'boolean', 'Drum step on flag invalid')
      requireDrum(whole(s.velocity, 1, DRUM_LIMITS.velocity), 'Drum step velocity invalid')
      requireDrum(whole(s.probability, 0, 100), 'Drum step probability invalid')
      requireDrum(whole(s.ratchet, 1, DRUM_LIMITS.ratchet), 'Drum step ratchet invalid')
    }
  }
  return raw as unknown as DrumPattern
}

/** FNV-1a 32-bit hash of a string: stable across platforms and runs. */
function hash32(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h >>> 0
}
/** Deterministic draw in [0, 1) for one (seed, cycle, row, step). mulberry32 over the hash. */
export function drumDraw(seed: string, cycle: number, rowId: string, step: number): number {
  let a = hash32(`${seed}|${cycle}|${rowId}|${step}`)
  a = (a + 0x6d2b79f5) >>> 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/**
 * Events for one cycle of the pattern, starting at `cycle * length * stepTicks`. A step plays when it is on and its
 * probability draw passes (same seed + cycle always gives the same result). Ratchets split the step into equal hits,
 * each with a half-step gate capped to the sub-hit length. Sorted by tick, then pitch, then row id.
 */
export function drumPatternEvents(raw: DrumPattern, opts: { seed: string; cycle?: number }): DrumEvent[] {
  const p = validateDrumPattern(raw)
  const cycle = opts.cycle ?? 0
  requireDrum(isInt(cycle) && cycle >= 0, 'Drum cycle must be a non-negative integer')
  const base = cycle * p.length * p.stepTicks
  const out: DrumEvent[] = []
  for (const row of p.rows) {
    row.steps.forEach((s, i) => {
      if (!s.on || s.probability === 0) return
      if (s.probability < 100 && drumDraw(opts.seed, cycle, row.id, i) * 100 >= s.probability) return
      const sub = Math.floor(p.stepTicks / s.ratchet)
      for (let k = 0; k < s.ratchet; k++) {
        out.push({
          tick: base + i * p.stepTicks + k * sub,
          duration: Math.max(1, Math.min(sub, Math.floor(sub / 2))),
          pitch: row.pitch,
          velocity: s.velocity,
          rowId: row.id,
        })
      }
    })
  }
  return out.sort((a, b) => a.tick - b.tick || a.pitch - b.pitch || (a.rowId < b.rowId ? -1 : a.rowId > b.rowId ? 1 : 0))
}

/** DAW-D12b cp1: the step fields a command may change. Anything else on the step is kept as it is. */
export interface DrumStepPatch { on?: boolean; velocity?: number; probability?: number; ratchet?: number }

/** Returns a new pattern with one step changed. Throws when the result is not valid; never mutates the input. */
export function setDrumStep(raw: DrumPattern, rowId: string, index: number, patch: DrumStepPatch): DrumPattern {
  const p = validateDrumPattern(raw)
  requireDrum(isInt(index) && index >= 0 && index < p.length, 'Drum step index out of range')
  requireDrum(p.rows.some((r) => r.id === rowId), 'No such drum row')
  const out: DrumPattern = {
    ...p,
    rows: p.rows.map((r) => (r.id !== rowId ? r : { ...r, steps: r.steps.map((s, j) => (j === index ? { ...s, ...patch } : s)) })),
  }
  return validateDrumPattern(out)
}

/** DAW-D12b cp3: the keyboard cycle for a step's probability (P) and ratchet (R), and the Shift+arrow velocity step. */
export const DRUM_PROBABILITY_CYCLE: readonly number[] = [0, 25, 50, 75, 100]
export const DRUM_VELOCITY_KEY_STEP = 8
/** The next probability after `p` in the cycle; 100 wraps to 0, and an off-cycle value moves to the next larger step. */
export function nextDrumProbability(p: number): number {
  return DRUM_PROBABILITY_CYCLE.find((v) => v > p) ?? 0
}
/** 1 -> 2 -> 3 -> 4 -> 1. */
export function nextDrumRatchet(r: number): number {
  return r >= DRUM_LIMITS.ratchet ? 1 : r + 1
}
/** Velocity moved by one keyboard step, kept inside 1..127. */
export function stepDrumVelocity(v: number, dir: 1 | -1): number {
  return Math.max(1, Math.min(DRUM_LIMITS.velocity, v + dir * DRUM_VELOCITY_KEY_STEP))
}
export interface DrumCursor { row: number; step: number }
/** Arrow, Home and End move the step cursor inside the grid; any other key returns null (not handled). */
export function moveDrumCursor(c: DrumCursor, key: string, rows: number, length: number): DrumCursor | null {
  switch (key) {
    case 'ArrowLeft': return { row: c.row, step: Math.max(0, c.step - 1) }
    case 'ArrowRight': return { row: c.row, step: Math.min(length - 1, c.step + 1) }
    case 'ArrowUp': return { row: Math.max(0, c.row - 1), step: c.step }
    case 'ArrowDown': return { row: Math.min(Math.max(0, rows - 1), c.row + 1), step: c.step }
    case 'Home': return { row: c.row, step: 0 }
    case 'End': return { row: c.row, step: Math.max(0, length - 1) }
    default: return null
  }
}

/** DAW-D12b cp2: channel 10 (index 9), the General MIDI drum channel. */
export const DRUM_MIDI_CHANNEL = 9

/** DAW-D14: the most consecutive cycles one converted clip may hold (a clip is one undo step, so it stays small). */
export const DRUM_CLIP_REPEAT_MAX = 16

/**
 * The notes of `repeat` consecutive cycles (starting at `cycle`) as a MIDI clip body: ticks are relative to the clip start,
 * so the first event of cycle `cycle` is at tick 0. Built from `drumPatternEvents` only, so the clip and playback always
 * agree for the same seed and cycle. `repeat` 1 is one cycle (the D12b behaviour). Never mutates `raw`.
 */
export function drumPatternMidiNotes(raw: DrumPattern, opts: { seed: string; cycle?: number; repeat?: number }): { lengthTicks: number; notes: Array<{ id: string; tick: number; duration: number; channel: number; pitch: number; velocity: number }> } {
  const p = validateDrumPattern(raw)
  const cycle = opts.cycle ?? 0
  const repeat = opts.repeat ?? 1
  if (!Number.isInteger(repeat) || repeat < 1 || repeat > DRUM_CLIP_REPEAT_MAX) throw new Error(`repeat must be a whole number from 1 to ${DRUM_CLIP_REPEAT_MAX}`)
  const cycleTicks = p.length * p.stepTicks
  const notes: Array<{ id: string; tick: number; duration: number; channel: number; pitch: number; velocity: number }> = []
  for (let k = 0; k < repeat; k++) {
    const base = (cycle + k) * cycleTicks
    for (const e of drumPatternEvents(p, { seed: opts.seed, cycle: cycle + k })) {
      notes.push({ id: `n${notes.length}`, tick: e.tick - base + k * cycleTicks, duration: e.duration, channel: DRUM_MIDI_CHANNEL, pitch: e.pitch, velocity: e.velocity })
    }
  }
  return { lengthTicks: repeat * cycleTicks, notes }
}

/** DAW-D14b: structural view of a MIDI clip (kept free of midi.ts so the dependency stays one way). */
export interface DrumClipLike {
  id: string; trackId: string; startTick: number; lengthTicks: number
  notes: Array<{ id: string; tick: number; duration: number; channel: number; pitch: number; velocity: number; [k: string]: unknown }>
  events: Array<{ id: string; tick: number; [k: string]: unknown }>
  [unknown: string]: unknown
}

/** DAW-D14b: the link a converted clip carries (stored as unknown-safe clip fields). Null for any clip not made from a pattern. */
export function drumClipLink(c: { [k: string]: unknown }): { patternId: string; cycle: number; repeat: number } | null {
  if (typeof c.drumPatternId !== 'string' || !Number.isInteger(c.drumCycle) || !Number.isInteger(c.drumRepeat)) return null
  return { patternId: c.drumPatternId, cycle: c.drumCycle as number, repeat: c.drumRepeat as number }
}

/**
 * DAW-D14b: reads a one-cycle MIDI clip back onto `raw`: every note must sit on a step start and use a row's pitch. Turns those
 * steps on with the note velocity. Probability and ratchet are NOT recovered (MIDI carries neither) and existing values stay.
 * Throws a plain reason on any mismatch; never mutates `raw`.
 */
export function drumPatternFromMidiClip(raw: DrumPattern, clip: DrumClipLike): DrumPattern {
  const p = validateDrumPattern(raw)
  const cycleTicks = p.length * p.stepTicks
  requireDrum(clip.lengthTicks === cycleTicks, `the clip is ${clip.lengthTicks} ticks long; the pattern cycle is ${cycleTicks}`)
  let next = p
  for (const n of clip.notes) {
    const row = p.rows.find((r) => r.pitch === n.pitch)
    requireDrum(!!row, `note pitch ${n.pitch} has no row in the pattern`)
    requireDrum(n.tick % p.stepTicks === 0, 'a note is off the pattern step grid')
    next = setDrumStep(next, row!.id, n.tick / p.stepTicks, { on: true, velocity: n.velocity })
  }
  return next
}

/**
 * DAW-D14b: merges clips of one track that were made from the same pattern and are contiguous both in time and in cycles.
 * Returns the new clip list (merged clip keeps the first id) or null when nothing can merge. Merged repeat stays within
 * DRUM_CLIP_REPEAT_MAX. Never mutates `clips`.
 */
export function consolidateDrumClipList<C extends DrumClipLike>(clips: readonly C[], trackId: string): C[] | null {
  const mine = clips.filter((c) => c.trackId === trackId && drumClipLink(c)).sort((a, b) => a.startTick - b.startTick)
  const merged = new Map<string, C>()
  const dropped = new Set<string>()
  let tail: C | null = null as C | null
  for (const c of mine) {
    const link = drumClipLink(c)!
    const tl: { patternId: string; cycle: number; repeat: number } | null = tail ? drumClipLink(tail) : null
    if (tail && tl && tl.patternId === link.patternId && tail.startTick + tail.lengthTicks === c.startTick && tl.cycle + tl.repeat === link.cycle && tl.repeat + link.repeat <= DRUM_CLIP_REPEAT_MAX) {
      const off = tail.lengthTicks
      const notes = [...tail.notes, ...c.notes.map((n) => ({ ...n, tick: n.tick + off }))].map((n, i) => ({ ...n, id: `n${i}` }))
      const events = [...tail.events, ...c.events.map((e) => ({ ...e, tick: e.tick + off }))].map((e, i) => ({ ...e, id: `e${i}` }))
      tail = { ...tail, lengthTicks: tail.lengthTicks + c.lengthTicks, notes, events, drumRepeat: tl.repeat + link.repeat }
      merged.set(tail.id, tail)
      dropped.add(c.id)
    } else tail = c
  }
  if (dropped.size === 0) return null
  return clips.filter((c) => !dropped.has(c.id)).map((c) => merged.get(c.id) ?? c)
}

/** Validates a stored `drumPatterns` list: capped, unique ids, every pattern valid. Never mutates. */
export function validateDrumPatternList(raw: unknown): DrumPattern[] {
  requireDrum(Array.isArray(raw) && raw.length <= DRUM_LIMITS.patterns, 'Drum patterns missing or over cap')
  const ids = new Set<string>()
  for (const p of raw) {
    const v = validateDrumPattern(p)
    requireDrum(!ids.has(v.id), 'Duplicate drum pattern id')
    ids.add(v.id)
  }
  return raw as DrumPattern[]
}
