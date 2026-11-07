/**
 * DAW-D10b cp3: pure edit helpers for the sampler editor (no I/O). Every function returns a NEW instrument object holding a
 * valid sampler plan (or an error string); the editor commits the result as one undoable `setInstrument` command.
 * Unknown keys of the instrument are kept. Validation is the same `validWireSampler` the audio path uses.
 */
import { MAX_SAMPLER_VOICES, MAX_SAMPLER_ZONES } from '../audioProtocol'
import { samplerFromInstrument, type StoredSampler, type StoredSamplerZone } from './instrumentSampler'
import { sanitizeSliceMarkers } from './sampleSlices'
import type { MusicInstrument } from './model'

export type ZonePatch = Partial<Omit<StoredSamplerZone, 'media'>>
export type EditResult = { ok: true; instrument: MusicInstrument } | { ok: false; error: string }

const withSampler = (inst: MusicInstrument, sampler: StoredSampler): EditResult => {
  const next: MusicInstrument = { ...inst, sampler }
  if (samplerFromInstrument(next) === null) return { ok: false, error: 'That sampler setting is not valid.' }
  return { ok: true, instrument: next }
}

/** Replace the whole sampler plan (patch import). Zero zones is refused (remove zones one by one to go back to the synth). */
export function setSampler(inst: MusicInstrument, sampler: StoredSampler): EditResult {
  if (sampler.zones.length === 0) return { ok: false, error: 'The patch has no zones.' }
  return withSampler(inst, sampler)
}

const planOf =(inst: MusicInstrument): StoredSampler => samplerFromInstrument(inst) ?? { zones: [] }

/** A new zone for `media` covering the whole keyboard (root C4); the first zone of a plan starts the plan. */
export function addZone(inst: MusicInstrument, media: string, patch: ZonePatch = {}): EditResult {
  const p = planOf(inst)
  if (p.zones.length >= MAX_SAMPLER_ZONES) return { ok: false, error: `A sampler holds at most ${MAX_SAMPLER_ZONES} zones.` }
  return withSampler(inst, { ...p, zones: [...p.zones, { media, rootNote: 60, ...patch }] })
}

export function updateZone(inst: MusicInstrument, index: number, patch: ZonePatch): EditResult {
  const p = planOf(inst)
  if (!(index >= 0 && index < p.zones.length)) return { ok: false, error: 'No such zone.' }
  const merged: StoredSamplerZone = { ...p.zones[index]!, ...patch }
  for (const k of Object.keys(merged) as (keyof StoredSamplerZone)[]) if (merged[k] === undefined) delete merged[k]
  return withSampler(inst, { ...p, zones: p.zones.map((z, i) => (i === index ? merged : z)) })
}

/** Removing the last zone removes the sampler key (the track plays its synth preset again). */
export function removeZone(inst: MusicInstrument, index: number): EditResult {
  const p = planOf(inst)
  if (!(index >= 0 && index < p.zones.length)) return { ok: false, error: 'No such zone.' }
  const zones = p.zones.filter((_, i) => i !== index)
  if (zones.length === 0) {
    const { sampler: _s, ...rest } = inst
    return { ok: true, instrument: rest as MusicInstrument }
  }
  return withSampler(inst, { ...p, zones })
}

export function setVoices(inst: MusicInstrument, voices: number): EditResult {
  const p = planOf(inst)
  if (!Number.isInteger(voices) || voices < 1 || voices > MAX_SAMPLER_VOICES) return { ok: false, error: `Voices must be 1 to ${MAX_SAMPLER_VOICES}.` }
  return withSampler(inst, { ...p, voices })
}

/** Indexes of zones whose sample is not one of the section's registered sources (absent or unlinked samples). */
export function missingZoneIndexes(inst: MusicInstrument, knownSourceIds: ReadonlySet<string>): number[] {
  const p = samplerFromInstrument(inst)
  if (!p) return []
  return p.zones.flatMap((z, i) => (knownSourceIds.has(z.media) ? [] : [i]))
}

/**
 * D11: point zone `index` at another REGISTERED project source (relink of an absent sample). The target must be in
 * `knownSourceIds`, so a relink can never store an arbitrary path or an unregistered id. Ranges, tune, envelope, round-robin
 * and unknown keys are kept; the editor commits the result as one undoable `setInstrument`.
 */
export function relinkZone(inst: MusicInstrument, index: number, media: string, knownSourceIds: ReadonlySet<string>): EditResult {
  const p = planOf(inst)
  if (!(index >= 0 && index < p.zones.length)) return { ok: false, error: 'No such zone.' }
  if (typeof media !== 'string' || !knownSourceIds.has(media)) return { ok: false, error: 'Choose a sample that is in this project.' }
  return withSampler(inst, { ...p, zones: p.zones.map((z, i) => (i === index ? { ...z, media } : z)) })
}

/**
 * DAW-D13b: slice markers of zone `index` (sample positions at the file's own rate). Points are sanitised against the sample length
 * (out-of-range, non-finite and duplicate points are dropped); an empty result removes the `slices` key.
 */
export function setZoneSlices(inst: MusicInstrument, index: number, points: unknown, totalSamples: number): EditResult {
  const p = planOf(inst)
  if (!(index >= 0 && index < p.zones.length)) return { ok: false, error: 'No such zone.' }
  const markers = sanitizeSliceMarkers(points, totalSamples)
  return updateZone(inst, index, { slices: markers.length > 0 ? markers : undefined })
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
/** Note number to a name, middle C (60) = C4. */
export const noteName = (n: number): string => `${NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`
