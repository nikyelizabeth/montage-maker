/**
 * Capture audio tracks (CAP-audio-tracks): pure, Electron-free model for separate synchronized capture audio tracks.
 *
 * - `planTracks` turns the sources the user granted into a track list (system / mic / app) plus an optional mixed track.
 *   A source without a grant is never recorded; it is listed as skipped with a plain-language reason.
 * - `BoundedChunkQueue` is the hand-off between a (real-time) producer and the writer: when full it DROPS and counts, it never blocks.
 * - `measureSync` compares each track's first/last capture timestamp with the reference track and checks it against SYNC_TOLERANCE_MS.
 * - `studioLayout` is what Video / Music Studio read to open a capture with its tracks intact (one lane per track, same offset base).
 */

export type AudioTrackKind = 'system' | 'mic' | 'app' | 'mixed'

export type AudioGrant = 'granted' | 'revoked' | 'disconnected' | 'unsupported'

export interface AudioSource {
  id: string
  kind: Exclude<AudioTrackKind, 'mixed'>
  label: string
  grant: AudioGrant
  sampleRate?: number
  channels?: number
}

export interface AudioTrackSpec {
  /** Stable id, `t<n>` in layout order. */
  id: string
  kind: AudioTrackKind
  label: string
  sampleRate: number
  channels: number
  /** Source ids that feed it (a stem has one, the mixed track has all stems). */
  sources: string[]
}

export interface PlannedTracks { tracks: AudioTrackSpec[]; skipped: Array<{ source: string; reason: string }> }

/** Documented tolerance: tracks of one capture must start and end within this many milliseconds of each other. */
export const SYNC_TOLERANCE_MS = 20
export const MAX_AUDIO_TRACKS = 8

const KIND_ORDER: Record<AudioTrackKind, number> = { system: 0, mic: 1, app: 2, mixed: 3 }

const REASONS: Record<Exclude<AudioGrant, 'granted'>, string> = {
  revoked: 'Access was revoked, so this source is not recorded.',
  disconnected: 'The device is disconnected, so this source is not recorded.',
  unsupported: 'This source is not supported on this system.'
}

export function planTracks(sources: readonly AudioSource[], opts: { mixed?: boolean } = {}): PlannedTracks {
  const skipped: PlannedTracks['skipped'] = []
  const ok: AudioSource[] = []
  const seen = new Set<string>()
  for (const s of sources) {
    if (!s.id || !s.label || seen.has(s.id)) { skipped.push({ source: s.id || '(unnamed)', reason: 'The audio source is incomplete or listed twice.' }); continue }
    seen.add(s.id)
    if (s.grant !== 'granted') { skipped.push({ source: s.id, reason: REASONS[s.grant] }); continue }
    ok.push(s)
  }
  ok.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
  const limit = MAX_AUDIO_TRACKS - (opts.mixed ? 1 : 0)
  for (const s of ok.splice(limit)) skipped.push({ source: s.id, reason: 'Too many audio tracks for one capture.' })
  const tracks: AudioTrackSpec[] = ok.map((s, i) => ({
    id: `t${i}`, kind: s.kind, label: s.label, sampleRate: s.sampleRate ?? 48000, channels: s.channels ?? 2, sources: [s.id]
  }))
  if (opts.mixed && tracks.length >= 2) {
    tracks.push({
      id: `t${tracks.length}`, kind: 'mixed', label: 'Mixed', sampleRate: Math.max(...tracks.map((t) => t.sampleRate)),
      channels: 2, sources: tracks.map((t) => t.sources[0]!)
    })
  }
  return { tracks, skipped }
}

/** Bounded hand-off: `push` never waits. A full queue drops the NEW chunk and counts it (the producer may be a real-time thread). */
export class BoundedChunkQueue<T> {
  private readonly items: T[] = []
  private dropped = 0
  private readonly capacity: number
  constructor(capacity: number) {
    if (!(capacity >= 1)) throw new Error('Queue capacity must be at least 1.')
    this.capacity = capacity
  }
  push(item: T): boolean {
    if (this.items.length >= this.capacity) { this.dropped++; return false }
    this.items.push(item)
    return true
  }
  shift(): T | undefined { return this.items.shift() }
  get length(): number { return this.items.length }
  get droppedCount(): number { return this.dropped }
}

export interface TrackTiming {
  trackId: string
  /** Capture clock (ms since the capture started) of the first and last sample actually recorded. */
  firstMs: number
  lastMs: number
  /** Chunks dropped because the writer was behind. */
  dropped?: number
}

export interface SyncReport {
  ok: boolean
  /** Per-track start offset against the earliest track, in ms. */
  offsetsMs: Record<string, number>
  /** Largest start or end disagreement, in ms. */
  worstMs: number
  problems: string[]
}

export function measureSync(timings: readonly TrackTiming[], toleranceMs = SYNC_TOLERANCE_MS): SyncReport {
  const problems: string[] = []
  const offsetsMs: Record<string, number> = {}
  if (timings.length === 0) return { ok: true, offsetsMs, worstMs: 0, problems }
  const start = Math.min(...timings.map((t) => t.firstMs))
  const end = Math.max(...timings.map((t) => t.lastMs))
  let worst = 0
  for (const t of timings) {
    offsetsMs[t.trackId] = t.firstMs - start
    worst = Math.max(worst, t.firstMs - start, end - t.lastMs)
    if (t.dropped) problems.push(`Track ${t.trackId} lost ${t.dropped} chunk(s) because the writer was behind.`)
  }
  if (worst > toleranceMs) problems.push(`Tracks are out of sync by ${worst.toFixed(1)} ms (limit ${toleranceMs} ms).`)
  return { ok: problems.length === 0, offsetsMs, worstMs: worst, problems }
}

/** Saved beside the capture: which track is stored where and how to line them up. */
export interface AudioManifest {
  format: 1
  tracks: Array<AudioTrackSpec & { captureId: string; offsetMs: number }>
}

export function cleanManifest(raw: unknown): AudioManifest | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  if (m['format'] !== 1 || !Array.isArray(m['tracks'])) return null
  const tracks: AudioManifest['tracks'] = []
  for (const t of m['tracks'] as unknown[]) {
    if (!t || typeof t !== 'object') return null
    const o = t as Record<string, unknown>
    if (typeof o['id'] !== 'string' || typeof o['label'] !== 'string' || typeof o['captureId'] !== 'string' || !/^[0-9a-f]{32}$/.test(o['captureId'])) return null
    if (!(o['kind'] === 'system' || o['kind'] === 'mic' || o['kind'] === 'app' || o['kind'] === 'mixed')) return null
    if (!Number.isFinite(o['sampleRate']) || !Number.isFinite(o['channels']) || !Number.isFinite(o['offsetMs']) || !Array.isArray(o['sources'])) return null
    tracks.push({
      id: o['id'], kind: o['kind'], label: o['label'], captureId: o['captureId'], sampleRate: o['sampleRate'] as number,
      channels: o['channels'] as number, offsetMs: Math.max(0, o['offsetMs'] as number), sources: (o['sources'] as unknown[]).filter((s): s is string => typeof s === 'string')
    })
    if (tracks.length > MAX_AUDIO_TRACKS) return null
  }
  return { format: 1, tracks }
}

export interface StudioLane { trackId: string; captureId: string; name: string; kind: AudioTrackKind; offsetMs: number; muted: boolean }

/**
 * Lanes for Video Studio / Music Studio. Every track keeps its own lane and offset; the mixed track is added muted so it does not
 * double the stems, but stays available.
 */
export function studioLayout(m: AudioManifest): StudioLane[] {
  return m.tracks.map((t) => ({ trackId: t.id, captureId: t.captureId, name: t.label, kind: t.kind, offsetMs: t.offsetMs, muted: t.kind === 'mixed' }))
}

export type OpenStudio = 'video' | 'music'

/** A lane in a studio's own units: Video places on the timeline in seconds, Music also gets the beat position at the project tempo. */
export interface OpenLane extends StudioLane { studio: OpenStudio; startSec: number; startBeat?: number }

/**
 * Open path for Video Studio and Music Studio (CAP-audio-tracks-open). Both read the same `studioLayout`, so lanes, order, offsets
 * and the muted mixed track are identical; the studio only changes the unit of the start position. `bpm` is required for Music.
 */
export function openCaptureAudio(m: AudioManifest, studio: OpenStudio, opts: { bpm?: number } = {}): OpenLane[] {
  const bpm = opts.bpm
  if (studio === 'music' && !(typeof bpm === 'number' && Number.isFinite(bpm) && bpm > 0)) throw new Error('Music Studio needs a tempo to place capture audio.')
  return studioLayout(m).map((l) => {
    const startSec = l.offsetMs / 1000
    return studio === 'music' ? { ...l, studio, startSec, startBeat: (startSec * bpm!) / 60 } : { ...l, studio, startSec }
  })
}
