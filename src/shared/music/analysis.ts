/**
 * Time-indexed audio analysis (ARCH-2). Pure: no I/O, no clock, no audio thread.
 *
 * The project section holds only REFERENCES (`AnalysisRef`): media, content hash, analyser id + version, sample
 * rate, hop size and whether the media is protected. The values (`AnalysisData`) live in the shared render cache,
 * keyed by content hash + analyser version (`analysisCacheKey`). Protected media's analysis goes to the private
 * location only (`analysisStorage`), the same rule `privateRender.ts` applies to renders.
 *
 * Video effects read analysis the way they read keyframes: a pure lookup at a frame, through `timebase.ts`.
 * The real-time audio thread never reads this data (see docs/spec/2026-11-04-timing-model.md, section 6).
 */
import { SAMPLE_RATES, framesToSamples, samplesToFrames, MAX_BPM, MIN_BPM, type Fps } from './timebase'
import { isInt, isMusicId, isObj, isSample } from './check'
import { contentAnalyserKey, contentAnalyserStorage, registerAnalyser } from '../mediaIndex'

/** Same shape as the music model's `MediaRef` (declared here so this module does not import `model.ts`, which imports it). */
type MediaRef = { kind: 'project' | 'library' | 'music'; id: string }

export const ANALYSIS_VERSION = 1
export const ANALYSIS_CAPS = {
  refs: 256,
  /** Hop count of one analysis (every value stream has this length). */
  hops: 1_000_000,
  bands: 8,
  /** Onsets or beats in one analysis. */
  events: 100_000,
  hopSize: 65_536,
  analyserVersion: 1000
} as const

export interface AnalysisRef {
  id: string
  media: MediaRef
  /** Lowercase hex SHA-256 of the media file's bytes. */
  contentHash: string
  analyser: { id: string; version: number }
  sampleRate: number
  hopSize: number
  /** Protected media: stored only in the private location. */
  protected: boolean
  [unknown: string]: unknown
}

/** The values of one analysis, as held in the cache. Hop-indexed streams all have the same length. */
export interface AnalysisData {
  sampleRate: number
  hopSize: number
  /** dBFS per hop. */
  rms?: number[]
  /** bands[b][i]: level in dB of band b at hop i. */
  bands?: number[][]
  /** Sorted sample positions (at `sampleRate`). */
  onsets?: number[]
  beats?: number[]
  /** Tempo estimate in bpm, or null when none was made. */
  tempoBpm?: number | null
  /** DAW-D13c2: the loop analyser's result (analyser `loop` v1). Absent = not analysed or none stored. */
  loop?: { startSample: number; endSample: number; score: number }
  /** NF-6 (analyser `key-chords-tempo`): length of the analysed audio in samples at `sampleRate`. */
  lengthSamples?: number
  /** R14-beats: sorted bar-start sample positions (a subset of `beats`) and the beats per bar they were computed for. */
  downbeats?: number[]
  beatsPerBar?: number
  /** R14-beats: 0..1 confidence of the chosen downbeat phase. */
  downbeatConfidence?: number
  /** NF-6: confidence 0..1 of `tempoBpm` and `beats`. */
  tempoConfidence?: number
  /** NF-6: one key for the file; tonic is a pitch class 0 (C) .. 11 (B); confidence 0..1. */
  key?: { tonic: number; mode: 'major' | 'minor'; confidence: number } | null
  /** NF-6: chord segments in order, not overlapping; root/quality null = no chord; confidence 0..1. */
  chords?: { startSample: number; endSample: number; root: number | null; quality: 'maj' | 'min' | '7' | 'maj7' | 'min7' | null; confidence: number }[]
}

const CHORD_QUALITY_SET = new Set(['maj', 'min', '7', 'maj7', 'min7'])
const isUnit = (v: unknown): boolean => typeof v === 'number' && v >= 0 && v <= 1
const isPitchClass = (v: unknown): boolean => isInt(v) && (v as number) >= 0 && (v as number) <= 11

function fail(m: string): never {
  throw new Error(m)
}

/** Where an analysis lives: protected media only in the private location (shared mediaIndex rule). */
export const analysisStorage = (ref: Pick<AnalysisRef, 'protected'>): 'shared' | 'private' => contentAnalyserStorage(ref.protected)

/** Cache key: content hash + analyser id and version + hop size. A new analyser version never reads an old result. */
export const analysisCacheKey = (ref: Pick<AnalysisRef, 'contentHash' | 'analyser' | 'hopSize'>): string =>
  contentAnalyserKey(ref.contentHash, ref.analyser, ref.hopSize)

/** Throws with the reason when `raw` is not a valid list of analysis references. Caps are checked before any element is read. */
export function validateAnalysisRefs(raw: unknown): AnalysisRef[] {
  if (!Array.isArray(raw)) fail('analysis is not a list')
  if (raw.length > ANALYSIS_CAPS.refs) fail(`more than ${ANALYSIS_CAPS.refs} analysis references`)
  const ids = new Set<string>()
  for (const r of raw as unknown[]) {
    if (!isObj(r)) fail('an analysis reference is not an object')
    if (!isMusicId(r.id) || ids.has(r.id as string)) fail('an analysis reference id is missing, invalid or duplicated')
    ids.add(r.id as string)
    const where = `analysis ${String(r.id)}`
    const m = r.media
    if (!isObj(m) || (m.kind !== 'project' && m.kind !== 'library') || !isMusicId(m.id)) fail(`${where}: media reference is invalid`)
    if (typeof r.contentHash !== 'string' || !/^[0-9a-f]{64}$/.test(r.contentHash)) fail(`${where}: content hash is invalid`)
    const a = r.analyser
    if (!isObj(a) || !isMusicId(a.id) || !isInt(a.version) || a.version < 1 || a.version > ANALYSIS_CAPS.analyserVersion) fail(`${where}: analyser is invalid`)
    if (!(SAMPLE_RATES as readonly number[]).includes(r.sampleRate as number)) fail(`${where}: sample rate is not supported`)
    if (!isInt(r.hopSize) || r.hopSize < 1 || r.hopSize > ANALYSIS_CAPS.hopSize) fail(`${where}: hop size out of range`)
    if (typeof r.protected !== 'boolean') fail(`${where}: protected must be true or false`)
  }
  return raw as AnalysisRef[]
}

/**
 * Throws with the reason when `raw` is not valid analysis data. Lists are length-checked before iteration, so a corrupt
 * cache file cannot make this allocate or loop without bound.
 */
export function validateAnalysisData(raw: unknown): AnalysisData {
  if (!isObj(raw)) fail('analysis data is not an object')
  const d = raw as Record<string, unknown>
  if (!(SAMPLE_RATES as readonly number[]).includes(d.sampleRate as number)) fail('sample rate is not supported')
  if (!isInt(d.hopSize) || d.hopSize < 1 || d.hopSize > ANALYSIS_CAPS.hopSize) fail('hop size out of range')
  const hopArray = (v: unknown, name: string): number[] => {
    if (!Array.isArray(v) || v.length > ANALYSIS_CAPS.hops) fail(`${name} is missing or has too many hops`)
    for (const x of v as unknown[]) if (typeof x !== 'number' || !Number.isFinite(x)) fail(`${name} holds a value that is not a finite number`)
    return v as number[]
  }
  const hops = d.rms !== undefined ? hopArray(d.rms, 'rms') : undefined
  const n = hops?.length
  if (d.bands !== undefined) {
    if (!Array.isArray(d.bands) || d.bands.length > ANALYSIS_CAPS.bands) fail('bands is not a list or has too many bands')
    for (const row of d.bands as unknown[]) {
      const r = hopArray(row, 'bands')
      if (n !== undefined && r.length !== n) fail('band lengths do not match the rms length')
    }
  }
  const events = (v: unknown, name: string): void => {
    if (v === undefined) return
    if (!Array.isArray(v) || v.length > ANALYSIS_CAPS.events) fail(`${name} is not a list or has too many entries`)
    let prev = 0
    for (const x of v as unknown[]) {
      if (!isSample(x) || x < prev) fail(`${name} must be sorted sample positions`)
      prev = x
    }
  }
  events(d.onsets, 'onsets')
  events(d.beats, 'beats')
  events(d.downbeats, 'downbeats')
  if (d.beatsPerBar !== undefined && !(isInt(d.beatsPerBar) && d.beatsPerBar >= 1 && d.beatsPerBar <= 16)) fail('beats per bar out of range')
  if (d.downbeatConfidence !== undefined && !isUnit(d.downbeatConfidence)) fail('downbeat confidence out of range')
  if (d.tempoBpm !== undefined && d.tempoBpm !== null && !(typeof d.tempoBpm === 'number' && d.tempoBpm >= MIN_BPM && d.tempoBpm <= MAX_BPM)) fail('tempo estimate out of range')
  if (d.loop !== undefined) {
    const l = d.loop
    if (!isObj(l) || !isSample(l.startSample) || !isSample(l.endSample) || (l.endSample as number) <= (l.startSample as number)) fail('loop region is invalid')
    if (typeof l.score !== 'number' || !(l.score >= 0 && l.score <= 1)) fail('loop score out of range')
  }
  if (d.lengthSamples !== undefined && !isSample(d.lengthSamples)) fail('length is invalid')
  if (d.tempoConfidence !== undefined && !isUnit(d.tempoConfidence)) fail('tempo confidence out of range')
  if (d.key !== undefined && d.key !== null) {
    const k = d.key
    if (!isObj(k) || !isPitchClass(k.tonic) || (k.mode !== 'major' && k.mode !== 'minor') || !isUnit(k.confidence)) fail('key is invalid')
  }
  if (d.chords !== undefined) {
    if (!Array.isArray(d.chords) || d.chords.length > ANALYSIS_CAPS.events) fail('chords is not a list or has too many entries')
    let prevEnd = 0
    for (const c of d.chords as unknown[]) {
      if (!isObj(c) || !isSample(c.startSample) || !isSample(c.endSample) || (c.endSample as number) <= (c.startSample as number) || (c.startSample as number) < prevEnd) fail('chord segments must be ordered and not overlap')
      prevEnd = c.endSample as number
      const none = c.root === null && c.quality === null
      if (!none && !(isPitchClass(c.root) && CHORD_QUALITY_SET.has(c.quality as string))) fail('chord label is invalid')
      if (!isUnit(c.confidence)) fail('chord confidence out of range')
    }
  }
  return raw as unknown as AnalysisData
}

/** Index of the hop that holds `sample` (a position on the project timeline at `sr`), or null outside the analysed range. */
export function hopIndexAtSample(data: AnalysisData, sample: number, sr: number): number | null {
  if (!isSample(sample) || !(SAMPLE_RATES as readonly number[]).includes(sr)) return null
  // Exact integer math: analysis sample = floor(sample * analysisRate / sr).
  const at = Number((BigInt(sample) * BigInt(data.sampleRate)) / BigInt(sr))
  const hop = Math.floor(at / data.hopSize)
  const count = data.rms?.length ?? data.bands?.[0]?.length ?? 0
  return hop >= 0 && hop < count ? hop : null
}

/** dBFS of the RMS stream at a project sample position. undefined outside the analysed range or when there is no RMS stream. */
export function rmsAtSample(data: AnalysisData, sample: number, sr: number): number | undefined {
  const i = hopIndexAtSample(data, sample, sr)
  return i === null ? undefined : data.rms?.[i]
}

/** Level of band `band` at a project sample position. */
export function bandAtSample(data: AnalysisData, band: number, sample: number, sr: number): number | undefined {
  const i = hopIndexAtSample(data, sample, sr)
  return i === null ? undefined : data.bands?.[band]?.[i]
}

/** The RMS value at the first sample of a video frame, sampled through `timebase.ts`. */
export function rmsAtFrame(data: AnalysisData, frame: number, sr: number, fps: Fps): number | undefined {
  return rmsAtSample(data, framesToSamples(frame, sr, fps), sr)
}

/** Frame numbers that hold an onset or beat (`kind`) on the project timeline at `sr`, sorted and unique. */
export function eventFrames(data: AnalysisData, kind: 'onsets' | 'beats', sr: number, fps: Fps): number[] {
  const out = new Set<number>()
  for (const s of data[kind] ?? []) {
    const sample = Number((BigInt(s) * BigInt(sr)) / BigInt(data.sampleRate))
    out.add(samplesToFrames(sample, sr, fps))
  }
  return [...out].sort((a, b) => a - b)
}

// ---- test analyser -------------------------------------------------------------------------------------------------

/** The deterministic test analyser used by fixtures. Real analysers (beats, bands) plug in later under their own ids. */
export const RMS_TEST_ANALYSER = { id: 'test-rms', version: 1 } as const

/**
 * Registers music analyser keys on the shared media-analysis cache (ADR-005: one cache).
 * Ids match `MUSIC_ANALYSER` / `LOOP_ANALYSER` without importing those modules (Owns: keys only).
 */
export function registerMusicAnalyserKeys(): void {
  registerAnalyser({ id: RMS_TEST_ANALYSER.id, version: RMS_TEST_ANALYSER.version, sink: 'analysis-caches', status: 'active', label: 'Test RMS (fixtures)' })
  registerAnalyser({ id: 'key-chords-tempo', version: 1, sink: 'analysis-caches', status: 'active', label: 'Key, chords and tempo (NF-6)' })
  registerAnalyser({ id: 'loop', version: 1, sink: 'analysis-caches', status: 'active', label: 'Loop finder (DAW-D13c)' })
}

registerMusicAnalyserKeys()

/** dBFS RMS per hop of `samples` (mono, values in -1..1). Same input, same output, in any run. */
export function analyseRmsTest(samples: ArrayLike<number>, sampleRate: number, hopSize: number): AnalysisData {
  if (!(SAMPLE_RATES as readonly number[]).includes(sampleRate)) fail('sample rate is not supported')
  if (!isInt(hopSize) || hopSize < 1 || hopSize > ANALYSIS_CAPS.hopSize) fail('hop size out of range')
  const hops = Math.ceil(samples.length / hopSize)
  if (hops > ANALYSIS_CAPS.hops) fail('input is too long to analyse in one pass')
  const rms: number[] = []
  for (let h = 0; h < hops; h++) {
    const from = h * hopSize
    const to = Math.min(samples.length, from + hopSize)
    let sum = 0
    for (let i = from; i < to; i++) sum += samples[i] * samples[i]
    const r = Math.sqrt(sum / (to - from))
    rms.push(20 * Math.log10(Math.max(r, 1e-9)))
  }
  return { sampleRate, hopSize, rms }
}
