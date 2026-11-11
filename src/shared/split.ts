import { AUDIO_CODECS, audioBitrate, type AudioFileFormat, type AudioQuality } from './audioQuality'
import { EXPORT_FORMATS, exportFormat, resolveExportFormatId, type ExportFormatId } from './exportFormats'
import type { Range, SpaceStatus } from './estimate'
import { MAX_PARTS, partSpans, partSuffix, partTime } from './parts'
import { PROTECTED_NAME, isProtectedPath } from './library'
import type { ColorInfo } from './color'

/**
 * Split / Trim: cutting an existing video or sound file into pieces without a montage. The pieces
 * are worked out here (pure, shared by the view, the estimate and the job); FFmpeg runs in main.
 */

export type SplitMode = 'equal' | 'every' | 'markers' | 'ranges'
/** `fast`: streams copied as they are (cuts land on keyframes / packets); `precise`: re-encoded at the exact frame or sample. */
export type SplitMethod = 'fast' | 'precise'
/** `same`: the source's own container and codecs; an export format (video); or a sound-only file. */
export type SplitOutput = 'same' | ExportFormatId | AudioFileFormat

export const SPLIT_SHORTCUTS = [2, 3, 4, 10]
export const AUDIO_OUTPUTS: { id: AudioFileFormat; label: string; ext: string; codec: AudioQuality['codec'] }[] = [
  { id: 'm4a', label: 'M4A (AAC)', ext: '.m4a', codec: 'aac' },
  { id: 'mp3', label: 'MP3', ext: '.mp3', codec: 'mp3' },
  { id: 'wav', label: 'WAV (uncompressed)', ext: '.wav', codec: 'pcm' },
  { id: 'flac', label: 'FLAC (lossless)', ext: '.flac', codec: 'flac' }
]

export interface SplitStream {
  /** FFmpeg's stream index in the source. */
  index: number
  type: 'video' | 'audio' | 'subtitle' | 'data' | 'attachment'
  codec: string
  language?: string
  title?: string
  channels?: number
  sampleRate?: number
  /** Bits per sample of lossless sound (32 for float). */
  bits?: number | null
  /** Bits per second, when the file says. */
  bitrate?: number
  width?: number
  height?: number
  pixFmt?: string
  profile?: string
  /** A still picture stored as a video stream (album art). */
  cover?: boolean
}

export interface SplitSource {
  path: string
  size: number
  mtimeMs: number
  /** FFprobe's format name, e.g. "mov,mp4,m4a,3gp,3g2,mj2". */
  format: string
  duration: number
  /** Frame rate of the main video stream; null without one. */
  fps: number | null
  /** The frame rate varies (phone footage, screen recordings): boundaries are times rather than frame numbers. */
  vfr: boolean
  /** Frames of the main video stream, when the file records it. */
  frames: number | null
  /** Seconds the file's timestamps start at (often not 0 in .ts files). */
  start: number
  /** Seconds after `start` the main video's first frame is shown (B-frame delay, or sound that starts first). */
  videoStart?: number
  bitrate: number | null
  streams: SplitStream[]
  /** The picture is HDR (PQ or HLG): the player shows the SDR preview copy instead of the original. */
  hdr?: 'pq' | 'hlg'
  /** Colour description of an HDR picture (set with `hdr`): a precise cut keeps it or tone-maps it (plan §2.1). */
  color?: ColorInfo
}

/** A language tag that is only a code ("eng", "de", "pt-BR"), not free text. */
const LANGUAGE_CODE = /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/i

/**
 * What a job record keeps of a source. For a protected item (`mmlib:`), whose job record may be saved
 * unencrypted, stream titles (free text written by whoever made the file) are dropped and a language
 * tag stays only as a short code. The job reads them from the file again when it runs (`withStreamTags`).
 */
export function recordedSource(src: SplitSource): SplitSource {
  if (!isProtectedPath(src.path)) return src
  return {
    ...src,
    streams: src.streams.map((s) => {
      const out: SplitStream = { ...s }
      delete out.title
      if (!out.language || !LANGUAGE_CODE.test(out.language)) delete out.language
      return out
    })
  }
}

/** The recorded source with each stream's title and language as the file has them now (same index, type and codec). */
export function withStreamTags(recorded: SplitSource, probed: SplitSource): SplitSource {
  const now = new Map(probed.streams.map((s) => [s.index, s]))
  return {
    ...recorded,
    streams: recorded.streams.map((s) => {
      const p = now.get(s.index)
      if (!p || p.type !== s.type || p.codec !== s.codec) return s
      const out: SplitStream = { ...s }
      delete out.title
      delete out.language
      return { ...out, ...(p.language ? { language: p.language } : {}), ...(p.title ? { title: p.title } : {}) }
    })
  }
}

export interface SplitSettings {
  mode: SplitMode
  count: number
  /** Seconds, for `every`. */
  every: number
  /** `every`: a shorter last piece is its own file (default) or is joined to the one before. */
  keepShortLast: boolean
  /** Seconds of the source. */
  markers: number[]
  ranges: { start: number; end: number }[]
  /** Equal parts, every N and markers work on the whole file or this range of it. */
  within: { start: number; end: number } | null
  method: SplitMethod
  output: SplitOutput
  /** Sound-only outputs. */
  audio: AudioQuality
  /** Source stream indexes to keep. */
  keep: number[]
  /** Seconds; 0 for none. Fades need re-encoding. */
  fadeIn: number
  fadeOut: number
  name: string
  /** null: the app's output folder, in "Split". */
  dir: string | null
  collision: 'number' | 'replace'
}

export const DEFAULT_SPLIT: SplitSettings = {
  mode: 'equal',
  count: 2,
  every: 60,
  keepShortLast: true,
  markers: [],
  ranges: [],
  within: null,
  method: 'fast',
  output: 'same',
  audio: { codec: 'aac', bitrate: 192 },
  keep: [],
  fadeIn: 0,
  fadeOut: 0,
  name: '',
  dir: null,
  collision: 'number'
}

const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const rangeOf = (v: unknown): { start: number; end: number } | null => {
  const r = v as { start?: unknown; end?: unknown } | null
  return r && typeof r === 'object' ? { start: num(r.start, 0), end: num(r.end, 0) } : null
}

/** Settings as received over IPC: every field checked, unknown values replaced by the defaults. */
export function cleanSplitSettings(raw: unknown): SplitSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof SplitSettings, unknown>>
  const d = DEFAULT_SPLIT
  let output =
    typeof r.output === 'string' && (r.output === 'same' || isAudioOutput(r.output as SplitOutput) || isFormatOutput(r.output as SplitOutput))
      ? (r.output as SplitOutput)
      : d.output
  if (isFormatOutput(output)) output = resolveExportFormatId(output).id
  const given = (r.audio ?? {}) as Partial<AudioQuality>
  const a = ['aac', 'opus', 'mp3', 'pcm', 'flac'].includes(given.codec as string) ? given : d.audio
  return {
    mode: (['equal', 'every', 'markers', 'ranges'] as const).find((m) => m === r.mode) ?? d.mode,
    count: num(r.count, d.count),
    every: num(r.every, d.every),
    keepShortLast: typeof r.keepShortLast === 'boolean' ? r.keepShortLast : d.keepShortLast,
    markers: Array.isArray(r.markers) ? r.markers.map((m) => num(m, NaN)).filter(Number.isFinite).slice(0, MAX_PARTS) : [],
    ranges: Array.isArray(r.ranges) ? r.ranges.map(rangeOf).filter((x): x is { start: number; end: number } => !!x).slice(0, MAX_PARTS) : [],
    within: rangeOf(r.within),
    method: r.method === 'precise' ? 'precise' : 'fast',
    output,
    audio: {
      codec: (['aac', 'opus', 'mp3', 'pcm', 'flac'] as const).find((c) => c === a.codec) ?? d.audio.codec,
      ...(typeof a.bitrate === 'number' ? { bitrate: a.bitrate } : {}),
      ...(typeof a.rate === 'number' ? { rate: a.rate } : {}),
      ...(a.channels === 1 || a.channels === 2 ? { channels: a.channels } : {}),
      ...(a.depth === 16 || a.depth === 24 || a.depth === 32 ? { depth: a.depth } : {})
    },
    keep: Array.isArray(r.keep) ? r.keep.filter((k): k is number => Number.isInteger(k)) : [],
    fadeIn: Math.max(0, Math.min(60, num(r.fadeIn, 0))),
    fadeOut: Math.max(0, Math.min(60, num(r.fadeOut, 0))),
    name: typeof r.name === 'string' ? r.name.slice(0, 200) : '',
    dir: typeof r.dir === 'string' && r.dir ? r.dir : null,
    collision: r.collision === 'replace' ? 'replace' : 'number'
  }
}

/** One output: seconds of the source as asked for. */
export interface SplitPiece {
  index: number
  start: number
  end: number
}

/** A piece with where it will really start and end (fast cuts move to keyframes or packet edges). */
export interface PlannedPiece extends SplitPiece {
  at: number
  to: number
}

export interface SplitPlan {
  pieces: SplitPiece[]
  planned: PlannedPiece[]
  /** Pieces joined because two cuts landed on the same keyframe. */
  joined: number
  method: MethodInfo
  /** Fast sound-only copies: the packet length cuts move to. */
  packet?: number
  problem: string | null
}

export interface SplitTargets {
  files: string[]
  existing: string[]
  error?: string
}

export interface SplitEstimateResult {
  plan: SplitPlan
  targets: SplitTargets
  estimate: SplitEstimate | null
  /** Re-encoding: the encoder that would be used. */
  encoder: string | null
  /** The built-in time (without measurements), kept with the job to learn from. */
  builtIn: number | null
}

export type SplitEstimateReply = { token: number } & ({ stale: true } | { error: string } | SplitEstimateResult)

// ---------- time ----------

/** "1:02:03.5", "2:03.25", "75.5" or "75" → seconds; null when it isn't a time. */
export function parseTime(text: string): number | null {
  const t = text.trim()
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(t)) return null
  const parts = t.split(':').map(Number)
  if (parts.slice(1).some((p) => p >= 60)) return null
  return parts.reduce((total, p) => total * 60 + p, 0)
}

/** h:mm:ss.fff, or m:ss.fff under an hour. */
export const splitTime = partTime

// ---------- source and streams ----------

const CONTAINERS: Record<string, string> = {
  '.mp4': 'mp4', '.m4v': 'mp4', '.3gp': 'mp4', '.m4a': 'mp4', '.mov': 'mov', '.mkv': 'mkv', '.mka': 'mkv', '.webm': 'webm',
  '.avi': 'avi', '.ts': 'ts', '.mts': 'ts', '.m2ts': 'ts', '.mpg': 'mpeg', '.mpeg': 'mpeg', '.flv': 'flv', '.wmv': 'asf',
  '.asf': 'asf', '.wma': 'asf', '.ogg': 'ogg', '.ogv': 'ogg', '.opus': 'ogg', '.mp3': 'mp3', '.aac': 'adts', '.wav': 'wav', '.flac': 'flac'
}

export const extOf = (file: string): string => /\.[^.\\/]+$/.exec(file)?.[0].toLowerCase() ?? ''
export const containerOf = (file: string): string | null => CONTAINERS[extOf(file)] ?? null

export const mainVideo = (src: SplitSource): SplitStream | undefined => src.streams.find((s) => s.type === 'video' && !s.cover)
export const audioStreams = (src: SplitSource): SplitStream[] => src.streams.filter((s) => s.type === 'audio')

/** Codecs Precise can write in their own format (the bundled FFmpeg has an encoder for each). */
const PRECISE_VIDEO = new Set(['h264', 'hevc', 'vp8', 'vp9', 'av1', 'prores', 'mpeg4', 'mjpeg'])
const PRECISE_AUDIO = /^(aac|mp3|opus|vorbis|flac|alac|ac3|eac3|pcm_(s16le|s16be|s24le|s24be|s32le|f32le|u8))$/
export const canReencode = (s: SplitStream): boolean =>
  s.type === 'video' ? PRECISE_VIDEO.has(s.codec) : s.type === 'audio' ? PRECISE_AUDIO.test(s.codec) : true

const TEXT_SUBS = /^(subrip|srt|ass|ssa|webvtt|text)$/

/** What the output file can't hold, or null. Cover pictures and data tracks (timecode, GPS) are never kept. */
export function streamProblem(s: SplitStream, container: string): string | null {
  if (s.cover) return 'cover picture (not copied into the pieces)'
  if (s.type === 'data') return `data track${s.codec && s.codec !== 'none' ? ` (${s.codec})` : ''}, e.g. timecode or GPS`
  if (s.type === 'attachment') return container === 'mkv' ? null : 'attachment (MKV only)'
  if (s.type === 'subtitle') {
    if (container === 'mp4' || container === 'mov') return s.codec === 'mov_text' ? null : `${s.codec} subtitles (MP4/MOV hold only timed-text subtitles)`
    if (container === 'mkv') return TEXT_SUBS.test(s.codec) || /^(hdmv_pgs_subtitle|dvd_subtitle|dvb_subtitle)$/.test(s.codec) ? null : `${s.codec} subtitles`
    if (container === 'webm') return s.codec === 'webvtt' ? null : `${s.codec} subtitles (WebM holds only WebVTT)`
    if (container === 'ts') return s.codec === 'dvb_subtitle' ? null : `${s.codec} subtitles`
    return `${s.codec} subtitles (${container.toUpperCase()} can't hold subtitles)`
  }
  return null
}

/** Text subtitles are cut by their cue times; copied packets would keep cues that began before the cut. */
export const isTextSubtitle = (s: SplitStream): boolean => s.type === 'subtitle' && (TEXT_SUBS.test(s.codec) || s.codec === 'mov_text')

/** The encoder that writes a text subtitle stream back in its own format. */
export const textSubtitleEncoder = (codec: string, container: string): string =>
  container === 'mp4' || container === 'mov' ? 'mov_text' : container === 'webm' || codec === 'webvtt' ? 'webvtt' : codec === 'ass' || codec === 'ssa' ? 'ass' : 'srt'

const ASS_TIME = /^(\d+):(\d{1,2}):(\d{1,2})\.(\d{1,3})$/
const parseAssTime = (t: string): number | null => {
  const m = ASS_TIME.exec(t.trim())
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 10 ** m[4].length : null
}
const assTime = (t: number): string => {
  const cs = Math.max(0, Math.round(t * 100))
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${Math.floor(cs / 360000)}:${p(Math.floor(cs / 6000) % 60)}:${p(Math.floor(cs / 100) % 60)}.${p(cs % 100)}`
}

/** ASS subtitles holding only the cues shown between `at` and `to`, clipped to that stretch and moved to start at 0. */
export function clipAss(ass: string, at: number, to: number): string {
  return ass
    .split(/(?<=\n)/)
    .flatMap((line) => {
      const m = /^Dialogue:\s*([^,]*),([^,]*),([^,]*),(.*)$/s.exec(line)
      if (!m) return [line]
      const start = parseAssTime(m[2])
      const end = parseAssTime(m[3])
      if (start === null || end === null) return [line]
      if (end <= at + 0.005 || start >= to - 0.005) return []
      return [`Dialogue: ${m[1]},${assTime(Math.max(start, at) - at)},${assTime(Math.min(end, to) - at)},${m[4]}`]
    })
    .join('')
}

export const isAudioOutput = (o: SplitOutput): o is AudioFileFormat => AUDIO_OUTPUTS.some((a) => a.id === o)
export const isFormatOutput = (o: SplitOutput): o is ExportFormatId => EXPORT_FORMATS.some((f) => f.id === o)

/** The container, extension and whether every piece is re-encoded whatever the method. */
export interface OutputInfo {
  container: string
  ext: string
  kind: 'same' | 'video' | 'audio'
  label: string
}

export function outputInfo(src: Pick<SplitSource, 'path'>, o: SplitOutput): OutputInfo | null {
  if (isAudioOutput(o)) {
    const a = AUDIO_OUTPUTS.find((x) => x.id === o)!
    return { container: o === 'm4a' ? 'mp4' : o, ext: a.ext, kind: 'audio', label: a.label }
  }
  if (isFormatOutput(o)) {
    const f = exportFormat(o)
    return { container: f.container, ext: f.ext, kind: 'video', label: f.label }
  }
  const container = containerOf(src.path)
  return container ? { container, ext: extOf(src.path), kind: 'same', label: `Same as the source (${extOf(src.path).slice(1).toUpperCase()})` } : null
}

/** Streams an output keeps by default: everything it can hold, except that sound-only files keep the first sound stream. */
export function defaultKeep(src: SplitSource, o: SplitOutput): number[] {
  const info = outputInfo(src, o)
  if (!info) return []
  if (info.kind === 'audio') return audioStreams(src).slice(0, 1).map((s) => s.index)
  const video = mainVideo(src)
  return src.streams
    .filter((s) => (s.type === 'video' ? s === video : !streamProblem(s, info.container)))
    .filter((s) => info.kind === 'same' || s.type !== 'attachment')
    .map((s) => s.index)
}

/** The source streams a piece is written with: those chosen, less any the output can't hold. */
export function keptStreams(src: SplitSource, s: Pick<SplitSettings, 'output' | 'keep'>): SplitStream[] {
  const info = outputInfo(src, s.output)
  if (!info) return []
  const video = mainVideo(src)
  return src.streams.filter(
    (x) => s.keep.includes(x.index) && !streamProblem(x, info.container) && (info.kind === 'audio' ? x.type === 'audio' : x.type !== 'video' || x === video)
  )
}

/** Streams the output can't hold or that were left out on purpose, for the warning shown before queueing. */
export function droppedStreams(src: SplitSource, s: Pick<SplitSettings, 'output' | 'keep'>): { stream: SplitStream; why: string }[] {
  const info = outputInfo(src, s.output)
  if (!info) return []
  const video = mainVideo(src)
  const out: { stream: SplitStream; why: string }[] = []
  for (const st of src.streams) {
    if (s.keep.includes(st.index)) continue
    const problem = streamProblem(st, info.container)
    if (problem) out.push({ stream: st, why: problem })
    else if (info.kind === 'audio' && st.type !== 'audio') out.push({ stream: st, why: 'sound-only output' })
    else if (st.type === 'video' && st !== video) out.push({ stream: st, why: 'extra video stream (only the main one is kept)' })
    else out.push({ stream: st, why: 'left out' })
  }
  return out
}

/** One line per stream, e.g. "Audio 2 · AAC · 2 ch · 48 kHz · English". */
export function streamLabel(s: SplitStream, src: SplitSource): string {
  const same = src.streams.filter((x) => x.type === s.type)
  const n = same.length > 1 ? ` ${same.indexOf(s) + 1}` : ''
  const kind = { video: 'Video', audio: 'Audio', subtitle: 'Subtitles', data: 'Data', attachment: 'Attachment' }[s.type]
  const bits = [`${kind}${n}`, s.codec.toUpperCase()]
  if (s.type === 'video' && s.width) bits.push(`${s.width}×${s.height}`)
  if (s.type === 'audio') {
    if (s.channels) bits.push(`${s.channels} ch`)
    if (s.sampleRate) bits.push(`${s.sampleRate % 1000 ? (s.sampleRate / 1000).toFixed(1) : s.sampleRate / 1000} kHz`)
  }
  if (s.language && s.language !== 'und') bits.push(s.language)
  if (s.title) bits.push(`“${s.title}”`)
  return bits.join(' · ')
}

// ---------- method ----------

/** What the job will actually do, and why when it isn't what was picked. */
export interface MethodInfo {
  method: SplitMethod
  /** Pieces cut by copying (nothing re-encoded). */
  copy: boolean
  reason?: string
  problem?: string
}

export function effectiveMethod(src: SplitSource, s: SplitSettings): MethodInfo {
  const info = outputInfo(src, s.output)
  if (!info) return { method: s.method, copy: false, problem: `Files ending in ${extOf(src.path) || '(no extension)'} can't be written; choose an output format.` }
  const kept = src.streams.filter((x) => s.keep.includes(x.index))
  if (!kept.length) return { method: s.method, copy: false, problem: 'Choose at least one stream to keep.' }
  if (info.kind === 'audio') {
    const a = kept.find((x) => x.type === 'audio')
    if (!a) return { method: s.method, copy: false, problem: 'This file has no sound to save.' }
    const codec = AUDIO_OUTPUTS.find((x) => x.id === s.output)!.codec
    const matches = codec === 'pcm' ? /^pcm_(s16le|s24le|f32le)$/.test(a.codec) : a.codec === codec
    if (s.method === 'fast' && matches && !s.fadeIn && !s.fadeOut) return { method: 'fast', copy: true }
    if (s.method === 'fast') {
      return { method: 'precise', copy: false, reason: s.fadeIn || s.fadeOut ? 'Fades need the sound re-encoded.' : `The sound is ${a.codec.toUpperCase()}, so saving it as ${info.label} re-encodes it.` }
    }
    return { method: 'precise', copy: false }
  }
  if (info.kind === 'video') return { method: 'precise', copy: false, reason: s.method === 'fast' ? `Changing the format to ${info.label} re-encodes every piece.` : undefined }
  if (s.method === 'fast' && (s.fadeIn || s.fadeOut)) {
    const bad = kept.find((x) => !canReencode(x) && x.type !== 'subtitle' && x.type !== 'attachment')
    if (bad) return { method: 'fast', copy: true, problem: `Fades need re-encoding, and ${bad.codec.toUpperCase()} can't be re-encoded in its own format here. Choose an output format, or remove the fades.` }
    return { method: 'precise', copy: false, reason: 'Fades need the picture and sound re-encoded.' }
  }
  if (s.method === 'precise') {
    const bad = kept.find((x) => (x.type === 'video' || x.type === 'audio') && !canReencode(x))
    if (bad) return { method: 'precise', copy: false, problem: `Precise cuts re-encode, and ${bad.codec.toUpperCase()} ${bad.type} can't be written in its own format here. Use Fast, or choose an output format.` }
    return { method: 'precise', copy: false }
  }
  return { method: 'fast', copy: true }
}

/** Plain-language quality and speed implications of the method, shown beside the choice. */
export function methodNote(src: SplitSource, s: SplitSettings, m: MethodInfo): string {
  const video = mainVideo(src) && s.keep.includes(mainVideo(src)!.index)
  if (m.copy) {
    return video
      ? 'Fast: the picture and sound are copied exactly as they are, so quality is unchanged and it takes about as long as copying the file. Video can only be cut on a keyframe, so each cut moves to the nearest one; the planned times are listed below. Sound is cut on its packets (a few hundredths of a second).'
      : 'Fast: the sound is copied exactly as it is, so quality is unchanged. Cuts land on the nearest sound packet (a few hundredths of a second at most); the planned times are listed below.'
  }
  const info = outputInfo(src, s.output)
  if (info?.kind === 'audio') {
    const q = s.audio
    return `The sound is re-encoded as ${info.label}${AUDIO_CODECS[q.codec].lossy ? ` at ${q.bitrate ?? AUDIO_CODECS[q.codec].defaultBitrate} kbps (lossy: a little quality is lost)` : ' (lossless)'}, cut at the exact sample.`
  }
  return `Precise: each piece is re-encoded so it starts and ends on the exact ${video && src.fps && !src.vfr ? 'frame' : 'time'} asked for. The picture is encoded at very high quality — close to the original but not identical — and takes much longer than Fast; file sizes can differ from the source. Sound is re-encoded in its own format (lossless sound stays lossless).`
}

// ---------- pieces ----------

/** Boundaries sit on frames of the video, on samples of sound-only output, or on milliseconds (variable frame rate). */
export function gridRate(src: SplitSource, s: Pick<SplitSettings, 'keep' | 'output'>): number {
  const v = mainVideo(src)
  const info = outputInfo(src, s.output)
  if (v && info?.kind !== 'audio' && s.keep.includes(v.index)) return src.fps && !src.vfr ? src.fps : 1000
  const a = src.streams.find((x) => x.type === 'audio' && s.keep.includes(x.index)) ?? audioStreams(src)[0]
  return a?.sampleRate ?? 1000
}

const units = (seconds: number, g: number): number => Math.round(seconds * g + 1e-9)
const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

export interface PieceResult {
  pieces: SplitPiece[]
  problem: string | null
  /** Pieces cut back-to-back (equal, every, markers), as opposed to separate extracts. */
  contiguous: boolean
}

/** The pieces asked for, each boundary on the grid, or the reason there are none. */
export function requestedPieces(src: SplitSource, s: SplitSettings): PieceResult {
  const g = gridRate(src, s)
  const unitName = src.fps && !src.vfr && g === src.fps ? 'frame' : g === 1000 ? 'millisecond' : 'sample'
  const total = units(src.duration, g)
  const contiguous = s.mode !== 'ranges'
  const fail = (problem: string): PieceResult => ({ pieces: [], problem, contiguous })
  if (total < 1) return fail('The file has no length.')
  let a = 0
  let b = total
  if (contiguous && s.within) {
    a = units(s.within.start, g)
    b = units(s.within.end, g)
    if (a < 0 || b > total + 1) return fail(`The range must be inside the file (0 to ${splitTime(src.duration)}).`)
    b = Math.min(b, total)
    if (b <= a) return fail('The range is empty: To must be after From.')
  }
  const span = (u0: number, u1: number, index: number): SplitPiece => ({ index, start: u0 / g, end: u1 / g })
  switch (s.mode) {
    case 'equal': {
      const n = s.count
      if (!Number.isInteger(n) || n < 1) return fail('Enter a whole number of parts (1 or more).')
      if (n > MAX_PARTS) return fail(`At most ${MAX_PARTS.toLocaleString()} parts at once.`)
      if (n > b - a) return fail(`That would leave parts with nothing in them: this ${s.within ? 'range' : 'file'} has ${plural(b - a, unitName)}.`)
      return { pieces: partSpans(a, b, n).map((p) => span(p.f0, p.f1, p.index)), problem: null, contiguous }
    }
    case 'every': {
      if (!(s.every > 0)) return fail('Enter a length above zero.')
      const step = units(s.every, g)
      if (step < 1) return fail(`Each piece must be at least one ${unitName} long.`)
      const n = Math.ceil((b - a) / step)
      if (n > MAX_PARTS) return fail(`That makes ${n.toLocaleString()} pieces; at most ${MAX_PARTS.toLocaleString()} at once. Choose a longer length.`)
      const pieces: SplitPiece[] = []
      for (let u = a, i = 0; u < b; u += step, i++) pieces.push(span(u, Math.min(b, u + step), i))
      const last = pieces[pieces.length - 1]
      if (!s.keepShortLast && pieces.length > 1 && units(last.end - last.start, g) < step) {
        pieces.pop()
        pieces[pieces.length - 1].end = last.end
      }
      return { pieces, problem: null, contiguous }
    }
    case 'markers': {
      if (!s.markers.length) return fail('Add at least one split marker.')
      const marks = s.markers.map((m) => units(m, g)).sort((x, y) => x - y)
      for (const m of marks) {
        if (m <= a || m >= b) return fail(`The marker at ${splitTime(m / g)} is ${m === a || m === b ? 'at the very start or end, so it would make an empty piece' : `outside the ${s.within ? 'range' : 'file'}`}.`)
      }
      for (let i = 1; i < marks.length; i++) {
        if (marks[i] === marks[i - 1]) return fail(`Two markers are on the same ${unitName} (${splitTime(marks[i] / g)}). Remove one.`)
      }
      if (marks.length + 1 > MAX_PARTS) return fail(`At most ${MAX_PARTS.toLocaleString()} pieces at once.`)
      const edges = [a, ...marks, b]
      return { pieces: edges.slice(1).map((u, i) => span(edges[i], u, i)), problem: null, contiguous }
    }
    case 'ranges': {
      if (!s.ranges.length) return fail('Add a From/To range to extract.')
      if (s.ranges.length > MAX_PARTS) return fail(`At most ${MAX_PARTS.toLocaleString()} extracts at once.`)
      const pieces: SplitPiece[] = []
      for (const [i, r] of s.ranges.entries()) {
        const u0 = units(r.start, g)
        let u1 = units(r.end, g)
        if (u0 < 0 || u0 >= total || u1 > total + 1) return fail(`Extract ${i + 1} must be inside the file (0 to ${splitTime(src.duration)}).`)
        u1 = Math.min(u1, total)
        if (u1 <= u0) return fail(`Extract ${i + 1} is empty: To must be after From.`)
        pieces.push(span(u0, u1, i))
      }
      return { pieces, problem: null, contiguous }
    }
  }
}

/** `_part_001_of_010` for splits, `_extract_001_of_003` for From/To extracts. */
export function pieceSuffix(mode: SplitMode, i: number, count: number): string {
  if (mode !== 'ranges') return partSuffix(i, count)
  const w = Math.max(3, String(count).length)
  return `_extract_${String(i + 1).padStart(w, '0')}_of_${String(count).padStart(w, '0')}`
}

/** File name without folder and extension, cleaned of characters Windows refuses. */
export function baseName(file: string): string {
  // Outputs from encrypted Library items get a neutral name, never the item's id or real name.
  if (isProtectedPath(file)) return PROTECTED_NAME
  return (file.split(/[\\/]/).pop() ?? file).replace(/\.[^.]+$/, '')
}

// ---------- planned (fast) boundaries ----------

const atOrBefore = (keys: number[], t: number): number => {
  // Before the first keyframe, a copy starts at the beginning of the file.
  let best = 0
  for (const k of keys) {
    if (k <= t + 1e-6) best = k
    else break
  }
  return best
}

const nearest = (keys: number[], t: number): number => keys.reduce((best, k) => (Math.abs(k - t) < Math.abs(best - t) - 1e-9 ? k : best), keys[0] ?? t)

/**
 * Where copied pieces really start and end. Back-to-back pieces: the first starts on the keyframe at or
 * before its start (nothing asked for is lost), every later cut moves to the nearest keyframe, and the
 * last ends where asked. Extracts start on the keyframe at or before their start. Cuts that land on the
 * same keyframe would leave an empty piece, so those pieces are joined (and counted).
 */
export function snapToKeyframes(pieces: SplitPiece[], keyframes: number[], contiguous: boolean): { planned: PlannedPiece[]; joined: number } {
  const keys = [...keyframes].sort((x, y) => x - y)
  if (!contiguous) return { planned: pieces.map((p) => ({ ...p, at: atOrBefore(keys, p.start), to: p.end })), joined: 0 }
  const planned: PlannedPiece[] = []
  let joined = 0
  for (const [i, p] of pieces.entries()) {
    const at = i === 0 ? atOrBefore(keys, p.start) : nearest(keys, p.start)
    const prev = planned[planned.length - 1]
    if (prev && at <= prev.at + 1e-6) {
      prev.end = p.end
      prev.to = p.end
      joined++
      continue
    }
    if (prev) prev.to = at
    planned.push({ ...p, index: planned.length, at, to: p.end })
  }
  return { planned, joined }
}

/** Sound-only copies cut on packet edges (`offset` + a multiple of the packet length): each boundary moves to the nearest. */
export function snapToPackets(pieces: SplitPiece[], packet: number, duration: number, offset = 0): PlannedPiece[] {
  const snap = (t: number): number => (packet > 0 && t > 0 ? Math.min(duration, Math.max(0, offset + Math.round((t - offset) / packet) * packet)) : t)
  return pieces.map((p) => ({ ...p, at: snap(p.start), to: p.end >= duration - 1e-6 ? p.end : snap(p.end) }))
}

/** Pieces whose planned times differ from the requested ones by more than half a millisecond. */
export const movedPieces = (planned: PlannedPiece[]): PlannedPiece[] => planned.filter((p) => Math.abs(p.at - p.start) > 5e-4 || Math.abs(p.to - p.end) > 5e-4)

// ---------- estimate ----------

/** Built-in rates; replaced by what this computer measured once split jobs have run. */
export const SPLIT_RATES = {
  /** Bytes per second read plus written when copying (disk-bound). */
  copyBps: 300e6,
  /** Seconds per FFmpeg process (start-up, opening the file, writing the header, checking the piece). */
  perPiece: 0.35,
  /** Video encode, core-seconds per megapixel-frame on the CPU (or seconds on a hardware encoder). */
  encode: { h264: 0.03, hevc: 0.12, vp8: 0.04, vp9: 0.1, av1: 0.5, prores: 0.008, mpeg4: 0.004, mjpeg: 0.004 } as Record<string, number>,
  hwEncode: 0.0012,
  /** Decoding, core-seconds per megapixel-frame. */
  decode: 0.004,
  /** Sound encode, seconds per second of sound. */
  audio: 0.004
}

export interface SplitWork {
  files: number
  /** Seconds of the source written. */
  seconds: number
  copy: boolean
  /** Megapixel-frames re-encoded (0 when copying or sound-only). */
  mpf: number
  videoCodec: string | null
  hardware: boolean
  /** Bytes the pieces hold when copied (their share of the kept streams). */
  copyBytes: number
  /** Re-encoded sound-only output: bits per second and spread. */
  audioBps: number | null
  audioSpread: number
  /** Bits per second of the re-encoded picture, guessed from the source. */
  videoBps: number
}

export interface SplitEstimate {
  time: Range
  size: Range
  files: number
  seconds: number
  copy: boolean
  /** `built-in` until this computer has measured a split of this kind. */
  basis: 'built-in' | 'measured'
  free: number | null
  space: SpaceStatus
  /** Plain-language lines: what the time is made of. */
  detail: string[]
}

/** Seconds of every planned piece, the bytes copying them writes and the work re-encoding them takes. */
export function splitWork(src: SplitSource, s: SplitSettings, planned: PlannedPiece[], m: MethodInfo, hardware: boolean): SplitWork {
  const seconds = planned.reduce((n, p) => n + Math.max(0, p.to - p.at), 0)
  const kept = src.streams.filter((x) => s.keep.includes(x.index))
  const known = src.streams.reduce((n, x) => n + (x.bitrate ?? 0), 0)
  const keptKnown = kept.reduce((n, x) => n + (x.bitrate ?? 0), 0)
  // Without per-stream bitrates, the kept share is the whole file.
  const share = known > 0 && keptKnown > 0 ? Math.min(1, keptKnown / known) : 1
  const copyBytes = src.duration > 0 ? (src.size * share * seconds) / src.duration : 0
  const info = outputInfo(src, s.output)
  const v = mainVideo(src)
  const keepsVideo = !!v && s.keep.includes(v.index) && info?.kind !== 'audio'
  const a = kept.find((x) => x.type === 'audio')
  let audioBps: number | null = null
  let audioSpread = 0
  if (info?.kind === 'audio' && !m.copy) {
    const r = audioBitrate(s.audio, { rate: a?.sampleRate, channels: a?.channels, bits: a?.bits })
    audioBps = r.bps
    audioSpread = r.spread
  }
  const pixels = v?.width && v?.height ? v.width * v.height : 0
  const fps = src.fps ?? 30
  const videoBps = v?.bitrate ?? (src.bitrate ? src.bitrate * 0.9 : pixels * fps * 0.1)
  return {
    files: planned.length,
    seconds,
    copy: m.copy,
    mpf: !m.copy && keepsVideo ? (seconds * fps * pixels) / 1e6 : 0,
    videoCodec: info?.kind === 'video' && isFormatOutput(s.output) ? exportFormat(s.output).video : (v?.codec ?? null),
    hardware,
    copyBytes,
    audioBps,
    audioSpread,
    videoBps
  }
}

/**
 * Time and size of a split. Copies are limited by the disk (bytes read and written); re-encodes by the
 * encoder. `copyBps` and `encodeScale` come from measured jobs when there are any.
 */
export function estimateSplit(
  w: SplitWork,
  machine: { cores: number; workers: number },
  learned: { copyBps?: number; encodeScale?: number },
  free: number | null
): SplitEstimate {
  const copyBps = learned.copyBps ?? SPLIT_RATES.copyBps
  const workers = Math.max(1, Math.min(w.files, machine.workers))
  const overhead = (w.files * SPLIT_RATES.perPiece) / Math.min(workers, 2)
  const detail: string[] = []
  let mid: number
  let size: Range
  if (w.copy) {
    const io = (w.copyBytes * 2) / copyBps
    mid = overhead + io
    size = { low: w.copyBytes * 0.97, mid: w.copyBytes, high: w.copyBytes * 1.05 }
    detail.push(`Copying ${formatBytes(w.copyBytes)} (read and written at about ${formatBytes(copyBps)}/s${learned.copyBps ? ', as measured on this computer' : ''})`)
  } else {
    const cores = Math.max(1, machine.cores * 0.7)
    const rate = SPLIT_RATES.encode[w.videoCodec ?? ''] ?? 0.05
    const encode = w.mpf ? (w.hardware && /^(h264|hevc|av1)$/.test(w.videoCodec ?? '') ? w.mpf * SPLIT_RATES.hwEncode : (w.mpf * rate) / cores) : 0
    const decode = (w.mpf * SPLIT_RATES.decode) / cores
    const audio = (w.seconds * SPLIT_RATES.audio) / Math.min(workers, cores)
    mid = overhead + (encode + decode) * (learned.encodeScale ?? 1) + audio
    if (w.mpf) detail.push(`Re-encoding ${Math.round(w.seconds).toLocaleString('en-US')} s of picture (${Math.round(w.mpf).toLocaleString('en-US')} megapixel-frames)${w.hardware ? ' on the graphics card' : ' on the CPU'}`)
    else detail.push(`Re-encoding ${Math.round(w.seconds).toLocaleString('en-US')} s of sound`)
    const bytes = w.audioBps != null ? (w.audioBps * w.seconds) / 8 : w.mpf ? (w.videoBps * w.seconds) / 8 + w.copyBytes * 0.05 : w.copyBytes
    const spread = w.audioBps != null ? Math.max(0.03, w.audioSpread) : 0.5
    size = { low: bytes * (1 - Math.min(0.5, spread)), mid: bytes, high: bytes * (1 + spread) }
  }
  detail.push(`${plural(w.files, 'file')}, about ${formatBytes(size.mid)} in all`)
  const measured = w.copy ? !!learned.copyBps : !!learned.encodeScale
  const spread = measured ? [0.75, 1.4] : [0.6, 2]
  const need = size.high + 50e6
  const space: SpaceStatus = free === null ? 'unknown' : free < need ? 'insufficient' : free < need + Math.max(1e9, size.high * 0.1) ? 'low' : 'ready'
  return {
    time: { low: mid * spread[0], mid, high: mid * spread[1] },
    size,
    files: w.files,
    seconds: w.seconds,
    copy: w.copy,
    basis: measured ? 'measured' : 'built-in',
    free,
    space,
    detail
  }
}

export function formatBytes(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)} GB`
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)} MB`
  return `${Math.max(0, Math.round(n / 1e3))} KB`
}
