/**
 * Local media analysis (no models): shot boundaries, brightness, loudness, silence and sound activity read from
 * FFmpeg's own output. Pure parsing and derivation here; `main/library/indexer.ts` runs FFmpeg. The result is kept
 * on the Library item inside its own (possibly encrypted) index, never in a file of its own.
 * Design: docs/spec/2026-11-02-operation-layer-design.md section 2.
 */
export const ANALYSIS_VERSION = 2
/** Size of the grey frames read for quality signals and hashes, and how many are read per file. */
export const QUALITY_W = 160
export const QUALITY_H = 120
export const QUALITY_FRAMES = 6
/** Variance of the Laplacian below this on a 160x120 frame reads as blurry (est.; tune with real material). */
export const BLUR_LIMIT = 40
/** A frame with less contrast than this (standard deviation, 0..255) is flat, not blurry. */
export const FLAT_STDDEV = 8
/** Near-duplicate threshold: mean Hamming distance of 64-bit dHashes. */
export const NEAR_DUPLICATE_BITS = 6
export const MAX_SCENES = 100
export const MAX_SPANS = 100
export const MAX_KEYFRAMES = 12
export const MAX_TRANSCRIPT_SEGMENTS = 2000
/** Longest stretch read from one file; longer files are marked `partial`. */
export const ANALYSIS_SECONDS = 1800
export const SILENCE_DB = -45
export const SILENCE_MIN = 0.5

export interface TranscriptSegment {
  start: number
  end: number
  text: string
}

/** The hook a later speech-to-text engine plugs into. None ships with the app. */
export interface Transcriber {
  id: string
  transcribe(file: string, signal: AbortSignal): Promise<{ lang: string; segments: TranscriptSegment[] } | null>
}
let transcriber: Transcriber | null = null
export const registerTranscriber = (t: Transcriber | null): void => void (transcriber = t)
export const currentTranscriber = (): Transcriber | null => transcriber

export type Brightness = 'dark' | 'normal' | 'bright'
export type Pace = 'calm' | 'moderate' | 'busy'

export interface MediaAnalysis {
  v: number
  at: string
  /** `size|mtime` and asset version it was made from; a different value means it is stale. */
  source: string
  version: number
  partial?: boolean
  error?: string
  /** Strict mode needs a decrypted copy for this item; tried again only when the item changes. */
  skipped?: 'strict'
  /** Shot boundaries, seconds. */
  scenes?: number[]
  /**
   * NF-3 scene-detect report (hard cuts + gradual transitions). Lives on the asset with other analysis
   * (shared analysis-cache sink `library-asset`); never a second cache file.
   */
  sceneDetect?: SceneDetectReport
  keyframes?: number[]
  pace?: Pace
  brightness?: { mean: number; label: Brightness }
  loudness?: { lufs: number | null; peak: number | null }
  silences?: [number, number][]
  /** Spans with sound: a stand-in for speech activity (nothing here tells speech from music). */
  activity?: [number, number][]
  silent?: boolean
  /** Picture quality from a few grey frames (version 2). */
  quality?: Quality
  /** 64-bit dHash (16 hex digits) of the sampled frames, for near-duplicate grouping (version 2). */
  hashes?: string[]
  transcript?: { lang: string; by: string; segments: TranscriptSegment[] }
  /** Tier 2 (model-based) result: automatic tags, kept apart from the user's tags. Its vectors live in the vector sidecar. */
  semantic?: SemanticInfo
  /**
   * SF-4: user-chosen face **group names** only (never biometric identity / embeddings).
   * Empty or absent until the user labels groups; the `faces` analyser stays reserved (no identity model).
   */
  faceGroups?: string[]
}

/** NF-3 cut kind: hard cut vs gradual (dissolve / fade / wipe-like) transition. */
export type SceneCutKind = 'hard' | 'gradual'

/** One detected shot boundary (seconds from start). */
export interface SceneCut {
  t: number
  kind: SceneCutKind
  /** Peak FFmpeg scene-score that triggered this cut when known (0..1). */
  score?: number
}

/**
 * Opt-in scene-detect result (analyser id `scene-detect`). Tolerances are part of the contract so fixtures
 * and apply steps share one acceptance band.
 */
export interface SceneDetectReport {
  v: number
  by: 'scene-detect'
  analyserVersion: number
  at: string
  source: string
  /** Nominal fps used for the ±1-frame hard-cut band (fixture / probe hint). */
  fps: number
  cuts: SceneCut[]
  /** Acceptance bands (recorded; hard = ±1 frame at `fps`; gradual midpoint within this many seconds). */
  tolerances: { hardFrames: number; gradualSec: number }
  /** Scene-score thresholds used (hard = high; gradual = lower histogram/scene-score tier). */
  thresholds: { hard: number; gradual: number }
}

/** Shared analysis-cache registration for the NF-3 FFmpeg scene-detect job. */
export const SCENE_DETECT_ANALYSER = { id: 'scene-detect', version: 1 } as const
/** FFmpeg `select=gt(scene,…)` hard-cut tier (matches library-tier1). */
export const SCENE_HARD_SCORE = 0.35
/** Lower scene-score / histogram tier for gradual transitions (soft fades need ~0.05). */
export const SCENE_GRADUAL_SCORE = 0.05
/** Hard-cut acceptance: within this many frames of the known cut (draft / AI-audit). */
export const SCENE_HARD_TOLERANCE_FRAMES = 1
/** Gradual midpoint acceptance band (seconds); recorded for fixtures and apply. */
export const SCENE_GRADUAL_TOLERANCE_SEC = 0.5
export const SCENE_DETECT_REPORT_VERSION = 1

export interface SemanticInfo {
  /** Model, revision and vocabulary version it was made with; another value means it is stale. */
  model: string
  at: string
  /** Zero-shot tags (never merged into the user's tags; accepting one is `library.addTags`). */
  tags: string[]
  /** The item could not be embedded; not retried until the model changes. */
  failed?: true
}

export type ResolutionClass = 'sd' | 'hd' | 'fhd' | 'uhd'
export type LengthClass = 'short' | 'medium' | 'long'
export type ExposureLabel = 'ok' | 'underexposed' | 'overexposed'

export interface Quality {
  /** Median variance of the Laplacian over the sampled frames (higher is sharper). */
  blur: number
  blurry: boolean
  /** Share of pixels clipped to black / white, 0..1. */
  clipLow: number
  clipHigh: number
  exposure: ExposureLabel
  res?: ResolutionClass
  len?: LengthClass
}

const r1 = (n: number): number => Math.round(n * 10) / 10
const r2 = (n: number): number => Math.round(n * 100) / 100

/** Variance of the 4-neighbour Laplacian over the interior of a w x h grey frame. */
export function laplacianVariance(g: Uint8Array, w: number, h: number): number {
  if (w < 3 || h < 3 || g.length < w * h) return 0
  let sum = 0
  let sq = 0
  let n = 0
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const v = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i]
      sum += v
      sq += v * v
      n++
    }
  const mean = sum / n
  return sq / n - mean * mean
}

function stddev(g: Uint8Array): number {
  let s = 0
  let q = 0
  for (const v of g) {
    s += v
    q += v * v
  }
  const m = s / g.length
  return Math.sqrt(Math.max(0, q / g.length - m * m))
}

/** Share of pixels at or below `lo` and at or above `hi`. */
export function clipping(g: Uint8Array, lo = 8, hi = 247): { low: number; high: number } {
  if (!g.length) return { low: 0, high: 0 }
  let l = 0
  let h = 0
  for (const v of g) {
    if (v <= lo) l++
    else if (v >= hi) h++
  }
  return { low: l / g.length, high: h / g.length }
}

export function resolutionClass(width?: number, height?: number): ResolutionClass | undefined {
  if (!width || !height) return undefined
  const long = Math.max(width, height)
  return long >= 3000 ? 'uhd' : long >= 1800 ? 'fhd' : long >= 1200 ? 'hd' : 'sd'
}

export const lengthClass = (seconds?: number | null): LengthClass | undefined => (!seconds || seconds <= 0 ? undefined : seconds < 10 ? 'short' : seconds > 300 ? 'long' : 'medium')

/** Splits concatenated grey frames of w x h; a trailing partial frame is ignored. */
export function splitFrames(buf: Uint8Array, w = QUALITY_W, h = QUALITY_H, max = QUALITY_FRAMES): Uint8Array[] {
  const size = w * h
  const out: Uint8Array[] = []
  for (let o = 0; o + size <= buf.length && out.length < max; o += size) out.push(buf.subarray(o, o + size))
  return out
}

/** 64-bit difference hash: the frame shrunk to 9x8 by area averaging, one bit per left>right neighbour pair. */
export function dHash(g: Uint8Array, w = QUALITY_W, h = QUALITY_H): string {
  const cw = 9
  const ch = 8
  const cells = new Float64Array(cw * ch)
  for (let cy = 0; cy < ch; cy++)
    for (let cx = 0; cx < cw; cx++) {
      const x0 = Math.floor((cx * w) / cw)
      const x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * w) / cw))
      const y0 = Math.floor((cy * h) / ch)
      const y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * h) / ch))
      let s = 0
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += g[y * w + x]
      cells[cy * cw + cx] = s / ((x1 - x0) * (y1 - y0))
    }
  let hex = ''
  for (let cy = 0; cy < ch; cy++) {
    let byte = 0
    for (let cx = 0; cx < 8; cx++) byte = (byte << 1) | (cells[cy * cw + cx] > cells[cy * cw + cx + 1] ? 1 : 0)
    hex += byte.toString(16).padStart(2, '0')
  }
  return hex
}

const POP = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4]
/** Number of differing bits between two equal-length hex hashes (Infinity when they are not comparable). */
export function hamming(a: string, b: string): number {
  if (a.length !== b.length || !/^[0-9a-f]+$/.test(a) || !/^[0-9a-f]+$/.test(b)) return Infinity
  let d = 0
  for (let i = 0; i < a.length; i++) d += POP[parseInt(a[i], 16) ^ parseInt(b[i], 16)]
  return d
}

/** Mean Hamming distance between two items' hash lists; Infinity unless both have the same number of hashes. */
export function hashDistance(a: string[], b: string[]): number {
  if (!a.length || a.length !== b.length) return Infinity
  let s = 0
  for (let i = 0; i < a.length; i++) s += hamming(a[i], b[i])
  return s / a.length
}

/** Groups of two or more items whose hashes are within `maxBits` of each other (single linkage). Nothing is removed by this. */
export function groupNearDuplicates(items: { id: string; hashes?: string[] }[], maxBits = NEAR_DUPLICATE_BITS): string[][] {
  const list = items.filter((i) => i.hashes && i.hashes.length)
  const parent = list.map((_, i) => i)
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) if (hashDistance(list[i].hashes!, list[j].hashes!) <= maxBits) parent[find(j)] = find(i)
  const groups = new Map<number, string[]>()
  list.forEach((it, i) => {
    const r = find(i)
    groups.set(r, [...(groups.get(r) ?? []), it.id])
  })
  return [...groups.values()].filter((g) => g.length > 1)
}

/** Quality signals and hashes from concatenated QUALITY_W x QUALITY_H grey frames. Null when there is no whole frame. */
export function qualityOf(buf: Uint8Array, dims: { width?: number; height?: number; duration?: number | null } = {}): { quality: Quality; hashes: string[] } | null {
  const frames = splitFrames(buf)
  if (!frames.length) return null
  const blurs = frames.map((f) => laplacianVariance(f, QUALITY_W, QUALITY_H)).sort((a, b) => a - b)
  const blur = blurs[Math.floor(blurs.length / 2)]
  const flat = frames.every((f) => stddev(f) < FLAT_STDDEV)
  let low = 0
  let high = 0
  for (const f of frames) {
    const c = clipping(f)
    low += c.low / frames.length
    high += c.high / frames.length
  }
  const exposure: ExposureLabel = low >= 0.6 ? 'underexposed' : high >= 0.4 ? 'overexposed' : 'ok'
  const res = resolutionClass(dims.width, dims.height)
  const len = lengthClass(dims.duration)
  return {
    quality: { blur: r1(blur), blurry: !flat && blur < BLUR_LIMIT, clipLow: r2(low), clipHigh: r2(high), exposure, ...(res ? { res } : {}), ...(len ? { len } : {}) },
    hashes: frames.map((f) => dHash(f))
  }
}

/** Times of picture changes from `showinfo` lines (pts_time), merged when closer than `gap` seconds. */
export function parseSceneLog(log: string, gap = 0.5): number[] {
  const out: number[] = []
  for (const m of log.matchAll(/showinfo[^\n]*pts_time:\s*([0-9.]+)/g)) {
    const t = Number(m[1])
    if (Number.isFinite(t) && t > 0 && (!out.length || t - out[out.length - 1] >= gap)) out.push(r1(t))
  }
  return out
}

/** Absolute hard-cut acceptance window in seconds (±`SCENE_HARD_TOLERANCE_FRAMES` at `fps`). */
export function sceneHardToleranceSec(fps: number): number {
  const f = fps > 0 && Number.isFinite(fps) ? fps : 25
  return SCENE_HARD_TOLERANCE_FRAMES / f
}

/**
 * Merge hard-tier and gradual-tier scene times into classified cuts.
 * Times that appear (or sit within `mergeGap`) of a hard cut stay hard; remaining gradual-tier hits are gradual.
 */
export function classifySceneCuts(hardTimes: number[], gradualTimes: number[], mergeGap = 0.5): SceneCut[] {
  const hard = [...hardTimes].filter((t) => t > 0 && Number.isFinite(t)).sort((a, b) => a - b)
  const cuts: SceneCut[] = hard.map((t) => ({ t: r1(t), kind: 'hard' as const, score: SCENE_HARD_SCORE }))
  for (const raw of [...gradualTimes].filter((t) => t > 0 && Number.isFinite(t)).sort((a, b) => a - b)) {
    const t = r1(raw)
    if (hard.some((h) => Math.abs(h - t) < mergeGap)) continue
    if (cuts.some((c) => Math.abs(c.t - t) < mergeGap)) continue
    cuts.push({ t, kind: 'gradual', score: SCENE_GRADUAL_SCORE })
  }
  return cuts.sort((a, b) => a.t - b.t).slice(0, MAX_SCENES)
}

/** Build a scene-detect report for the shared analysis-cache (library-asset sink). */
export function buildSceneDetectReport(
  cuts: SceneCut[],
  base: { source: string; fps?: number },
  at = new Date().toISOString()
): SceneDetectReport {
  const fps = base.fps && base.fps > 0 ? base.fps : 25
  return {
    v: SCENE_DETECT_REPORT_VERSION,
    by: 'scene-detect',
    analyserVersion: SCENE_DETECT_ANALYSER.version,
    at,
    source: base.source,
    fps,
    cuts: cuts.slice(0, MAX_SCENES),
    tolerances: { hardFrames: SCENE_HARD_TOLERANCE_FRAMES, gradualSec: SCENE_GRADUAL_TOLERANCE_SEC },
    thresholds: { hard: SCENE_HARD_SCORE, gradual: SCENE_GRADUAL_SCORE }
  }
}

/** Silent spans from `silencedetect` lines; an unfinished span runs to `duration`. */
export function parseSilenceLog(log: string, duration: number): [number, number][] {
  const out: [number, number][] = []
  let open: number | null = null
  for (const m of log.matchAll(/silence_(start|end):\s*(-?[0-9.]+)/g)) {
    const t = Math.max(0, Number(m[2]))
    if (m[1] === 'start') open = t
    else if (open !== null) {
      out.push([r1(open), r1(t)])
      open = null
    }
  }
  if (open !== null && duration > open) out.push([r1(open), r1(duration)])
  return out
}

/** Integrated loudness (LUFS) and true peak (dBFS) from ebur128's closing summary; null when silent. */
export function parseLoudness(log: string): { lufs: number | null; peak: number | null } {
  const tail = log.slice(Math.max(0, log.lastIndexOf('Summary:')))
  const num = (re: RegExp): number | null => {
    const m = re.exec(tail)
    const v = m ? Number(m[1]) : NaN
    return Number.isFinite(v) ? v : null
  }
  return { lufs: num(/I:\s*(-?[0-9.]+)\s*LUFS/), peak: num(/Peak:\s*(-?[0-9.]+)\s*dBFS/) }
}

/** Spans of sound: the complement of the silences within [0, duration]. */
export function complement(silences: [number, number][], duration: number): [number, number][] {
  const out: [number, number][] = []
  let at = 0
  for (const [s, e] of silences) {
    if (s - at >= SILENCE_MIN) out.push([r1(at), r1(s)])
    at = Math.max(at, e)
  }
  if (duration - at >= SILENCE_MIN) out.push([r1(at), r1(duration)])
  return out
}

/** Mean of 8-bit grey samples as 0..1, and its word. */
export function brightnessOf(samples: Uint8Array): { mean: number; label: Brightness } | null {
  if (!samples.length) return null
  let sum = 0
  for (const v of samples) sum += v
  const mean = Math.round((sum / samples.length / 255) * 100) / 100
  return { mean, label: mean < 0.2 ? 'dark' : mean > 0.7 ? 'bright' : 'normal' }
}

export function paceOf(scenes: number, duration: number): Pace {
  const perMin = duration > 0 ? scenes / (duration / 60) : 0
  return perMin < 1 ? 'calm' : perMin < 6 ? 'moderate' : 'busy'
}

export function evenPick<T>(list: T[], max: number): T[] {
  if (list.length <= max) return list
  return Array.from({ length: max }, (_, i) => list[Math.round((i * (list.length - 1)) / (max - 1))])
}

/** Up to `max` representative times: the start and shot changes spread evenly, long takes get midpoints. */
export function keyframesFor(scenes: number[], duration: number, max = MAX_KEYFRAMES): number[] {
  let pts = [0, ...scenes.filter((t) => t > 0 && t < duration)]
  if (pts.length > max) pts = evenPick(pts, max)
  // Few shot changes: add midpoints of the longest gaps so a long take still has several frames.
  const want = Math.min(max, duration >= 20 ? 6 : 3)
  while (pts.length < want && duration > 0) {
    let bi = 0
    let bg = -1
    for (let i = 0; i < pts.length; i++) {
      const g = (pts[i + 1] ?? duration) - pts[i]
      if (g > bg) {
        bg = g
        bi = i
      }
    }
    if (bg < 2) break
    pts.splice(bi + 1, 0, r1(pts[bi] + bg / 2))
  }
  return pts
}

export interface RawFacts {
  duration: number
  hasVideo: boolean
  scenes?: string
  silence?: string
  loudness?: string
  grey?: Uint8Array
  /** Concatenated QUALITY_W x QUALITY_H grey frames for quality signals and hashes. */
  frames?: Uint8Array
  width?: number
  height?: number
  partial: boolean
}

const KNOWN_KEYS = new Set([
  'v',
  'at',
  'source',
  'version',
  'partial',
  'error',
  'skipped',
  'scenes',
  'sceneDetect',
  'keyframes',
  'pace',
  'brightness',
  'loudness',
  'silences',
  'activity',
  'silent',
  'quality',
  'hashes',
  'transcript',
  'semantic',
  'faceGroups'
])

/** A new analysis of the same file keeps fields this version does not know (written by a newer one); a changed file starts clean. */
export function mergeAnalysis(prev: MediaAnalysis | undefined, next: MediaAnalysis): MediaAnalysis {
  if (!prev || prev.source !== next.source || prev.version !== next.version) return next
  const extra: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(prev)) if (!KNOWN_KEYS.has(k) && k !== '__proto__') extra[k] = v
  // The model-based result belongs to the file, not to this pass: it stays until the file or the model changes.
  if (prev.semantic && !next.semantic) extra.semantic = prev.semantic
  // User-named face groups are labels on the file, not from this FFmpeg pass.
  if (prev.faceGroups?.length && !next.faceGroups) extra.faceGroups = prev.faceGroups
  // NF-3 scene-detect report stays across a library-tier1 re-analysis of the same file.
  if (prev.sceneDetect && !next.sceneDetect) extra.sceneDetect = prev.sceneDetect
  return { ...extra, ...next } as MediaAnalysis
}

/** Builds the stored analysis from what FFmpeg printed. */
export function buildAnalysis(f: RawFacts, base: Pick<MediaAnalysis, 'source' | 'version'>, at = new Date().toISOString()): MediaAnalysis {
  const a: MediaAnalysis = { v: ANALYSIS_VERSION, at, source: base.source, version: base.version, ...(f.partial ? { partial: true } : {}) }
  if (f.hasVideo) {
    if (f.scenes !== undefined && f.duration > 0) {
      const scenes = parseSceneLog(f.scenes).slice(0, MAX_SCENES)
      a.scenes = scenes
      a.keyframes = keyframesFor(scenes, f.duration)
      a.pace = paceOf(scenes.length, f.duration)
    }
    const b = f.grey ? brightnessOf(f.grey) : null
    if (b) a.brightness = b
    const q = f.frames ? qualityOf(f.frames, { width: f.width, height: f.height, duration: f.duration }) : null
    if (q) {
      a.quality = q.quality
      a.hashes = q.hashes
    }
  }
  if (f.loudness !== undefined) {
    const l = parseLoudness(f.loudness)
    a.loudness = l
    const sil = parseSilenceLog(f.silence ?? '', f.duration).slice(0, MAX_SPANS)
    a.silences = sil
    a.activity = complement(parseSilenceLog(f.silence ?? '', f.duration), f.duration).slice(0, MAX_SPANS)
    const silentFor = parseSilenceLog(f.silence ?? '', f.duration).reduce((n, [s, e]) => n + (e - s), 0)
    a.silent = l.lufs === null || l.lufs <= -69 || (f.duration > 0 && silentFor >= f.duration * 0.98)
  }
  return a
}

/** Words the Library search matches for an analysed item. */
export function analysisTerms(a: MediaAnalysis | undefined): string {
  if (!a || a.error) return ''
  const t: string[] = []
  if (a.brightness && a.brightness.label !== 'normal') t.push(a.brightness.label)
  const q = a.quality
  if (q) {
    if (a.hashes?.length) {
      if (q.blurry) t.push('blurry out of focus')
      if (q.exposure === 'underexposed') t.push('underexposed')
      if (q.exposure === 'overexposed') t.push('overexposed')
    }
    if (q.res === 'uhd') t.push('4k uhd high resolution')
    else if (q.res === 'fhd') t.push('full hd 1080p')
    else if (q.res === 'hd') t.push('hd 720p')
    else if (q.res === 'sd') t.push('low resolution')
    if (q.len === 'short') t.push('short clip')
    else if (q.len === 'long') t.push('long clip')
  }
  if (a.pace) t.push(a.pace === 'busy' ? 'busy fast cuts' : a.pace === 'calm' ? 'calm slow' : 'moderate')
  if (a.scenes) t.push(a.scenes.length >= 10 ? 'many scenes scene changes' : a.scenes.length ? 'scene changes' : 'single shot')
  if (a.loudness) {
    if (a.silent) t.push('silent no sound')
    else {
      t.push('has sound')
      if (a.loudness.lufs !== null && a.loudness.lufs < -35) t.push('quiet')
      if (a.loudness.lufs !== null && a.loudness.lufs > -14) t.push('loud')
      if (a.silences?.length) t.push('pauses')
    }
  }
  if (a.semantic?.tags.length) t.push(a.semantic.tags.join(' '))
  if (a.transcript) t.push(a.transcript.segments.map((s) => s.text).join(' ').slice(0, 20_000))
  if (a.faceGroups?.length) t.push(a.faceGroups.map((g) => `face-group:${g}`).join(' '))
  return t.join(' ')
}

/** Whether an item needs (re)analysis: never done, older pipeline, or the file changed. Errors and strict skips wait for a change. */
export function needsAnalysis(a: { analysis?: MediaAnalysis; size: number; mtimeMs: number; version: number; kind: string; duration?: number | null; missing?: boolean }): boolean {
  if (a.missing) return false
  if (a.kind !== 'image' && !(a.duration && a.duration > 0)) return false
  const x = a.analysis
  const source = `${a.size}|${Math.round(a.mtimeMs)}`
  if (!x) return true
  return x.v !== ANALYSIS_VERSION || x.source !== source || x.version !== a.version
}

// ---- Shared analysis-cache registry (ADR-005: one cache; SF-4 / CX-1 foundation) ------------------------------------
//
// Library MediaAnalysis stays on the asset index; music time-indexed results stay in AnalysisCaches (shared/private
// Maps). Both use the same content-identity + analyser-version key and the same protected→private storage rule.
// New analysers (OCR/speech/…) register here; NF-3 scene-detect is active (opt-in job). Never a second cache store.

/** Where a registered analyser’s results may live. `library-asset` = MediaAnalysis on the item; `analysis-caches` = music Maps. */
export type AnalyserSink = 'library-asset' | 'analysis-caches'

export type AnalyserStatus = 'active' | 'hook' | 'reserved'

export interface AnalyserRegistration {
  /** Stable id (music-id shape: letters, digits, `:|._-`). */
  id: string
  /** Bump when the result shape or algorithm changes; old keys are never read as current. */
  version: number
  sink: AnalyserSink
  status: AnalyserStatus
  /** Short label for diagnostics / future search explain. */
  label: string
}

const ANALYSER_ID_RE = /^[0-9a-z:|._-]{1,80}$/i

const analyserRegistry = new Map<string, AnalyserRegistration>()
let builtinsReady = false

/** Registers (or replaces) one analyser on the shared cache. Throws on an invalid id/version. */
export function registerAnalyser(reg: AnalyserRegistration): AnalyserRegistration {
  if (!ANALYSER_ID_RE.test(reg.id)) throw new Error(`analyser id is invalid: ${reg.id}`)
  if (!Number.isInteger(reg.version) || reg.version < 1 || reg.version > 1000) throw new Error(`analyser version out of range: ${reg.id}`)
  if (reg.sink !== 'library-asset' && reg.sink !== 'analysis-caches') throw new Error(`analyser sink is invalid: ${reg.id}`)
  if (reg.status !== 'active' && reg.status !== 'hook' && reg.status !== 'reserved') throw new Error(`analyser status is invalid: ${reg.id}`)
  analyserRegistry.set(reg.id, reg)
  return reg
}

export function getAnalyser(id: string): AnalyserRegistration | undefined {
  return analyserRegistry.get(id)
}

export function listAnalysers(): readonly AnalyserRegistration[] {
  return [...analyserRegistry.values()].sort((a, b) => a.id.localeCompare(b.id))
}

/** Clears the registry (tests only). Built-ins are re-applied by `ensureBuiltinAnalysers`. */
export function clearAnalyserRegistryForTests(): void {
  analyserRegistry.clear()
  builtinsReady = false
}

/**
 * Cache key: content identity + analyser id/version + hop size.
 * Same format as music `analysisCacheKey` (content hash is the usual identity; Library may use size|mtime).
 */
export function contentAnalyserKey(contentIdentity: string, analyser: { id: string; version: number }, hopSize = 1): string {
  return `${contentIdentity}-${analyser.id}-v${analyser.version}-h${hopSize}`
}

/** Protected media only in the private map (S1); never a cross-profile / shared plaintext oracle. */
export function contentAnalyserStorage(isProtected: boolean): 'shared' | 'private' {
  return isProtected ? 'private' : 'shared'
}

/** The one logical cache shape (music AnalysisCaches). Callers own the Maps; this module never allocates a second store. */
export interface AnalysisCacheMaps<T = unknown> {
  shared: Map<string, T>
  private: Map<string, T>
}

export interface AnalysisCacheRef {
  contentIdentity: string
  analyser: { id: string; version: number }
  hopSize?: number
  protected: boolean
}

/** Look up one entry. Wrong storage, missing key, or a different analyser generation → null (stale never masquerades as current). */
export function queryAnalysisEntry<T>(caches: AnalysisCacheMaps<T>, ref: AnalysisCacheRef): T | null {
  const bucket = contentAnalyserStorage(ref.protected)
  const key = contentAnalyserKey(ref.contentIdentity, ref.analyser, ref.hopSize ?? 1)
  const other = bucket === 'shared' ? 'private' : 'shared'
  if (caches[other].has(key)) return null
  return caches[bucket].get(key) ?? null
}

/** Store one entry under the correct bucket. Protected never lands in `shared`. */
export function putAnalysisEntry<T>(caches: AnalysisCacheMaps<T>, ref: AnalysisCacheRef, data: T): string {
  const bucket = contentAnalyserStorage(ref.protected)
  const key = contentAnalyserKey(ref.contentIdentity, ref.analyser, ref.hopSize ?? 1)
  const other = bucket === 'shared' ? 'private' : 'shared'
  caches[other].delete(key)
  caches[bucket].set(key, data)
  return key
}

/**
 * True when a stored generation does not match the registered (or requested) analyser version.
 * Used for fixtures: an older key under the same content identity must not be served as current.
 */
export function isStaleAnalyserGeneration(stored: { id: string; version: number }, current?: { id: string; version: number }): boolean {
  const want = current ?? (() => {
    const reg = getAnalyser(stored.id)
    return reg ? { id: reg.id, version: reg.version } : stored
  })()
  if (stored.id !== want.id) return true
  return stored.version !== want.version
}

/** Library FFmpeg pass covers these registered analysers (result still lives on the asset, not a second Map). */
export const LIBRARY_TIER1_ANALYSER = { id: 'library-tier1', version: ANALYSIS_VERSION } as const

/** Analyser ids the Library analyse/index pass is responsible for today (hooks for SF-4 honesty). */
export function libraryPassAnalyserIds(): readonly string[] {
  ensureBuiltinAnalysers()
  return listAnalysers()
    .filter((a) => a.sink === 'library-asset' && a.status === 'active')
    .map((a) => a.id)
}

/** Idempotent: registers built-in + reserved analyser keys (OCR/speech/… stay dark; NF-3 scene-detect is active). */
export function ensureBuiltinAnalysers(): void {
  if (builtinsReady && analyserRegistry.size > 0) return
  registerAnalyser({ id: LIBRARY_TIER1_ANALYSER.id, version: LIBRARY_TIER1_ANALYSER.version, sink: 'library-asset', status: 'active', label: 'Library FFmpeg scenes/loudness/quality' })
  registerAnalyser({ id: 'library-transcript', version: 1, sink: 'library-asset', status: 'hook', label: 'Speech transcript (registerTranscriber)' })
  registerAnalyser({ id: 'library-semantic', version: 1, sink: 'library-asset', status: 'active', label: 'CLIP zero-shot tags + vectors' })
  // SF-4 colour/motion: derived from Tier-1 brightness + pace/activity (no extra ONNX pack).
  registerAnalyser({ id: 'colour', version: 1, sink: 'library-asset', status: 'active', label: 'Colour / brightness (from library-tier1)' })
  registerAnalyser({ id: 'motion', version: 1, sink: 'library-asset', status: 'active', label: 'Motion / pace (from library-tier1)' })
  // NF-3: FFmpeg scene-score / histogram tiers (opt-in job in main/library/sceneDetect.ts). Same library-asset sink.
  registerAnalyser({
    id: SCENE_DETECT_ANALYSER.id,
    version: SCENE_DETECT_ANALYSER.version,
    sink: 'library-asset',
    status: 'active',
    label: 'Hard-cut / transition scenes (NF-3 FFmpeg)'
  })
  // Reserved ids for later jobs — schema only; never invent a second cache. No biometric identity models.
  for (const [id, label] of [
    ['ocr', 'Text in frame'],
    ['speech', 'Speech activity / diarisation'],
    ['objects', 'Object labels'],
    ['faces', 'User-named face groups only'],
    ['tracking', 'Motion / tracking']
  ] as const) {
    registerAnalyser({ id, version: 1, sink: 'library-asset', status: 'reserved', label })
  }
  builtinsReady = true
}

// ---- SF-4 index signal honesty (shared; builders in main/index/sf4Index.ts) ----------------------------------------

/** SF-4 search signals (acceptance: objects, scenes, OCR, speech, colour, motion, user-named face groups). */
export type Sf4Signal = 'objects' | 'scenes' | 'ocr' | 'speech' | 'colour' | 'motion' | 'faces' | 'semantic'

/** One analyser’s availability for SF-4 index / search explain (honest when reserved/hook/missing). */
export interface Sf4AnalyserReport {
  signal: Sf4Signal
  analyserId: string
  status: AnalyserStatus
  /** True when this signal can contribute index terms today (active, or hook with a registered engine / user labels). */
  available: boolean
  /** Human reason when not available, or a short note when available-but-partial. */
  reason: string
}

const SF4_SIGNAL_ANALYSERS: { signal: Sf4Signal; analyserId: string }[] = [
  { signal: 'semantic', analyserId: 'library-semantic' },
  { signal: 'scenes', analyserId: 'library-tier1' },
  { signal: 'colour', analyserId: 'colour' },
  { signal: 'motion', analyserId: 'motion' },
  { signal: 'objects', analyserId: 'objects' },
  { signal: 'ocr', analyserId: 'ocr' },
  { signal: 'speech', analyserId: 'library-transcript' },
  { signal: 'faces', analyserId: 'faces' }
]

/**
 * Honest status of every SF-4 signal against the shared analysis-cache registry.
 * Reserved packs stay unavailable (never pretend empty results mean “searched”); hooks need a registered engine;
 * faces never run identity inference — only user-named groups may be indexed.
 */
export function sf4AnalyserReports(): Sf4AnalyserReport[] {
  ensureBuiltinAnalysers()
  return SF4_SIGNAL_ANALYSERS.map(({ signal, analyserId }) => {
    const reg = getAnalyser(analyserId)
    if (!reg) {
      return { signal, analyserId, status: 'reserved', available: false, reason: 'analyser not registered on the shared cache' }
    }
    if (reg.status === 'reserved') {
      // Faces: never a biometric model; user-named groups are still indexable labels (labelled fixtures only).
      if (signal === 'faces') {
        return {
          signal,
          analyserId,
          status: 'reserved',
          available: true,
          reason: 'user-named face groups only; no biometric identity inference'
        }
      }
      return { signal, analyserId, status: 'reserved', available: false, reason: 'optional pack not installed' }
    }
    if (reg.status === 'hook') {
      if (analyserId === 'library-transcript') {
        const has = currentTranscriber() !== null
        return {
          signal,
          analyserId,
          status: 'hook',
          available: has,
          reason: has ? 'speech engine registered' : 'no speech engine registered (registerTranscriber)'
        }
      }
      return { signal, analyserId, status: 'hook', available: false, reason: 'hook with no engine registered' }
    }
    // active
    if (signal === 'scenes') {
      return {
        signal,
        analyserId,
        status: 'active',
        available: true,
        reason: 'FFmpeg shot boundaries (library-tier1); NF-3 scene-detect opt-in job also active on the same cache'
      }
    }
    if (signal === 'colour') {
      return { signal, analyserId, status: 'active', available: true, reason: 'brightness label from library-tier1 grey frames' }
    }
    if (signal === 'motion') {
      return { signal, analyserId, status: 'active', available: true, reason: 'pace / activity from library-tier1' }
    }
    if (signal === 'semantic') {
      return { signal, analyserId, status: 'active', available: true, reason: 'CLIP zero-shot tags + vectors when Smart indexing is on' }
    }
    return { signal, analyserId, status: 'active', available: true, reason: reg.label }
  })
}

ensureBuiltinAnalysers()
