/**
 * Local media analysis (no models): shot boundaries, brightness, loudness, silence and sound activity read from
 * FFmpeg's own output. Pure parsing and derivation here; `main/library/indexer.ts` runs FFmpeg. The result is kept
 * on the Library item inside its own (possibly encrypted) index, never in a file of its own.
 * Design: docs/spec/2026-11-02-operation-layer-design.md section 2.
 */
export const ANALYSIS_VERSION = 1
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
  keyframes?: number[]
  pace?: Pace
  brightness?: { mean: number; label: Brightness }
  loudness?: { lufs: number | null; peak: number | null }
  silences?: [number, number][]
  /** Spans with sound: a stand-in for speech activity (nothing here tells speech from music). */
  activity?: [number, number][]
  silent?: boolean
  transcript?: { lang: string; by: string; segments: TranscriptSegment[] }
}

const r1 = (n: number): number => Math.round(n * 10) / 10

/** Times of picture changes from `showinfo` lines (pts_time), merged when closer than `gap` seconds. */
export function parseSceneLog(log: string, gap = 0.5): number[] {
  const out: number[] = []
  for (const m of log.matchAll(/showinfo[^\n]*pts_time:\s*([0-9.]+)/g)) {
    const t = Number(m[1])
    if (Number.isFinite(t) && t > 0 && (!out.length || t - out[out.length - 1] >= gap)) out.push(r1(t))
  }
  return out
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
  partial: boolean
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
  if (a.transcript) t.push(a.transcript.segments.map((s) => s.text).join(' ').slice(0, 20_000))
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
