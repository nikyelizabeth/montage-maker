/**
 * DAW-D9 checkpoint 3 + DAW-GAP-SL2-wire: built-in instrument presets and default instrument templates (pure data).
 *
 * Rules:
 *  - Every value here is our own numeric voice setting. No third-party patch, sample or preset data (licence-clean).
 *  - Ids are stable project data: a saved `MusicTrack.instrument.preset` must keep resolving to the same preset in later builds.
 *    Never rename or reuse an id; add new ids instead. Unknown ids are kept by `model.ts` (opaque) and simply not found here.
 *  - `SynthVoice` mirrors the field names and ranges of `mmsynth::Parameters` (native/audio-service/src/PolySynth.h).
 *    Times are seconds (0..10), `sustain` and `lfoDepth` are 0..1, `gain` is 0..0.25, `cutoff` is 20 Hz up to the native limit.
 *  - Source of truth for voices is the authored bank at `assets/music/presets/polysynth/*.json` (`montage-polysynth-preset`).
 *    This module freezes that bank into `INSTRUMENT_PRESETS` (no Node I/O in shared). `test/presetsLoad.test.ts` checks parity.
 *  - TRANSPORT DONE (DAW-D9 cp4): the service accepts an optional `voice` per instrument track on `instrumentPrepare` and
 *    `renderOffline.instruments`, and `buildInstrumentScore` (live and offline) sends the voice of the track's known preset.
 *    No preset or an unknown id plays the default voice.
 */
import { INSTRUMENT_HOST_TRACK_TYPES } from './model'

export interface SynthVoice {
  attack: number
  decay: number
  sustain: number
  release: number
  filter: boolean
  cutoff: number
  q: number
  lfoHz: number
  lfoDepth: number
  gain: number
}

export interface InstrumentPreset {
  /** Stable id stored in `MusicTrack.instrument.preset`. */
  id: string
  name: string
  voice: SynthVoice
}

/** A starting point for a new instrument track: a preset plus a track name, for the host track types it fits. */
export interface InstrumentTemplate {
  id: string
  name: string
  presetId: string
  trackTypes: readonly string[]
}

/** The native default voice (`mmsynth::Parameters` defaults). `builtin.init` is the preset that matches what plays today. */
const NATIVE_DEFAULT_VOICE: SynthVoice = { attack: 0.005, decay: 0.05, sustain: 0.7, release: 0.1, filter: true, cutoff: 18000, q: 0.7071067811865476, lfoHz: 5, lfoDepth: 0, gain: 0.25 }

/**
 * Full first-party PolySynth bank (bank-index order). First four ids match the original D9 starters so saved projects
 * and templates keep resolving; remaining ids come from `assets/music/presets/polysynth`.
 */
export const INSTRUMENT_PRESETS: readonly InstrumentPreset[] = Object.freeze([
  { id: 'builtin.init', name: 'Init', voice: NATIVE_DEFAULT_VOICE },
  { id: 'builtin.keys', name: 'Keys', voice: { attack: 0.002, decay: 0.35, sustain: 0.4, release: 0.25, filter: true, cutoff: 9000, q: 0.7, lfoHz: 5, lfoDepth: 0, gain: 0.25 } },
  { id: 'builtin.pad', name: 'Pad', voice: { attack: 0.6, decay: 0.8, sustain: 0.75, release: 1.5, filter: true, cutoff: 4000, q: 0.5, lfoHz: 0.3, lfoDepth: 0.15, gain: 0.2 } },
  { id: 'builtin.bass', name: 'Bass', voice: { attack: 0.003, decay: 0.2, sustain: 0.6, release: 0.08, filter: true, cutoff: 1200, q: 1, lfoHz: 5, lfoDepth: 0, gain: 0.25 } },
  { id: 'builtin.subbass', name: 'Sub bass', voice: { attack: 0.01, decay: 0.4, sustain: 0.85, release: 0.2, filter: true, cutoff: 280, q: 0.9, lfoHz: 5, lfoDepth: 0, gain: 0.22 } },
  { id: 'builtin.reese', name: 'Reese bass', voice: { attack: 0.02, decay: 0.5, sustain: 0.7, release: 0.25, filter: true, cutoff: 600, q: 1, lfoHz: 0.4, lfoDepth: 0.35, gain: 0.2 } },
  { id: 'builtin.growl', name: 'Growl bass', voice: { attack: 0.005, decay: 0.3, sustain: 0.55, release: 0.12, filter: true, cutoff: 900, q: 1, lfoHz: 6, lfoDepth: 0.2, gain: 0.25 } },
  { id: 'builtin.wobble', name: 'Wobble bass', voice: { attack: 0.01, decay: 0.25, sustain: 0.65, release: 0.15, filter: true, cutoff: 800, q: 0.95, lfoHz: 2.5, lfoDepth: 0.55, gain: 0.22 } },
  { id: 'builtin.supersaw', name: 'Supersaw lead', voice: { attack: 0.02, decay: 0.4, sustain: 0.55, release: 0.35, filter: true, cutoff: 7000, q: 0.6, lfoHz: 0.2, lfoDepth: 0.1, gain: 0.18 } },
  { id: 'builtin.needle', name: 'Needle lead', voice: { attack: 0.001, decay: 0.15, sustain: 0.35, release: 0.08, filter: true, cutoff: 12000, q: 0.85, lfoHz: 5, lfoDepth: 0, gain: 0.2 } },
  { id: 'builtin.softlead', name: 'Soft lead', voice: { attack: 0.08, decay: 0.35, sustain: 0.5, release: 0.4, filter: true, cutoff: 4500, q: 0.55, lfoHz: 4, lfoDepth: 0.08, gain: 0.2 } },
  { id: 'builtin.brass', name: 'Synth brass', voice: { attack: 0.05, decay: 0.45, sustain: 0.6, release: 0.3, filter: true, cutoff: 3200, q: 0.8, lfoHz: 5, lfoDepth: 0, gain: 0.22 } },
  { id: 'builtin.warmpad', name: 'Warm pad', voice: { attack: 0.9, decay: 1, sustain: 0.8, release: 2, filter: true, cutoff: 2800, q: 0.4, lfoHz: 0.15, lfoDepth: 0.2, gain: 0.18 } },
  { id: 'builtin.darkpad', name: 'Dark pad', voice: { attack: 1.2, decay: 1.2, sustain: 0.7, release: 2.5, filter: true, cutoff: 1200, q: 0.45, lfoHz: 0.12, lfoDepth: 0.25, gain: 0.16 } },
  { id: 'builtin.strings', name: 'String pad', voice: { attack: 0.5, decay: 0.7, sustain: 0.78, release: 1.2, filter: true, cutoff: 5000, q: 0.5, lfoHz: 0.25, lfoDepth: 0.12, gain: 0.18 } },
  { id: 'builtin.choir', name: 'Choir pad', voice: { attack: 0.7, decay: 0.9, sustain: 0.72, release: 1.8, filter: true, cutoff: 3500, q: 0.55, lfoHz: 0.18, lfoDepth: 0.18, gain: 0.17 } },
  { id: 'builtin.epiano', name: 'E-piano', voice: { attack: 0.001, decay: 0.9, sustain: 0.25, release: 0.6, filter: true, cutoff: 6500, q: 0.65, lfoHz: 5, lfoDepth: 0, gain: 0.22 } },
  { id: 'builtin.organ', name: 'Organ', voice: { attack: 0.001, decay: 0.05, sustain: 0.95, release: 0.05, filter: true, cutoff: 8000, q: 0.5, lfoHz: 6.5, lfoDepth: 0.12, gain: 0.2 } },
  { id: 'builtin.clav', name: 'Clav', voice: { attack: 0.001, decay: 0.25, sustain: 0.15, release: 0.12, filter: true, cutoff: 5500, q: 0.9, lfoHz: 5, lfoDepth: 0, gain: 0.23 } },
  { id: 'builtin.bell', name: 'Bell keys', voice: { attack: 0.001, decay: 1.4, sustain: 0.1, release: 1, filter: true, cutoff: 10000, q: 0.7, lfoHz: 5, lfoDepth: 0, gain: 0.2 } },
  { id: 'builtin.pluck', name: 'Pluck', voice: { attack: 0.001, decay: 0.28, sustain: 0.05, release: 0.18, filter: true, cutoff: 7000, q: 0.85, lfoHz: 5, lfoDepth: 0, gain: 0.23 } },
  { id: 'builtin.harp', name: 'Harp pluck', voice: { attack: 0.002, decay: 0.8, sustain: 0.08, release: 0.5, filter: true, cutoff: 9000, q: 0.6, lfoHz: 5, lfoDepth: 0, gain: 0.2 } },
  { id: 'builtin.kalimba', name: 'Kalimba', voice: { attack: 0.001, decay: 0.55, sustain: 0.12, release: 0.35, filter: true, cutoff: 7500, q: 0.75, lfoHz: 5, lfoDepth: 0, gain: 0.21 } },
  { id: 'builtin.riser', name: 'Riser FX', voice: { attack: 2.5, decay: 0.2, sustain: 0.9, release: 0.8, filter: true, cutoff: 200, q: 1, lfoHz: 8, lfoDepth: 0.4, gain: 0.15 } },
  { id: 'builtin.sweep', name: 'Filter sweep', voice: { attack: 0.3, decay: 0.5, sustain: 0.6, release: 0.6, filter: true, cutoff: 400, q: 1, lfoHz: 0.5, lfoDepth: 0.7, gain: 0.18 } },
  { id: 'builtin.noise', name: 'Noise hit', voice: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.08, filter: false, cutoff: 18000, q: 0.5, lfoHz: 5, lfoDepth: 0, gain: 0.2 } },
].map((p) => Object.freeze(p)))

export const INSTRUMENT_TEMPLATES: readonly InstrumentTemplate[] = Object.freeze([
  { id: 'builtin.template.init', name: 'Init', presetId: 'builtin.init', trackTypes: INSTRUMENT_HOST_TRACK_TYPES },
  { id: 'builtin.template.keys', name: 'Keys', presetId: 'builtin.keys', trackTypes: INSTRUMENT_HOST_TRACK_TYPES },
  { id: 'builtin.template.pad', name: 'Pad', presetId: 'builtin.pad', trackTypes: INSTRUMENT_HOST_TRACK_TYPES },
  { id: 'builtin.template.bass', name: 'Bass', presetId: 'builtin.bass', trackTypes: INSTRUMENT_HOST_TRACK_TYPES },
].map((t) => Object.freeze(t)))

/** The built-in preset with this id, or undefined (an unknown or third-party id is not an error). */
export function builtinPreset(id: string): InstrumentPreset | undefined {
  return INSTRUMENT_PRESETS.find((p) => p.id === id)
}

/** The template for a host track type (the first template that fits it), or undefined for types that cannot hold an instrument. */
export function defaultTemplateFor(trackType: string): InstrumentTemplate | undefined {
  return INSTRUMENT_TEMPLATES.find((t) => t.trackTypes.includes(trackType))
}
