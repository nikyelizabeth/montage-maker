/**
 * Audio graph description for the native engine (task DAW-B3): audio clips on tracks -> track gain/pan/mute/solo -> master.
 * Pure and deterministic: no Node or Electron imports. The native service re-checks every rule (parseGraph in Main.cpp);
 * a bad description is rejected as a whole and the previous graph stays active.
 *
 * Sources: `sine`, `click`, `dc` are built-in signal sources used by the engine tests and the device test. Audio files
 * arrive with the playback task (DAW-B7) as another source kind; the music project model (DAW-B5) maps its section onto
 * `MusicSectionInput` below (that task owns the adapter, this file owns the graph).
 */

export const MAX_TRACKS = 64
export const MAX_CLIPS_PER_TRACK = 256
export const MAX_CLIPS_TOTAL = 2048
export const MAX_GAIN = 4
/** Samples: keeps every position an exact integer in a double and inside the engine's int64. */
export const MAX_SAMPLE = 2 ** 40
export const MAX_ID_LENGTH = 128

export type SourceKind = 'sine' | 'click' | 'dc'
export interface ClipSource { kind: SourceKind; freq?: number; amp?: number }
export interface GraphClip { id?: string; start: number; length: number; source: ClipSource }
export interface GraphTrack { id: string; gain?: number; pan?: number; mute?: boolean; solo?: boolean; clips?: GraphClip[] }
export interface GraphDescription { master?: number; tracks: GraphTrack[] }

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string }
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })
const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const inRange = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const isInt = (v: unknown, lo: number, hi: number): v is number => inRange(v, lo, hi) && Number.isInteger(v)
const onlyKeys = (o: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(o).every((k) => keys.includes(k))

/** Same rule as the id check of the protocol: 1..128 characters, no control characters. */
export function isValidId(v: unknown): v is string {
  return typeof v === 'string' && v.length >= 1 && v.length <= MAX_ID_LENGTH && !/[\u0000-\u001f\u007f]/.test(v)
}

/** Validates a graph description (untrusted input). Returns it unchanged on success. */
export function validateGraphDescription(v: unknown): Checked<GraphDescription> {
  if (!isPlain(v) || !onlyKeys(v, ['master', 'tracks'])) return bad('bad graph')
  if (v['master'] !== undefined && !inRange(v['master'], 0, MAX_GAIN)) return bad('master gain out of range')
  const tracks = v['tracks']
  if (!Array.isArray(tracks) || tracks.length > MAX_TRACKS) return bad('bad or too many tracks')
  const seen = new Set<string>()
  let total = 0
  for (const t of tracks) {
    if (!isPlain(t) || !onlyKeys(t, ['id', 'gain', 'pan', 'mute', 'solo', 'clips'])) return bad('bad track')
    if (!isValidId(t['id'])) return bad('bad track id')
    if (seen.has(t['id'])) return bad('duplicate track id')
    seen.add(t['id'])
    if (t['gain'] !== undefined && !inRange(t['gain'], 0, MAX_GAIN)) return bad('gain out of range')
    if (t['pan'] !== undefined && !inRange(t['pan'], -1, 1)) return bad('pan out of range')
    if (t['mute'] !== undefined && typeof t['mute'] !== 'boolean') return bad('bad mute flag')
    if (t['solo'] !== undefined && typeof t['solo'] !== 'boolean') return bad('bad solo flag')
    const clips = t['clips']
    if (clips !== undefined && (!Array.isArray(clips) || clips.length > MAX_CLIPS_PER_TRACK)) return bad('bad or too many clips')
    total += Array.isArray(clips) ? clips.length : 0
    if (total > MAX_CLIPS_TOTAL) return bad('too many clips')
    for (const c of (Array.isArray(clips) ? clips : []) as unknown[]) {
      if (!isPlain(c) || !onlyKeys(c, ['id', 'start', 'length', 'source'])) return bad('bad clip')
      if (c['id'] !== undefined && !isValidId(c['id'])) return bad('bad clip id')
      if (!isInt(c['start'], 0, MAX_SAMPLE)) return bad('clip start out of range')
      if (!isInt(c['length'], 1, MAX_SAMPLE)) return bad('clip length out of range')
      const s = c['source']
      if (!isPlain(s) || !onlyKeys(s, ['kind', 'freq', 'amp'])) return bad('bad clip source')
      if (s['kind'] !== 'sine' && s['kind'] !== 'click' && s['kind'] !== 'dc') return bad('unknown source kind')
      if (s['freq'] !== undefined && !inRange(s['freq'], 1, 20000)) return bad('frequency out of range')
      if (s['amp'] !== undefined && !inRange(s['amp'], 0, 1)) return bad('amplitude out of range')
    }
  }
  return { ok: true, value: v as unknown as GraphDescription }
}

// ---- building from a project's music section ----

export interface MusicClipInput { id: string; startSample: number; lengthSamples: number; source: ClipSource }
export interface MusicTrackInput { id: string; gain?: number; pan?: number; mute?: boolean; solo?: boolean; clips: MusicClipInput[] }
/** What the music section of a project provides (DAW-B5 maps its model to this). Sample positions are at `sampleRate`. */
export interface MusicSectionInput { sampleRate: number; masterGain?: number; tracks: MusicTrackInput[] }

const r6 = (n: number): number => Math.round(n * 1e6) / 1e6

/**
 * Pure function: the same section always yields the same description (and the same JSON text, see `serializeGraph`).
 * Track order is the mix order. Clips are sorted by start then id. Numbers are normalised (integers for samples, 6 decimals
 * for levels) and every optional field is written explicitly, so equal projects produce byte-equal descriptions.
 */
export function buildGraphDescription(section: MusicSectionInput): Checked<GraphDescription> {
  const tracks: GraphTrack[] = section.tracks.map((t) => ({
    id: t.id,
    gain: r6(t.gain ?? 1),
    pan: r6(t.pan ?? 0),
    mute: t.mute === true,
    solo: t.solo === true,
    clips: [...t.clips]
      .sort((a, b) => a.startSample - b.startSample || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      .map((c) => ({
        id: c.id,
        start: Math.round(c.startSample),
        length: Math.round(c.lengthSamples),
        source: { kind: c.source.kind, freq: r6(c.source.freq ?? 440), amp: r6(c.source.amp ?? 0.5) }
      }))
  }))
  return validateGraphDescription({ master: r6(section.masterGain ?? 1), tracks })
}

/** Deterministic JSON text of a description: fixed key order, no whitespace. */
export function serializeGraph(g: GraphDescription): string {
  const src = (s: ClipSource): Record<string, unknown> => ({ kind: s.kind, freq: s.freq, amp: s.amp })
  const clip = (c: GraphClip): Record<string, unknown> => ({ id: c.id, start: c.start, length: c.length, source: src(c.source) })
  const track = (t: GraphTrack): Record<string, unknown> => ({ id: t.id, gain: t.gain, pan: t.pan, mute: t.mute, solo: t.solo, clips: (t.clips ?? []).map(clip) })
  return JSON.stringify({ master: g.master, tracks: g.tracks.map(track) })
}
