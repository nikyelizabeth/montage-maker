/** On-screen keyboard Pads and Chords modes (pure): pad key map, pad names, diatonic chord buttons, voicing, strum offsets. */
import { SCALES, PITCH_CLASS_NAMES } from './scales'

export type KeyboardMode = 'keys' | 'pads' | 'chords'
export type TrackKind = 'instrument' | 'drum' | 'sampler'
export type ChordVoicing = 'triad' | 'seventh' | 'ninth'
export type Strum = 'off' | 'up' | 'down'
export type KeyMode = 'major' | 'minor'

export const KEYBOARD_MODES: readonly KeyboardMode[] = ['keys', 'pads', 'chords']
export const TRACK_KINDS: readonly TrackKind[] = ['instrument', 'drum', 'sampler']

/** 4x3 pads, top row first. Computer keys as drawn on KeyboardV2. */
export const PAD_KEYS: readonly string[] = ['q', 'w', 'e', 'r', 'a', 's', 'd', 'f', 'z', 'x', 'c', 'v']
export const PAD_BASE_PITCH = 36
export const DEFAULT_PAD_NAMES: readonly string[] = [
  'Kick', 'Rim', 'Snare', 'Clap', 'Snare 2', 'Tom low', 'Closed hat', 'Tom mid', 'Pedal hat', 'Tom high', 'Open hat', 'Crash'
]
/** Chord buttons are triggered by the number keys 1..7. */
export const CHORD_KEYS: readonly string[] = ['1', '2', '3', '4', '5', '6', '7']
export const STRUM_STEP_MS = 25

export const padIndexForKey = (key: string): number => PAD_KEYS.indexOf(key.toLowerCase())
export const chordIndexForKey = (key: string): number => CHORD_KEYS.indexOf(key)
export const padPitch = (index: number): number => PAD_BASE_PITCH + index

/** Pad names from the drum kit / sampler slots (`slotNames[i]` for pad i); empty slots fall back to the default kit. */
export function padNames(slotNames: readonly (string | undefined)[] = []): string[] {
  return DEFAULT_PAD_NAMES.map((d, i) => (slotNames[i]?.trim() ? slotNames[i]!.trim() : d))
}

export type DiatonicChord = { degree: number; root: number; label: string; pitches: number[] }

/** Chord buttons for the 7 scale degrees. `octaveRootPitch` is the MIDI pitch of the key root (e.g. 48 = C3). */
export function diatonicChords(keyRoot: number, mode: KeyMode, voicing: ChordVoicing, octaveRootPitch = 48): DiatonicChord[] {
  const scale = SCALES[mode === 'major' ? 'major' : 'naturalMinor']
  const r = ((Math.trunc(keyRoot) % 12) + 12) % 12
  const base = octaveRootPitch - (octaveRootPitch % 12) + r
  const degreePitch = (i: number): number => base + scale[i % 7] + 12 * Math.floor(i / 7)
  const count = voicing === 'triad' ? 3 : voicing === 'seventh' ? 4 : 5
  const out: DiatonicChord[] = []
  for (let d = 0; d < 7; d++) {
    const pitches = Array.from({ length: count }, (_, k) => degreePitch(d + 2 * k)).filter(p => p >= 0 && p <= 127)
    const rootPc = degreePitch(d) % 12
    const iv = (n: number): number => pitches[n] === undefined ? -1 : pitches[n] - pitches[0]
    const third = iv(1), fifth = iv(2), seventh = iv(3)
    const dim = fifth === 6
    const minor = third === 3
    let label = `${PITCH_CLASS_NAMES[rootPc]}${dim ? '°' : minor ? 'm' : ''}`
    if (count >= 4) label += `${seventh === 11 && !minor && !dim ? 'maj' : ''}${count === 4 ? '7' : '9'}`
    out.push({ degree: d + 1, root: rootPc, label, pitches })
  }
  return out
}

/** Time offset (ms) of each of `count` ascending notes: Up = low note first, Down = high note first. */
export function strumOffsets(count: number, strum: Strum, stepMs = STRUM_STEP_MS): number[] {
  const n = Math.max(0, Math.floor(count))
  return Array.from({ length: n }, (_, i) => (strum === 'up' ? i * stepMs : strum === 'down' ? (n - 1 - i) * stepMs : 0))
}

export type ModePrefs = {
  modes: Record<TrackKind, KeyboardMode>
  keyRoot: number
  keyMode: KeyMode
  voicing: ChordVoicing
  strum: Strum
}
export const DEFAULT_MODE_PREFS: ModePrefs = {
  modes: { instrument: 'keys', drum: 'pads', sampler: 'pads' },
  keyRoot: 0, keyMode: 'minor', voicing: 'triad', strum: 'off'
}

export function parseModePrefs(raw: unknown): ModePrefs {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_MODE_PREFS
  const r = raw as Record<string, unknown>
  const m = (typeof r['modes'] === 'object' && r['modes'] !== null ? r['modes'] : {}) as Record<string, unknown>
  const mode = (k: TrackKind): KeyboardMode => (KEYBOARD_MODES as readonly unknown[]).includes(m[k]) ? (m[k] as KeyboardMode) : DEFAULT_MODE_PREFS.modes[k]
  const root = Number(r['keyRoot'])
  return {
    modes: { instrument: mode('instrument'), drum: mode('drum'), sampler: mode('sampler') },
    keyRoot: Number.isInteger(root) && root >= 0 && root <= 11 ? root : 0,
    keyMode: r['keyMode'] === 'major' ? 'major' : 'minor',
    voicing: r['voicing'] === 'seventh' || r['voicing'] === 'ninth' ? r['voicing'] : 'triad',
    strum: r['strum'] === 'up' || r['strum'] === 'down' ? r['strum'] : 'off'
  }
}
