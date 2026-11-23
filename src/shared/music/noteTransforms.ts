/** DAW-D6: pure, deterministic note-timing transforms (quantize, humanize, swing, groove).
 * Data-only: no clock, device or UI. Ticks stay integer; durations never change; original notes are never mutated.
 * Preview = transformNotes (returns new objects). Apply = transformMidiCommand (one batch = one undo step). */
import { validateMidiData, type MidiClip, type MidiNote } from './midi'
import { TICKS_PER_QUARTER } from './timebase'

/** Grid sizes in ticks. */
export const TRANSFORM_GRIDS = { '1/4': TICKS_PER_QUARTER, '1/8': TICKS_PER_QUARTER / 2, '1/16': TICKS_PER_QUARTER / 4, '1/32': TICKS_PER_QUARTER / 8 } as const
export type TransformGrid = keyof typeof TRANSFORM_GRIDS

/** Groove templates: per-step offsets in thousandths of one grid step (0..999), cycled over successive grid lines. */
export const GROOVE_TEMPLATES = {
  straight: [0],
  mpc: [0, 60, 0, 60],
  shuffle: [0, 330, 0, 330],
  dotted: [0, 120, 0, 240],
} as const
export type GrooveTemplate = keyof typeof GROOVE_TEMPLATES

export type Transform =
  | { type: 'quantize'; grid: TransformGrid; strength: number }
  | { type: 'humanize'; seed: number; timingTicks: number; velocity: number }
  | { type: 'swing'; grid: TransformGrid; amount: number }
  | { type: 'groove'; grid: TransformGrid; template: GrooveTemplate; strength: number }

const pct = (v: number, name: string): number => {
  if (!Number.isSafeInteger(v) || v < 0 || v > 100) throw new Error(`Invalid ${name}`)
  return v
}
const gridTicks = (g: string): number => {
  if (!Object.prototype.hasOwnProperty.call(TRANSFORM_GRIDS, g)) throw new Error('Invalid grid')
  return TRANSFORM_GRIDS[g as TransformGrid]
}

/** Mulberry32: integer seed -> deterministic float stream in [0, 1). Same seed, same stream. */
export function seededRandom(seed: number): () => number {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Invalid seed')
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const withTick = (n: MidiNote, tick: number): MidiNote => ({ ...n, tick: Math.max(0, Math.round(tick)) })

/** Move each start toward its nearest grid line by `strength` percent. Durations are untouched. */
export function quantizeNotes(notes: readonly MidiNote[], grid: TransformGrid, strength: number): MidiNote[] {
  const g = gridTicks(grid), s = pct(strength, 'strength') / 100
  return notes.map(n => {
    const target = Math.round(n.tick / g) * g
    return withTick(n, n.tick + (target - n.tick) * s)
  })
}

/** Random timing (+/- timingTicks) and velocity (+/- velocity) per note. Draws are made for every note in clip order so a seed repeats exactly. */
export function humanizeNotes(notes: readonly MidiNote[], t: { seed: number; timingTicks: number; velocity: number }): MidiNote[] {
  const rnd = seededRandom(t.seed)
  if (!Number.isSafeInteger(t.timingTicks) || t.timingTicks < 0 || t.timingTicks > TICKS_PER_QUARTER / 2) throw new Error('Invalid timing')
  if (!Number.isSafeInteger(t.velocity) || t.velocity < 0 || t.velocity > 127) throw new Error('Invalid velocity')
  return notes.map(n => {
    const dt = Math.round((rnd() * 2 - 1) * t.timingTicks)
    const dv = Math.round((rnd() * 2 - 1) * t.velocity)
    return { ...withTick(n, n.tick + dt), velocity: Math.min(127, Math.max(1, n.velocity + dv)) }
  })
}

/** Swing: notes whose nearest grid line is an odd (off-beat) cell move later by up to grid/3 (100% = 2:1 triplet feel). */
export function swingNotes(notes: readonly MidiNote[], grid: TransformGrid, amount: number): MidiNote[] {
  const g = gridTicks(grid), shift = (g * pct(amount, 'swing')) / 300
  return notes.map(n => (Math.round(n.tick / g) % 2 === 1 ? withTick(n, n.tick + shift) : n))
}

/** Groove: each note's grid index selects a template step; the offset is scaled by strength percent. */
export function grooveNotes(notes: readonly MidiNote[], grid: TransformGrid, template: GrooveTemplate, strength: number): MidiNote[] {
  const g = gridTicks(grid), s = pct(strength, 'strength') / 100
  if (!Object.prototype.hasOwnProperty.call(GROOVE_TEMPLATES, template)) throw new Error('Invalid groove template')
  const steps = GROOVE_TEMPLATES[template]
  return notes.map(n => {
    const idx = Math.round(n.tick / g)
    const step = ((idx % steps.length) + steps.length) % steps.length
    return withTick(n, n.tick + ((g * steps[step]) / 1000) * s)
  })
}

/** Pure preview: returns the transformed copy of the selected notes (all notes when `ids` is omitted). Input is never mutated. */
export function transformNotes(notes: readonly MidiNote[], t: Transform, ids?: readonly string[]): MidiNote[] {
  const selected = ids ? new Set(ids) : null
  const next: MidiNote[] = t.type === 'quantize' ? quantizeNotes(notes, t.grid, t.strength)
    : t.type === 'humanize' ? humanizeNotes(notes, t)
    : t.type === 'swing' ? swingNotes(notes, t.grid, t.amount)
    : grooveNotes(notes, t.grid, t.template, t.strength)
  return notes.map((n, i) => (!selected || selected.has(n.id) ? { ...next[i], duration: n.duration } : { ...n }))
}

/** Structural subset of `MusicCommand` (model.ts); declared here so this module does not import model.ts (no cycle). */
export type TransformMidiCommand = { op: 'batch'; label: string; commands: Array<{ op: 'midi'; command: { op: 'putClip'; clip: MidiClip } }> }

/** Apply: one batch command (one undo step) replacing the clip. Refuses empty/unknown selections and invalid clip data. */
export function transformMidiCommand(clip: MidiClip, t: Transform, ids?: readonly string[]): TransformMidiCommand {
  if (ids) {
    const existing = new Set(clip.notes.map(n => n.id))
    if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !existing.has(id))) throw new Error('MIDI note selection changed')
  }
  const notes = transformNotes(clip.notes, t, ids)
  const next = { ...clip, notes }
  validateMidiData({ formatVersion: 1, clips: [next] })
  const label = t.type === 'quantize' ? 'Quantize MIDI notes' : t.type === 'humanize' ? 'Humanize MIDI notes' : t.type === 'swing' ? 'Swing MIDI notes' : 'Apply groove to MIDI notes'
  return { op: 'batch', label, commands: [{ op: 'midi', command: { op: 'putClip', clip: next } }] }
}
