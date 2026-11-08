/** On-screen MIDI keyboard logic (pure): computer-key map, octave/velocity, held-note pairing. Pitch 60 = C4. */
export const KEY_OFFSETS: Readonly<Record<string, number>> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17
}
export const OCTAVE_MIN = 0
export const OCTAVE_MAX = 8
export const DEFAULT_OCTAVE = 4
export const VELOCITY_MIN = 1
export const VELOCITY_MAX = 127

export type VelocityMode = 'fixed' | 'position' | 'curve'
export type KeyboardPrefs = { octave: number; velocity: number; sustain: boolean; computerKeys: boolean; velocityMode: VelocityMode }
export const DEFAULT_PREFS: KeyboardPrefs = { octave: DEFAULT_OCTAVE, velocity: 96, sustain: false, computerKeys: true, velocityMode: 'fixed' }

export const clampOctave = (n: number): number => (Number.isFinite(n) ? Math.max(OCTAVE_MIN, Math.min(OCTAVE_MAX, Math.round(n))) : DEFAULT_OCTAVE)
export const clampVelocity = (n: number): number => (Number.isFinite(n) ? Math.max(VELOCITY_MIN, Math.min(VELOCITY_MAX, Math.round(n))) : DEFAULT_PREFS.velocity)

/** Pitch for a computer key at the given octave (C of octave 4 = 60), or null when unmapped or out of MIDI range. */
export function pitchForKey(key: string, octave: number): number | null {
  const off = KEY_OFFSETS[key.toLowerCase()]
  if (off === undefined) return null
  const pitch = (clampOctave(octave) + 1) * 12 + off
  return pitch >= 0 && pitch <= 127 ? pitch : null
}

/** Z/X shift the octave, C/V the velocity (steps of 8). Returns null for other keys. */
export function adjustPrefs(prefs: KeyboardPrefs, key: string): KeyboardPrefs | null {
  switch (key.toLowerCase()) {
    case 'z': return { ...prefs, octave: clampOctave(prefs.octave - 1) }
    case 'x': return { ...prefs, octave: clampOctave(prefs.octave + 1) }
    case 'c': return { ...prefs, velocity: clampVelocity(prefs.velocity - 8) }
    case 'v': return { ...prefs, velocity: clampVelocity(prefs.velocity + 8) }
    default: return null
  }
}

export function parsePrefs(raw: unknown): KeyboardPrefs {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_PREFS
  const r = raw as Record<string, unknown>
  const mode: VelocityMode = r['velocityMode'] === 'position' || r['velocityMode'] === 'curve' ? r['velocityMode'] : 'fixed'
  return {
    octave: clampOctave(Number(r['octave'] ?? DEFAULT_OCTAVE)),
    velocity: clampVelocity(Number(r['velocity'] ?? DEFAULT_PREFS.velocity)),
    sustain: r['sustain'] === true,
    computerKeys: r['computerKeys'] !== false,
    velocityMode: mode
  }
}

/** Velocity from where the key was hit: y in 0..1 from the top (bottom = loud). Fixed mode ignores y. */
export function velocityAt(mode: VelocityMode, fixed: number, y: number): number {
  if (mode === 'fixed') return clampVelocity(fixed)
  const t = Math.max(0, Math.min(1, Number.isFinite(y) ? y : 0.5))
  return clampVelocity(mode === 'curve' ? 20 + 107 * t * t : 20 + 107 * t)
}

/** True when keyboard events belong to a text control and must not play notes. */
export function isTypingTarget(el: { tagName?: string; isContentEditable?: boolean } | null): boolean {
  if (!el) return false
  const tag = (el.tagName ?? '').toUpperCase()
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true
}

export type NoteEvent = { kind: 'noteOn' | 'noteOff'; pitch: number; velocity: number }
export type NoteSink = (event: NoteEvent) => void

/** Tracks held notes so every note-on is paired with exactly one note-off (blur / unmount / sustain latch). */
export class HeldNotes {
  private readonly held = new Map<string, number>()
  private readonly sink: NoteSink | null
  constructor(sink: NoteSink | null) {
    this.sink = sink
  }
  /** `source` identifies the pointer or computer key that holds the note. */
  press(source: string, pitch: number, velocity: number): void {
    if (this.held.has(source) || !Number.isInteger(pitch) || pitch < 0 || pitch > 127) return
    this.held.set(source, pitch)
    this.sink?.({ kind: 'noteOn', pitch, velocity: clampVelocity(velocity) })
  }
  release(source: string): void {
    const pitch = this.held.get(source)
    if (pitch === undefined) return
    this.held.delete(source)
    this.sink?.({ kind: 'noteOff', pitch, velocity: 0 })
  }
  releasePrefix(prefix: string): void {
    for (const s of [...this.held.keys()]) if (s.startsWith(prefix)) this.release(s)
  }
  releaseAll(): void {
    for (const s of [...this.held.keys()]) this.release(s)
  }
  pitches(): number[] {
    return [...new Set(this.held.values())].sort((a, b) => a - b)
  }
}
