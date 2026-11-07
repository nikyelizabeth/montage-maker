/** DAW-D7: pure scale, key, chord and arpeggio tools for MU-3 chord pads and scale lock.
 * Data-only: no clock, device or UI. Pitches are MIDI numbers (0..127); ticks stay integer.
 * Scale lock = scaleLockPitch / lockNotesToScale (pure; returns new objects, input never mutated).
 * Chord pads = chordPitches (voicing) + diatonicChordPads (chord set per key). Arpeggio = arpeggiate. */
import { TICKS_PER_QUARTER } from './timebase'
import { validateMidiData, type MidiClip, type MidiNote } from './midi'
import type { MusicCommand } from './model'

export const PITCH_CLASS_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const

/** Scale interval patterns in semitones above the key root. */
export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
} as const
export type ScaleName = keyof typeof SCALES

/** Chord interval patterns in semitones above the chord root. */
export const CHORD_TYPES = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  dominant7: [0, 4, 7, 10],
  major7: [0, 4, 7, 11],
  minor7: [0, 3, 7, 10],
  halfDiminished7: [0, 3, 6, 10],
} as const
export type ChordType = keyof typeof CHORD_TYPES

export type Voicing = 'close' | 'open' | 'drop2'
export type ArpPattern = 'up' | 'down' | 'upDown' | 'order'
export type LockMode = 'nearest' | 'up' | 'down'

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)
const int = (v: number, lo: number, hi: number, name: string): number => {
  if (!Number.isSafeInteger(v) || v < lo || v > hi) throw new Error(`Invalid ${name}`)
  return v
}
const pc = (root: number): number => ((int(root, 0, 11, 'key root') % 12) + 12) % 12

/** Pitch classes (0..11, ascending) of a key root and scale. */
export function scalePitchClasses(root: number, scale: ScaleName): number[] {
  if (!has(SCALES, scale)) throw new Error('Invalid scale')
  const r = pc(root)
  return [...new Set(SCALES[scale].map(s => (r + s) % 12))].sort((a, b) => a - b)
}

export function isInScale(pitch: number, root: number, scale: ScaleName): boolean {
  return scalePitchClasses(root, scale).includes(((int(pitch, 0, 127, 'pitch') % 12) + 12) % 12)
}

/** Scale lock / fold for one pitch. Moves to the nearest in-scale pitch (ties go down), or the next one up/down.
 * Result stays inside 0..127; if the requested side is out of range it falls back to the other side. */
export function scaleLockPitch(pitch: number, root: number, scale: ScaleName, mode: LockMode = 'nearest'): number {
  int(pitch, 0, 127, 'pitch')
  if (!['nearest', 'up', 'down'].includes(mode)) throw new Error('Invalid lock mode')
  if (isInScale(pitch, root, scale)) return pitch
  const down = (): number | null => { for (let p = pitch - 1; p >= 0; p--) if (isInScale(p, root, scale)) return p; return null }
  const up = (): number | null => { for (let p = pitch + 1; p <= 127; p++) if (isInScale(p, root, scale)) return p; return null }
  if (mode === 'up') return up() ?? down() ?? pitch
  if (mode === 'down') return down() ?? up() ?? pitch
  const d = down(), u = up()
  if (d === null) return u ?? pitch
  if (u === null) return d
  return pitch - d <= u - pitch ? d : u
}

/** Scale lock for notes (piano roll edit or live input). Only pitch changes; ticks, durations and ids are kept.
 * `ids` limits the lock to selected notes; omitted = all notes. */
export function lockNotesToScale(notes: readonly MidiNote[], root: number, scale: ScaleName, ids?: readonly string[]): MidiNote[] {
  const selected = ids ? new Set(ids) : null
  return notes.map(n => (!selected || selected.has(n.id) ? { ...n, pitch: scaleLockPitch(n.pitch, root, scale) } : { ...n }))
}

/** Chord pitches from a root note, chord type, inversion (0 = root position) and voicing. Ascending, all within 0..127.
 * open: the middle note drops an octave. drop2: the second-highest note drops an octave (needs 3+ notes). */
export function chordPitches(rootPitch: number, type: ChordType, opts: { inversion?: number; voicing?: Voicing } = {}): number[] {
  int(rootPitch, 0, 127, 'root pitch')
  if (!has(CHORD_TYPES, type)) throw new Error('Invalid chord type')
  const intervals = CHORD_TYPES[type]
  const inversion = int(opts.inversion ?? 0, 0, intervals.length - 1, 'inversion')
  const voicing: Voicing = opts.voicing ?? 'close'
  if (!['close', 'open', 'drop2'].includes(voicing)) throw new Error('Invalid voicing')
  const notes = intervals.map(i => rootPitch + i)
  for (let k = 0; k < inversion; k++) notes.push(notes.shift()! + 12)
  let out = [...notes]
  if (voicing === 'open' && out.length >= 3) {
    const mid = Math.floor(out.length / 2)
    out[mid] -= 12
  }
  if (voicing === 'drop2') {
    if (out.length < 3) throw new Error('drop2 needs 3+ notes')
    const sorted = [...out].sort((a, b) => a - b)
    const second = sorted[sorted.length - 2]
    out = out.map(p => (p === second ? p - 12 : p))
  }
  out.sort((a, b) => a - b)
  if (out.some(p => p < 0 || p > 127)) throw new Error('Chord out of MIDI range')
  return out
}

export interface ChordPad {
  degree: number
  root: number
  type: ChordType
  name: string
}

const triadType = (ints: number[]): ChordType | null => {
  const key = ints.join(',')
  const found = (Object.keys(CHORD_TYPES) as ChordType[]).find(t => CHORD_TYPES[t].slice(0, 3).join(',') === key && CHORD_TYPES[t].length === 3)
  return found ?? null
}

/** Diatonic triads of a seven-note scale (the chord set for a key): one pad per scale degree.
 * Only seven-note scales qualify (major, minors, modes). Other scales throw. */
export function diatonicChordPads(root: number, scale: ScaleName): ChordPad[] {
  if (!has(SCALES, scale) || SCALES[scale].length !== 7) throw new Error('Diatonic chords need a seven-note scale')
  const r = pc(root)
  const degrees = SCALES[scale].map(s => (r + s) % 12)
  const pads: ChordPad[] = []
  for (let i = 0; i < 7; i++) {
    const a = degrees[i], b = degrees[(i + 2) % 7], c = degrees[(i + 4) % 7]
    const iv = [0, (b - a + 12) % 12, (c - a + 12) % 12]
    const type = triadType(iv)
    if (!type) throw new Error('Unsupported diatonic triad')
    const suffix = type === 'minor' ? 'm' : type === 'diminished' ? 'dim' : type === 'augmented' ? 'aug' : ''
    pads.push({ degree: i + 1, root: a, type, name: `${PITCH_CLASS_NAMES[a]}${suffix}` })
  }
  return pads
}

/** Apply scale lock as one batch command (one undo step). Refuses unknown/duplicate selections and invalid clip data. */
export function scaleLockMidiCommand(clip: MidiClip, root: number, scale: ScaleName, ids?: readonly string[]): MusicCommand {
  if (ids) {
    const existing = new Set(clip.notes.map(n => n.id))
    if (!ids.length || new Set(ids).size !== ids.length || ids.some(id => !existing.has(id))) throw new Error('MIDI note selection changed')
  }
  const next = { ...clip, notes: lockNotesToScale(clip.notes, root, scale, ids) }
  validateMidiData({ formatVersion: 1, clips: [next] })
  return { op: 'batch', label: 'Lock MIDI notes to scale', commands: [{ op: 'midi', command: { op: 'putClip', clip: next } }] }
}

/** Append new notes to a clip as one batch command. Refuses duplicate or already-used ids and invalid clip data. */
function addNotesCommand(clip: MidiClip, added: MidiNote[], label: string): MusicCommand {
  const taken = new Set(clip.notes.map(n => n.id))
  if (added.some(n => taken.has(n.id)) || new Set(added.map(n => n.id)).size !== added.length) throw new Error('Chord note id already exists')
  const next = { ...clip, notes: [...clip.notes, ...added] }
  validateMidiData({ formatVersion: 1, clips: [next] })
  return { op: 'batch', label, commands: [{ op: 'midi', command: { op: 'putClip', clip: next } }] }
}

/** Insert a chord (one note per pitch, same start and length) as one batch command. `idPrefix` makes the new note ids unique.
 * Refuses when the chord would run past the clip end or the ids already exist. */
export function insertChordMidiCommand(clip: MidiClip, pitches: readonly number[], at: { tick: number; duration: number; idPrefix: string; channel?: number; velocity?: number }): MusicCommand {
  if (!pitches.length || pitches.some(p => !Number.isSafeInteger(p) || p < 0 || p > 127)) throw new Error('Invalid chord pitches')
  if (!Number.isSafeInteger(at.tick) || at.tick < 0 || !Number.isSafeInteger(at.duration) || at.duration < 1) throw new Error('Invalid chord position')
  if (at.tick + at.duration > clip.lengthTicks) throw new Error('Chord runs past the end of the clip')
  if (!at.idPrefix) throw new Error('Missing note id prefix')
  const added: MidiNote[] = [...new Set(pitches)].sort((a, b) => a - b).map((pitch, i) => ({ id: `${at.idPrefix}-${i}`, tick: at.tick, duration: at.duration, pitch, channel: at.channel ?? 0, velocity: at.velocity ?? 100 }))
  return addNotesCommand(clip, added, 'Insert chord')
}

/** DAW-D7b: semitones from `pitch` to the next in-scale pitch above (direction 1) or below (-1); 0 when there is none in 0..127.
 * Arrow keys use it while scale lock is on, so each press moves one scale step. */
export function scaleStepDelta(pitch: number, direction: 1 | -1, root: number, scale: ScaleName): number {
  int(pitch, 0, 127, 'pitch')
  if (direction !== 1 && direction !== -1) throw new Error('Invalid direction')
  for (let p = pitch + direction; p >= 0 && p <= 127; p += direction) if (isInScale(p, root, scale)) return p - pitch
  return 0
}

/** DAW-D7b: scale-locked drag. Moves the grabbed note by `delta` semitones and folds its final pitch into the scale
 * (same rule as scaleLockPitch, clamped to 0..127). Returns the semitone delta to apply to every dragged note. */
export function snapPitchDelta(pitch: number, delta: number, root: number, scale: ScaleName): number {
  int(pitch, 0, 127, 'pitch')
  const target = Math.min(127, Math.max(0, pitch + Math.round(delta)))
  return scaleLockPitch(target, root, scale) - pitch
}

const ROMAN_DEGREES: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7 }
/** DAW-D7b: parse a chord progression such as "I V vi IV" or "1 5 6 4" (commas or dashes also separate). Degrees are 1..7; case is ignored.
 * Refuses empty text, unknown tokens and more than 16 chords. */
export function parseDegrees(text: string): number[] {
  const tokens = text.trim().split(/[\s,-]+/).filter(Boolean)
  if (!tokens.length || tokens.length > 16) throw new Error('Progression needs 1 to 16 degrees')
  return tokens.map(t => {
    const k = t.toLowerCase()
    const n = /^[1-7]$/.test(k) ? Number(k) : has(ROMAN_DEGREES, k) ? ROMAN_DEGREES[k] : 0
    if (!n) throw new Error(`Unknown degree "${t}"`)
    return n
  })
}

/** DAW-D7b: insert a progression as consecutive diatonic chords, each `chordTicks` long, starting at `at.tick`, as one batch.
 * Degrees are scale degrees 1..7 of the key. Refuses when the progression would run past the clip end. */
export function progressionMidiCommand(clip: MidiClip, root: number, scale: ScaleName, degrees: readonly number[], at: { tick: number; chordTicks: number; idPrefix: string; inversion?: number; voicing?: Voicing; channel?: number; velocity?: number }): MusicCommand {
  if (!degrees.length || degrees.length > 16 || degrees.some(d => !Number.isSafeInteger(d) || d < 1 || d > 7)) throw new Error('Invalid progression')
  if (!Number.isSafeInteger(at.tick) || at.tick < 0 || !Number.isSafeInteger(at.chordTicks) || at.chordTicks < 1) throw new Error('Invalid chord position')
  if (at.tick + at.chordTicks * degrees.length > clip.lengthTicks) throw new Error('Progression runs past the end of the clip')
  if (!at.idPrefix) throw new Error('Missing note id prefix')
  const pads = diatonicChordPads(root, scale)
  const added: MidiNote[] = []
  degrees.forEach((degree, i) => {
    const pad = pads[degree - 1]
    const pitches = chordPitches(60 + pad.root, pad.type, { inversion: at.inversion, voicing: at.voicing })
    pitches.forEach((pitch, j) => added.push({ id: `${at.idPrefix}-${i}-${j}`, tick: at.tick + i * at.chordTicks, duration: at.chordTicks, pitch, channel: at.channel ?? 0, velocity: at.velocity ?? 100 }))
  })
  return addNotesCommand(clip, added, 'Insert chord progression')
}

export interface ArpStep {
  tick: number
  duration: number
  pitch: number
}

/** Arpeggiator: plays `pitches` (sorted) over `octaves` octaves in a pattern, one step every `stepTicks`.
 * gatePercent sets the note length as a share of the step (1..100). Returns `steps` events, integer ticks, relative to tick 0. */
export function arpeggiate(pitches: readonly number[], opts: { pattern?: ArpPattern; stepTicks?: number; gatePercent?: number; octaves?: number; steps?: number } = {}): ArpStep[] {
  if (!pitches.length) throw new Error('Arpeggio needs pitches')
  pitches.forEach(p => int(p, 0, 127, 'pitch'))
  const pattern: ArpPattern = opts.pattern ?? 'up'
  if (!['up', 'down', 'upDown', 'order'].includes(pattern)) throw new Error('Invalid arp pattern')
  const stepTicks = int(opts.stepTicks ?? TICKS_PER_QUARTER / 4, 1, TICKS_PER_QUARTER * 16, 'step ticks')
  const gate = int(opts.gatePercent ?? 80, 1, 100, 'gate')
  const octaves = int(opts.octaves ?? 1, 1, 4, 'octaves')
  const count = int(opts.steps ?? 16, 1, 1024, 'steps')
  const base = [...pitches].sort((a, b) => a - b)
  const ladder: number[] = []
  for (let o = 0; o < octaves; o++) for (const p of base) if (p + 12 * o <= 127) ladder.push(p + 12 * o)
  const cycle = pattern === 'order' ? [...pitches] : pattern === 'down' ? [...ladder].reverse() : pattern === 'upDown' && ladder.length > 1 ? [...ladder, ...ladder.slice(1, -1).reverse()] : ladder
  const duration = Math.max(1, Math.floor((stepTicks * gate) / 100))
  return Array.from({ length: count }, (_, i) => ({ tick: i * stepTicks, duration, pitch: cycle[i % cycle.length] }))
}

/** DAW-D7b: insert an arpeggio of `pitches` (see arpeggiate) starting at `at.tick` as one batch. Refuses when it runs past the clip end. */
export function arpeggioMidiCommand(clip: MidiClip, pitches: readonly number[], at: { tick: number; idPrefix: string; channel?: number; velocity?: number; pattern?: ArpPattern; stepTicks?: number; gatePercent?: number; octaves?: number; steps?: number }): MusicCommand {
  if (!Number.isSafeInteger(at.tick) || at.tick < 0) throw new Error('Invalid arpeggio position')
  if (!at.idPrefix) throw new Error('Missing note id prefix')
  const events = arpeggiate(pitches, at)
  const end = Math.max(...events.map(e => e.tick + e.duration))
  if (at.tick + end > clip.lengthTicks) throw new Error('Arpeggio runs past the end of the clip')
  const added: MidiNote[] = events.map((e, i) => ({ id: `${at.idPrefix}-${i}`, tick: at.tick + e.tick, duration: e.duration, pitch: e.pitch, channel: at.channel ?? 0, velocity: at.velocity ?? 100 }))
  return addNotesCommand(clip, added, 'Insert arpeggio')
}
