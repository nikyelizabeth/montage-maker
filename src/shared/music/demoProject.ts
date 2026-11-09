/**
 * PQ-7: the 1.6.9 demo project's music section (pure, deterministic, no media files). Two instrument tracks that use
 * the built-in presets (Keys and Bass), each with one MIDI clip over eight bars. Every value is generated here, so the
 * demo is licence-clean and opens the same way on every machine. It is opened as an unsaved copy; nothing is written to
 * the user's files.
 */
import { validateMidiData, emptyMidiData, type MidiClip, type MidiNote, type MidiData } from './midi'
import { readMusic, type MusicSection, type MusicTrack } from './model'
import { starterMusicSection } from './starter'
import { builtinPreset } from './instrumentPresets'
import { TICKS_PER_QUARTER } from './timebase'

export const DEMO_BPM = 110
export const DEMO_BARS = 8
const BAR = TICKS_PER_QUARTER * 4
const EIGHTH = TICKS_PER_QUARTER / 2

/** Chord tones per bar (C, Am, F, G, repeated) for the keys arpeggio, and the bass root (MIDI pitch) for each bar. */
const CHORDS: readonly (readonly number[])[] = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62]
]
const BASS_ROOTS: readonly number[] = [36, 33, 41, 43]

const bar = (i: number): number => i % CHORDS.length

function keysClip(): MidiClip {
  const notes: MidiNote[] = []
  for (let b = 0; b < DEMO_BARS; b++) {
    const chord = CHORDS[bar(b)]!
    for (let e = 0; e < 8; e++) {
      notes.push({
        id: `keys-${b * 8 + e + 1}`,
        tick: b * BAR + e * EIGHTH,
        duration: EIGHTH - 60,
        channel: 0,
        pitch: chord[e % chord.length]! + (e >= 4 ? 12 : 0),
        velocity: 84 + (e % 2) * 12
      })
    }
  }
  return { id: 'demo-keys-clip', trackId: 'demo-keys', startTick: 0, lengthTicks: DEMO_BARS * BAR, notes, events: [] }
}

function bassClip(): MidiClip {
  const notes: MidiNote[] = []
  for (let b = 0; b < DEMO_BARS; b++) {
    notes.push({ id: `bass-${b + 1}`, tick: b * BAR, duration: BAR - 120, channel: 0, pitch: BASS_ROOTS[bar(b)]!, velocity: 100 })
  }
  return { id: 'demo-bass-clip', trackId: 'demo-bass', startTick: 0, lengthTicks: DEMO_BARS * BAR, notes, events: [] }
}

const instrumentTrack = (id: string, name: string, preset: string): MusicTrack => ({
  id,
  type: 'instrument',
  name,
  gainDb: 0,
  pan: 0,
  mute: false,
  solo: false,
  clips: [],
  instrument: { preset }
})

/**
 * The music section of the 1.6.9 demo: a 110 BPM, 4/4, eight-bar arrangement with the built-in Keys and Bass presets.
 * Throws if the generated data would not pass the project's own checks (a bug, covered by test/demoProject.test.ts).
 */
export function demoMusicSection(): MusicSection {
  const base = starterMusicSection({ template: 'empty', bpm: DEMO_BPM, num: 4, den: 4, sampleRate: 48000 })
  if (!builtinPreset('builtin.keys') || !builtinPreset('builtin.bass')) throw new Error('demo presets are missing')
  const midi: MidiData = { ...emptyMidiData(), clips: [keysClip(), bassClip()] }
  const section: MusicSection = {
    ...base,
    lengthBars: DEMO_BARS,
    tracks: [instrumentTrack('demo-keys', 'Keys', 'builtin.keys'), instrumentTrack('demo-bass', 'Bass', 'builtin.bass')],
    midi: validateMidiData(midi, new Set(['demo-keys', 'demo-bass']))
  }
  if (readMusic(section).status !== 'ok') throw new Error('demo music section failed validation')
  return section
}
