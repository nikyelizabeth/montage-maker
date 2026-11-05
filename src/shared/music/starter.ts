/**
 * Starter arrangements for "New Music Project" (DAW-B6). Pure and deterministic: the same options always give the
 * same section (ids are `trk-1`, `trk-2`, ...), and every result passes `readMusic` (the project model's own check).
 * A new music project is the ordinary project container with this section filled in; no second file or format.
 */
import { emptyMusicSection, readMusic, type MusicSection } from './model'
import { SAMPLE_RATES } from './timebase'

export const STARTER_DEFAULTS = { bpm: 120, num: 4, den: 4, sampleRate: 48000, bars: 8 } as const

export type TemplateStatus = 'available' | 'planned'
export interface MusicTemplate {
  id: string
  label: string
  /** One line shown under the name. */
  hint: string
  status: TemplateStatus
  /** Number of empty audio tracks. */
  tracks: number
}

/** Data-driven list. `planned` entries are never shown (no inert choices); they arrive with their own release. */
export const MUSIC_TEMPLATES: readonly MusicTemplate[] = [
  { id: 'songwriter', label: 'Songwriter (4 tracks)', hint: 'Four empty audio tracks and a master', status: 'available', tracks: 4 },
  { id: 'empty', label: 'Empty', hint: 'No tracks; add them as you go', status: 'available', tracks: 0 },
  { id: 'genre-electronic', label: 'Electronic', hint: 'Planned', status: 'planned', tracks: 0 },
  { id: 'genre-band', label: 'Band recording', hint: 'Planned', status: 'planned', tracks: 0 }
]

export const DEFAULT_TEMPLATE = 'songwriter'

export const availableTemplates = (): MusicTemplate[] => MUSIC_TEMPLATES.filter((t) => t.status === 'available')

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
  if (readMusic(section).status !== 'ok') throw new Error('starter section failed validation')
  return section
}
