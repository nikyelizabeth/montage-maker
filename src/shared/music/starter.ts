/**
 * Starter arrangements for "New Music Project" (DAW-B6). Pure and deterministic: the same options always give the
 * same section (ids are `trk-1`, `trk-2`, ...), and every result passes `readMusic` (the project model's own check).
 * A new music project is the ordinary project container with this section filled in; no second file or format.
 */
import { emptyMusicSection, readMusic, type MusicSection } from './model'
import { SAMPLE_RATES } from './timebase'
import { SOURCE_LOCALE, translate } from '../i18n'

export const STARTER_DEFAULTS = { bpm: 120, num: 4, den: 4, sampleRate: 48000, bars: 8 } as const

export type TemplateStatus = 'available' | 'planned'
export interface MusicTemplate {
  id: string
  /** Catalogue keys (src/shared/i18nCatalogue.ts) for the name and its one-line hint (PQ-3). */
  labelKey: string
  hintKey: string
  /** English text from the catalogue (source locale); availableTemplates(locale) renders other locales. */
  label: string
  /** One line shown under the name. */
  hint: string
  status: TemplateStatus
  /** Number of empty audio tracks. */
  tracks: number
}

const template = (id: string, status: TemplateStatus, tracks: number): MusicTemplate => {
  const labelKey = `musicTemplate.${id}.label`
  const hintKey = `musicTemplate.${id}.hint`
  return { id, labelKey, hintKey, label: translate(labelKey), hint: translate(hintKey), status, tracks }
}

/** Data-driven list. `planned` entries are never shown (no inert choices); they arrive with their own release. */
export const MUSIC_TEMPLATES: readonly MusicTemplate[] = [
  template('songwriter', 'available', 4),
  template('vocal', 'available', 3),
  template('empty', 'available', 0),
  template('genre-electronic', 'planned', 0),
  template('genre-band', 'planned', 0)
]

export const DEFAULT_TEMPLATE = 'songwriter'

/** The shown templates, with name and hint rendered from the catalogue for `locale` (English by default). */
export const availableTemplates = (locale: string = SOURCE_LOCALE): MusicTemplate[] =>
  MUSIC_TEMPLATES.filter((t) => t.status === 'available').map((t) => ({
    ...t,
    label: translate(t.labelKey, {}, locale),
    hint: translate(t.hintKey, {}, locale)
  }))

export interface StarterOptions {
  template?: string
  bpm?: number
  /** Time signature numerator / denominator. */
  num?: number
  den?: number
  sampleRate?: number
}

export const MIN_BPM = 20
export const MAX_BPM = 300
const DENOMINATORS: readonly number[] = [2, 4, 8, 16]

/** Clamps whatever the first-run sheet sent to values the model accepts; anything unusable falls back to the default. */
export function normalizeStarterOptions(o: StarterOptions = {}): Required<Omit<StarterOptions, 'template'>> & { template: string } {
  const bpm = typeof o.bpm === 'number' && Number.isFinite(o.bpm) ? Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(o.bpm * 100) / 100)) : STARTER_DEFAULTS.bpm
  const num = typeof o.num === 'number' && Number.isInteger(o.num) && o.num >= 1 && o.num <= 32 ? o.num : STARTER_DEFAULTS.num
  const den = typeof o.den === 'number' && DENOMINATORS.includes(o.den) ? o.den : STARTER_DEFAULTS.den
  const sampleRate = (SAMPLE_RATES as readonly number[]).includes(o.sampleRate as number) ? (o.sampleRate as number) : STARTER_DEFAULTS.sampleRate
  const template = availableTemplates().some((t) => t.id === o.template) ? (o.template as string) : DEFAULT_TEMPLATE
  return { template, bpm, num, den, sampleRate }
}

/**
 * The music section of a new music project: tempo, time signature, empty audio tracks named "Audio 1..n", a master,
 * an 8-bar arrangement length (`lengthBars`, an extra key the model keeps), no loop and no key.
 */
export function starterMusicSection(options: StarterOptions = {}): MusicSection {
  const o = normalizeStarterOptions(options)
  const base = emptyMusicSection(o.sampleRate)
  const count = availableTemplates().find((t) => t.id === o.template)?.tracks ?? 0
  const section: MusicSection = {
    ...base,
    tempoMap: [{ tick: 0, bpm: o.bpm }],
    timeSigMap: [{ bar: 1, num: o.num, den: o.den }],
    keySig: null,
    tracks: Array.from({ length: count }, (_, i) => ({ id: `trk-${i + 1}`, type: 'audio', name: `Audio ${i + 1}`, gainDb: 0, pan: 0, mute: false, solo: false, clips: [] })),
    master: { gainDb: 0 },
    markers: [],
    lengthBars: STARTER_DEFAULTS.bars
  }
  if (o.template === 'vocal') {
    // DAW-E10 recording-artist template: data only (no audio). Lead vocal and Harmony vocal each get an empty take lane;
    // a track's comp plays on that same track (FIX-DAW-E10 M2: no separate "comp" track). Backing track has no take lane.
    // Pitch correction is a clip setting (Inspector > Pitch correction), so the template needs no insert slot for it.
    section.tracks = [
      { id: 'trk-1', type: 'audio', name: 'Lead vocal', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] },
      { id: 'trk-2', type: 'audio', name: 'Harmony vocal', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] },
      { id: 'trk-3', type: 'audio', name: 'Backing track', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
    ]
    section.takeLanes = [
      { id: 'lane-lead-vocal', trackId: 'trk-1', takeIds: [] },
      { id: 'lane-harmony-vocal', trackId: 'trk-2', takeIds: [] }
    ]
  }
  if (readMusic(section).status !== 'ok') throw new Error('starter section failed validation')
  return section
}
