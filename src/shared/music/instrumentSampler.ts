/**
 * DAW-D10 cp4d-3b: the sampler plan stored inside a track's `MusicInstrument` (pure, no I/O).
 *
 * Storage: an OPTIONAL key `sampler` inside `MusicTrack.instrument` (`{ preset, sampler: { voices?, zones: [{ media, ...zone fields }] } }`).
 * `instrument` already keeps unknown keys, so this adds no migration and no format-version change: older builds keep the key
 * unchanged and play the synth preset. `media` is a project media id (never a path); main resolves it through the MediaResolver.
 * Invalid data returns null (the track plays its synth voice) and is never rewritten or cleared.
 */
import { validWireSampler, type WireSamplerZone } from '../audioProtocol'

/** DAW-D13b: `slices` are optional slice markers (sample positions at the file's rate); they never reach the audio wire. */
/** DAW-D13c2: optional loop points (sample positions at the file's rate, start < end); stored only, never sent to the audio wire. */
export type StoredSamplerZone = Omit<WireSamplerZone, 'clip'> & { media: string; slices?: number[]; loopStartSample?: number; loopEndSample?: number }
export interface StoredSampler { voices?: number; zones: StoredSamplerZone[] }

/** The valid stored sampler of an instrument, or null (absent or invalid: synth path). */
export function samplerFromInstrument(instrument: { [k: string]: unknown } | undefined | null): StoredSampler | null {
  const s = instrument?.['sampler']
  if (typeof s !== 'object' || s === null || Array.isArray(s)) return null
  const o = s as { voices?: unknown; zones?: unknown }
  if (!Array.isArray(o.zones)) return null
  const zones: StoredSamplerZone[] = []
  for (const z of o.zones) {
    if (typeof z !== 'object' || z === null || Array.isArray(z)) return null
    const m = (z as { media?: unknown }).media
    if (typeof m !== 'string' || m.length === 0 || m.length > 256) return null
    const lz = z as { loopStartSample?: unknown; loopEndSample?: unknown }
    if (lz.loopStartSample !== undefined || lz.loopEndSample !== undefined) {
      const { loopStartSample: a, loopEndSample: b } = lz
      if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || (a as number) < 0 || (b as number) <= (a as number)) return null
    }
    zones.push(z as StoredSamplerZone)
  }
  const out: StoredSampler = o.voices === undefined ? { zones } : { voices: o.voices as number, zones }
  const wire = { ...(out.voices === undefined ? {} : { voices: out.voices }), zones: zones.map(({ media: _m, slices: _sl, loopStartSample: _ls, loopEndSample: _le, ...rest }) => ({ ...rest, clip: 1 })) }
  return validWireSampler(wire) ? out : null
}
