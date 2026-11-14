import { existsSync } from 'node:fs'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { StrictModeError, UnavailableError, mediaStat } from './protectedPaths'
import path from 'node:path'
import { partPath } from './convert'
import { canSeal, runSealedTo, type SealedTarget } from './sealedOutput'
import { formatEncodeArgs, publicSafeKeepAudio, publicSafeKeepVideo, videoEncodeArgs, type EncodeArgs } from './encoders'
import { FFPROBE, probeMedia, runCapture, runFfmpeg } from './ffmpeg'
import { hdrField, isHdr, toSdr, type ColorInfo } from './hdr'
import { matchHdr, type VideoEncode } from './splitVideo'
import { CPU_COUNT } from './limits'
import { budgetFor } from './performance'
import { formatEncoderNow, videoFrames } from './render'
import { readAppJson, writeAppJson } from './storage'
import { freeBytes, makeWorkDir } from './work'
import { audioEncodeArgs, defaultAudio } from '../shared/audioQuality'
import { cleanFileName, exportFormat } from '../shared/exportFormats'
import { encoderLabel, type EncoderRef } from '../shared/perf'
import { resolveBuildProfile, type BuildProfileId } from '../shared/codecBackends'
import {
  audioStreams,
  baseName,
  clipAss,
  effectiveMethod,
  estimateSplit,
  isFormatOutput,
  isTextSubtitle,
  keptStreams,
  mainVideo,
  outputInfo,
  pieceSuffix,
  requestedPieces,
  snapToKeyframes,
  snapToPackets,
  splitWork,
  textSubtitleEncoder,
  type PlannedPiece,
  type SplitEstimateResult,
  type SplitPlan,
  type SplitSettings,
  type SplitSource,
  type SplitStream,
  type SplitTargets
} from '../shared/split'

// ---------- probing ----------

const rate = (r: unknown): number | null => {
  const [n, d] = String(r ?? '').split('/').map(Number)
  const v = d ? n / d : n
  return Number.isFinite(v) && v > 0 && v < 1000 ? v : null
}

/** Why a file to split could not be read, in words for people. */
export function sourceProblem(err: unknown): string {
  return err instanceof StrictModeError || err instanceof UnavailableError ? err.message : 'The file can’t be read as video or sound.'
}

/** Streams, length, frame rate and container of a file to split. */
export async function probeSplitSource(file: string, signal?: AbortSignal): Promise<SplitSource> {
  const st = await mediaStat(file)
  if (!st) throw new UnavailableError('The file is missing, or its protected folder is locked.')
  const json = await runCapture(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file], signal)
  const data = JSON.parse(json) as { format?: Record<string, unknown>; streams?: Record<string, unknown>[] }
  const streams: SplitStream[] = (data.streams ?? []).map((s) => {
    const tags = (s.tags ?? {}) as Record<string, string>
    const type = String(s.codec_type)
    const bps = Number(s.bit_rate) || Number(tags.BPS ?? tags['BPS-eng']) || undefined
    const out: SplitStream = {
      index: Number(s.index),
      type: type === 'video' || type === 'audio' || type === 'subtitle' || type === 'attachment' ? type : 'data',
      codec: String(s.codec_name ?? 'none'),
      language: tags.language,
      title: tags.title,
      bitrate: bps
    }
    if (type === 'video') {
      out.width = Number(s.width) || undefined
      out.height = Number(s.height) || undefined
      out.pixFmt = s.pix_fmt as string | undefined
      out.profile = s.profile as string | undefined
      out.cover = !!(s.disposition as { attached_pic?: number } | undefined)?.attached_pic
    }
    if (type === 'audio') {
      out.channels = Number(s.channels) || undefined
      out.sampleRate = Number(s.sample_rate) || undefined
      const fmt = String(s.sample_fmt ?? '')
      const raw = Number(s.bits_per_raw_sample) || Number(s.bits_per_sample)
      out.bits = /^(pcm_|flac$|alac$)/.test(out.codec) ? raw || (/^(flt|dbl)/.test(fmt) ? 32 : /^s16/.test(fmt) ? 16 : 24) : null
    }
    return out
  })
  const fmt = data.format ?? {}
  const v = (data.streams ?? []).find((s) => s.codec_type === 'video' && !(s.disposition as { attached_pic?: number } | undefined)?.attached_pic)
  const avg = rate(v?.avg_frame_rate)
  const real = rate(v?.r_frame_rate)
  const info = await probeMedia(file, signal)
  const duration = Number(fmt.duration) || info.duration || 0
  const format = String(fmt.format_name ?? '')
  const videoStart = Number(v?.start_time) - (Number(fmt.start_time) || 0)
  return {
    path: file,
    size: st.size,
    mtimeMs: Math.round(st.mtimeMs),
    format,
    duration,
    fps: v ? (avg ?? real) : null,
    vfr: !!v && !!avg && !!real && Math.abs(avg - real) > real * 0.01,
    frames: Number(v?.nb_frames) || null,
    start: Number(fmt.start_time) || 0,
    videoStart: Number.isFinite(videoStart) && Math.abs(videoStart) < 10 ? videoStart : 0,
    bitrate: Number(fmt.bit_rate) || null,
    streams,
    ...hdrField(info.color ?? undefined),
    ...(isHdr(info.color ?? undefined) ? { color: info.color! } : {})
  }
}

// ---------- keyframes and packets ----------

/** Keyframe times found so far per file (relative to its start), and the windows already read. */
const keyCache = new Map<string, { keys: Set<number>; windows: [number, number][] }>()
const sourceKey = (src: SplitSource): string => `${src.path}|${src.size}|${src.mtimeMs}`
const WINDOW = 20
const WIDE_WINDOW = 120
/** Read intervals per FFprobe call (they go on the command line). */
const INTERVALS_PER_CALL = 300

async function readKeyframes(src: SplitSource, windows: [number, number][], signal?: AbortSignal): Promise<number[]> {
  const v = mainVideo(src)
  if (!v || !windows.length) return []
  const found: number[] = []
  for (let i = 0; i < windows.length; i += INTERVALS_PER_CALL) {
    const intervals = windows
      .slice(i, i + INTERVALS_PER_CALL)
      .map(([a, b]) => `${(src.start + a).toFixed(3)}%${(src.start + b).toFixed(3)}`)
      .join(',')
    const csv = await runCapture(
      FFPROBE,
      ['-v', 'error', '-select_streams', String(v.index), '-read_intervals', intervals, '-show_entries', 'packet=pts_time,flags', '-of', 'csv=p=0', src.path],
      signal
    )
    for (const line of csv.split(/\r?\n/)) {
      const [t, flags] = line.split(',')
      if (flags?.includes('K') && t !== 'N/A' && Number.isFinite(Number(t))) found.push(Math.max(0, Number(t) - src.start))
    }
  }
  return found
}

/** Keyframes around each time: a window either side, widened where a long gap between keyframes leaves none. */
export async function keyframesNear(src: SplitSource, times: number[], signal?: AbortSignal): Promise<number[]> {
  const id = sourceKey(src)
  let cache = keyCache.get(id)
  if (!cache) {
    if (keyCache.size > 20) keyCache.clear()
    cache = { keys: new Set(), windows: [] }
    keyCache.set(id, cache)
  }
  const covered = (t: number, w: number): boolean => cache!.windows.some(([a, b]) => a <= Math.max(0, t - w) && b >= Math.min(src.duration, t + w))
  const need = (w: number): [number, number][] =>
    [...new Set(times.map((t) => Math.round(t * 1000) / 1000))].filter((t) => !covered(t, w)).map((t) => [Math.max(0, t - w), Math.min(src.duration, t + w)] as [number, number])
  for (const k of await readKeyframes(src, need(WINDOW), signal)) cache.keys.add(Math.round(k * 1e6) / 1e6)
  cache.windows.push(...need(WINDOW))
  const keys = (): number[] => [...cache!.keys].sort((a, b) => a - b)
  // A time with no keyframe within the window on either side: look further.
  const lonely = times.filter((t) => !keys().some((k) => Math.abs(k - t) <= WINDOW))
  if (lonely.length) {
    const wide = [...new Set(lonely)].filter((t) => !covered(t, WIDE_WINDOW)).map((t) => [Math.max(0, t - WIDE_WINDOW), Math.min(src.duration, t + WIDE_WINDOW)] as [number, number])
    for (const k of await readKeyframes(src, wide, signal)) cache.keys.add(Math.round(k * 1e6) / 1e6)
    cache.windows.push(...wide)
  }
  return keys()
}

/**
 * Typical length of one sound packet (AAC 1024 samples, MP3 1152…), from the first packets, and where the
 * packet edges sit (MP3s often start a little after 0, by the encoder delay).
 */
async function packetGrid(src: SplitSource, stream: SplitStream, signal?: AbortSignal): Promise<{ packet: number; offset: number }> {
  const csv = await runCapture(
    FFPROBE,
    ['-v', 'error', '-select_streams', String(stream.index), '-read_intervals', '%+#40', '-show_entries', 'packet=pts_time,duration_time', '-of', 'csv=p=0', src.path],
    signal
  ).catch(() => '')
  const rows = csv.split(/\r?\n/).map((l) => l.split(',').map(Number))
  const d = rows.map((r) => r[1]).filter((x) => x > 0).sort((a, b) => a - b)
  const median = d.length ? d[Math.floor(d.length / 2)] : 0
  // FFprobe prints 6 decimals; over thousands of packets that drifts, while a packet holds whole samples.
  const rate = stream.sampleRate
  const packet = rate && median ? Math.round(median * rate) / rate : median
  const first = rows.find((r) => Number.isFinite(r[0]))?.[0]
  return { packet, offset: packet > 0 && first !== undefined ? (((first - src.start) % packet) + packet) % packet : 0 }
}

// ---------- plan ----------

export async function planSplit(src: SplitSource, s: SplitSettings, signal?: AbortSignal): Promise<SplitPlan> {
  const method = effectiveMethod(src, s)
  const req = requestedPieces(src, s)
  const base = { pieces: req.pieces, planned: req.pieces.map((p) => ({ ...p, at: p.start, to: p.end })), joined: 0, method }
  if (req.problem || method.problem) return { ...base, problem: req.problem ?? method.problem ?? null }
  if (!method.copy) return { ...base, problem: null }
  const v = mainVideo(src)
  if (v && s.keep.includes(v.index) && outputInfo(src, s.output)?.kind !== 'audio') {
    const keys = await keyframesNear(src, req.pieces.map((p) => p.start), signal)
    if (!keys.length) return { ...base, problem: 'No keyframes were found in this video, so it can’t be cut by copying. Use Precise.' }
    const { planned, joined } = snapToKeyframes(req.pieces, keys, req.contiguous)
    return { pieces: req.pieces, planned, joined, method, problem: null }
  }
  const a = src.streams.find((x) => x.type === 'audio' && s.keep.includes(x.index)) ?? audioStreams(src)[0]
  const { packet, offset } = a ? await packetGrid(src, a, signal) : { packet: 0, offset: 0 }
  return { ...base, planned: snapToPackets(req.pieces, packet, src.duration, offset), packet, problem: null }
}

// ---------- output names ----------

export const defaultSplitDir = (outputDir: string): string => path.join(outputDir, 'Split')

/**
 * Output paths, decided when the job is queued. Numbered as one set ("Name (2)_part_001_of_004")
 * when any is taken (by a file, an unfinished `.part` or another queued job); replacing never targets
 * the source itself or a file another queued job writes.
 */
export function splitTargets(src: SplitSource, s: SplitSettings, count: number, outputDir: string, reserved: string[]): SplitTargets {
  const info = outputInfo(src, s.output)
  if (!info) return { files: [], existing: [], error: 'Choose an output format.' }
  const dir = s.dir ?? defaultSplitDir(outputDir)
  const base = cleanFileName(s.name) || baseName(src.path)
  const same = (a: string, b: string): boolean => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase()
  const busy = (f: string): boolean => existsSync(f) || existsSync(partPath(f)) || reserved.some((r) => same(r, f))
  const set = (n: number): string[] =>
    Array.from({ length: count }, (_, i) => path.join(dir, `${base}${n > 1 ? ` (${n})` : ''}${count > 1 || s.mode === 'ranges' ? pieceSuffix(s.mode, i, count) : '_trim'}${info.ext}`))
  if (s.collision === 'replace') {
    const files = set(1)
    if (files.some((f) => same(f, src.path))) return { files, existing: [], error: 'That would replace the source file itself. Choose another name or folder.' }
    if (files.some((f) => reserved.some((r) => same(r, f)))) return { files, existing: [], error: 'Another job in the queue is writing one of these files.' }
    return { files, existing: files.filter((f) => existsSync(f)) }
  }
  for (let n = 1; ; n++) {
    const files = set(n)
    if (!files.some(busy) && !files.some((f) => same(f, src.path))) return { files, existing: [] }
  }
}

// ---------- encoding ----------

const X264_FORMATS = new Set(['yuv420p', 'yuvj420p', 'yuv422p', 'yuvj422p', 'yuv444p', 'yuvj444p', 'yuv420p10le', 'yuv422p10le', 'yuv444p10le', 'gray', 'gray10le'])
const X265_FORMATS = new Set(['yuv420p', 'yuv422p', 'yuv444p', 'yuv420p10le', 'yuv422p10le', 'yuv444p10le', 'gray', 'gray10le'])
const PRORES_PROFILES: Record<string, number> = { Proxy: 0, LT: 1, Standard: 2, HQ: 3, '4444': 4, '4444 XQ': 5 }
const is8bit420 = (f: string | undefined): boolean => !f || /^(yuv420p|yuvj420p|nv12)$/.test(f)

/** Encoder settings that keep a video stream's codec at very high quality; HDR sources: see `matchHdr`. */
export function matchVideo(st: SplitStream, enc: EncoderRef, threads: number, color?: ColorInfo, profile: BuildProfileId = resolveBuildProfile()): VideoEncode {
  return isHdr(color) ? matchHdr(st, color!, (s) => matchPlain(s, enc, threads, profile)) : matchPlain(st, enc, threads, profile)
}

function matchPlain(st: SplitStream, enc: EncoderRef, threads: number, profile: BuildProfileId): EncodeArgs & { label: string } {
  const t = String(threads)
  const fmt = st.pixFmt
  const safe = profile === 'public-safe' ? publicSafeKeepVideo(st.codec, threads) : null
  if (safe) return safe
  switch (st.codec) {
    case 'h264':
      if (enc.kind !== 'x264' && is8bit420(fmt)) return { ...videoEncodeArgs(enc, { quality: 'high', preset: 'medium', threads }), label: encoderLabel(enc) }
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', fmt && X264_FORMATS.has(fmt) ? fmt : 'yuv420p', '-threads', t], label: 'CPU (x264)' }
    case 'hevc': {
      const hw = formatEncoderNow(exportFormat('mp4-hevc'), enc).encoder
      const ten = /10le$/.test(fmt ?? '')
      if (hw.kind === 'nvenc' && (is8bit420(fmt) || fmt === 'yuv420p10le')) {
        const a = formatEncodeArgs(exportFormat('mp4-hevc'), hw, { quality: 'high', preset: 'medium', threads })
        const codec = ten ? a.codec.map((x) => (x === 'yuv420p' ? 'p010le' : x)).concat('-profile:v', 'main10') : a.codec
        return { ...a, codec, label: 'NVIDIA NVENC (HEVC)' }
      }
      return {
        pre: [],
        filterSuffix: '',
        codec: ['-c:v', 'libx265', '-preset', 'medium', '-crf', '18', '-pix_fmt', fmt && X265_FORMATS.has(fmt) ? fmt : 'yuv420p', '-x265-params', `log-level=error:pools=${t}`],
        label: 'CPU (x265)'
      }
    }
    case 'vp9':
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'libvpx-vp9', '-crf', '24', '-b:v', '0', '-deadline', 'good', '-cpu-used', '2', '-row-mt', '1', '-threads', t, '-pix_fmt', 'yuv420p'], label: 'CPU (VP9)' }
    case 'vp8':
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'libvpx', '-crf', '6', '-b:v', '30M', '-deadline', 'good', '-cpu-used', '1', '-threads', t, '-pix_fmt', 'yuv420p'], label: 'CPU (VP8)' }
    case 'av1': {
      const hw = formatEncoderNow(exportFormat('mp4-av1'), enc)
      if (enc.kind === 'nvenc' && !hw.error && hw.encoder.kind === 'nvenc') return { ...formatEncodeArgs(exportFormat('mp4-av1'), hw.encoder, { quality: 'high', preset: 'medium', threads }), label: 'NVIDIA NVENC (AV1)' }
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'libaom-av1', '-crf', '24', '-b:v', '0', '-cpu-used', '6', '-row-mt', '1', '-threads', t, '-pix_fmt', 'yuv420p'], label: 'CPU (AV1, slow)' }
    }
    case 'prores': {
      const profile = PRORES_PROFILES[st.profile ?? ''] ?? 3
      const pix = fmt && /^(yuv422p10le|yuv444p10le|yuva444p10le)$/.test(fmt) ? fmt : profile >= 4 ? 'yuv444p10le' : 'yuv422p10le'
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'prores_ks', '-profile:v', String(profile), '-pix_fmt', pix, '-threads', t], label: 'CPU (Edit master)' }
    }
    case 'mpeg4':
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'mpeg4', '-q:v', '2', '-threads', t], label: 'CPU (MPEG-4)' }
    case 'mjpeg':
      return { pre: [], filterSuffix: '', codec: ['-c:v', 'mjpeg', '-q:v', '2', '-pix_fmt', fmt && /^yuvj4(20|22|44)p$/.test(fmt) ? fmt : 'yuvj420p'], label: 'CPU (Motion JPEG)' }
    default:
      throw new Error(`${st.codec.toUpperCase()} video can't be re-encoded in its own format.`)
  }
}

/** Kilobits per second near the source's, within the codec's range. */
const kbps = (bps: number | undefined, fallback: number, min: number, max: number): string =>
  `${Math.max(min, Math.min(max, bps ? Math.ceil(bps / 16000) * 16 : fallback))}k`

/** Encoder settings that keep a sound stream's codec, rate, channels and depth (lossless stays lossless). */
export function matchAudio(st: SplitStream, profile: BuildProfileId = resolveBuildProfile()): string[] {
  const c = st.codec
  const safe = profile === 'public-safe' ? publicSafeKeepAudio(c, st.bitrate, st.sampleRate, st.channels) : null
  if (safe) return safe
  if (c === 'aac') return ['-c:a', 'aac', '-b:a', kbps(st.bitrate, 256, 96, 512)]
  if (c === 'mp3') return ['-c:a', 'libmp3lame', '-b:a', kbps(st.bitrate, 192, 32, 320)]
  if (c === 'opus') return ['-c:a', 'libopus', '-b:a', kbps(st.bitrate, 160, 32, 510)]
  if (c === 'vorbis') return ['-c:a', 'libvorbis', '-q:a', '6']
  if (c === 'ac3' || c === 'eac3') return ['-c:a', c, '-b:a', kbps(st.bitrate, 448, 96, 640)]
  if (c === 'flac') return ['-c:a', 'flac', ...((st.bits ?? 16) <= 16 ? ['-sample_fmt', 's16'] : ['-sample_fmt', 's32', '-bits_per_raw_sample', '24'])]
  if (c === 'alac') return ['-c:a', 'alac']
  if (/^pcm_/.test(c)) return ['-c:a', c]
  throw new Error(`${c.toUpperCase()} sound can't be re-encoded in its own format.`)
}

/** Options written for "all audio" (`-c:a`, `-ar`…) applied to output stream `o` only. */
export function forStream(args: string[], o: number): string[] {
  return args.map((a) => {
    if (/^-(c|b|q|codec):a$/.test(a)) return `${a.slice(0, -2)}:${o}`
    if (/^-(ar|ac|sample_fmt|bits_per_raw_sample)$/.test(a)) return `${a}:${o}`
    return a
  })
}

const sec = (t: number): string => t.toFixed(6)

/** Seconds of video decoded before a precise cut (half a frame), so the first kept frame is exactly the one asked for. */
/** Seconds a copy with a picture starts reading before its cut (see `pieceArgs`). */
const COPY_LEAD = 3
/** Seconds decoded before the cut when the frames aren't on a fixed grid (sound only, variable frame rate). */
const PRE_ROLL = 0.5

export interface PieceArgs {
  args: string[]
  /** Frames the finished piece must hold (constant frame rate video), or null. */
  frames: number | null
  label: string
}

/** FFmpeg arguments for one piece, written to `out`. `subs`: for each kept text subtitle stream, an ASS file already clipped to the piece. */
export function pieceArgs(
  src: SplitSource,
  s: SplitSettings,
  piece: PlannedPiece,
  copy: boolean,
  enc: EncoderRef,
  threads: number,
  out: string,
  subs: ReadonlyMap<number, string> = new Map()
): PieceArgs {
  const info = outputInfo(src, s.output)!
  const kept = keptStreams(src, s)
  const v = mainVideo(src)
  const keepsVideo = !!v && kept.includes(v)
  const len = piece.to - piece.at
  const mp4 = info.container === 'mp4' || info.container === 'mov'
  const meta = ['-map_metadata', '0', '-map_chapters', '-1']
  const textSubs = kept.filter((x) => isTextSubtitle(x) && subs.has(x.index))
  const subInputs = textSubs.flatMap((x) => ['-i', subs.get(x.index)!])
  /** Maps text subtitle `x` (output stream `o`) from its clipped file, the `first`-th input onwards, keeping its language and title. */
  const mapText = (x: SplitStream, o: number, first: number): string[] => [
    '-map',
    `${first + textSubs.indexOf(x)}:0`,
    `-c:${o}`,
    textSubtitleEncoder(x.codec, info.container),
    ...(x.language ? [`-metadata:s:${o}`, `language=${x.language}`] : []),
    ...(x.title ? [`-metadata:s:${o}`, `title=${x.title}`] : [])
  ]
  if (copy) {
    // With a picture, reading starts a few seconds early and what comes before the cut is dropped: a seek lands
    // where the keyframe is stored, and some files (MKV, AVI, TS) store sound up to a second ahead of it. Sound
    // alone seeks a quarter of a sample past the cut (on a packet edge), so rounding lands neither on the packet
    // before nor past the cut's sample in WAV (MP4 still starts every stream at the video keyframe, so earlier
    // packets are dropped there too). Raw MP3/AAC/AC-3 streams guess packet times from the byte position after
    // a seek, so they are read from the start. Times count from `base`.
    const guessesTimes = /^(mp3|aac|ac3|eac3|dts)$/.test(src.format)
    const rate = kept.find((x) => x.type === 'audio')?.sampleRate ?? 0
    const base = keepsVideo ? Math.max(0, piece.at - COPY_LEAD) : piece.at > 0 && !guessesTimes ? piece.at + (rate ? 0.25 / rate : 1e-5) : 0
    const ss = base > 0 ? ['-ss', base.toFixed(7)] : []
    const head = piece.at - base > 0.001
    const t = sec
    const frames = keepsVideo && src.fps && !src.vfr ? Math.round(len * src.fps) : null
    // `-t` compares decode times, which with B-frames lets the next keyframe and a frame or two after it in.
    // Dropping video packets shown before the cut or at/after the next one keeps exactly the frames between
    // (`-frames` would also do, but ends the file before late subtitle cues are written).
    const drops = kept.flatMap((x, o): string[] => {
      const when: string[] = []
      if (x === v && keepsVideo) {
        if (head) when.push(`lt(pts*tb\\,${t(piece.at - base - 0.0015)})`)
        if (piece.to < src.duration - 0.02) when.push(`gte(pts*tb\\,${t(piece.to - base - 0.0015)})`)
      } else if (piece.at > 0 && x.type === 'audio') when.push(`lte((pts+duration)*tb\\,${t(piece.at - base + 0.0005)})`)
      else if (head && x.type === 'subtitle' && !textSubs.includes(x)) when.push(`lt(pts*tb\\,${t(piece.at - base - 0.0015)})`)
      return when.length ? [`-bsf:${o}`, `noise=drop=${when.join('+')}`] : []
    })
    const maps = kept.flatMap((x, o) => (textSubs.includes(x) ? mapText(x, o, 1) : ['-map', `0:${x.index}`]))
    // The clipped subtitles count from the cut; move them to count from `base` like the rest.
    const shifted = Math.abs(piece.at - base) > 0.001 ? textSubs.flatMap((x) => ['-itsoffset', sec(piece.at - base), '-i', subs.get(x.index)!]) : subInputs
    // Half a millisecond short, so a packet starting right at the next cut (sound cut on packet edges) stays out.
    // The last piece runs to the end of the file.
    const until = piece.to < src.duration - 0.0005 ? ['-t', sec(piece.to - base - 0.0005)] : []
    // Timestamps move to count from the cut itself. Zeroing the first one instead would push the picture back
    // by the B-frame delay (an empty lead-in of up to a few frames); MP4/MOV keep the small negative times in
    // edit lists, other containers shift by at most the sound packet that straddles the cut.
    const zero = keepsVideo
      ? [...(head ? ['-output_ts_offset', sec(base - piece.at)] : []), '-avoid_negative_ts', mp4 ? 'disabled' : 'make_non_negative']
      : ['-avoid_negative_ts', 'make_zero']
    const args = [...ss, '-i', src.path, ...shifted, '-c', 'copy', ...maps, ...drops, ...until, ...zero, ...meta, ...(mp4 ? ['-movflags', '+faststart'] : []), out]
    return { args, frames, label: 'copy' }
  }
  const cfr = keepsVideo && !!src.fps && !src.vfr
  // Frame k is shown at videoStart + k/fps; a piece holds the frames shown from its start up to its end.
  const firstFrame = (t: number): number => Math.max(0, Math.ceil((t - (src.videoStart ?? 0)) * src.fps! - 1e-3))
  const frames = cfr ? firstFrame(piece.to) - firstFrame(piece.at) : null
  // Decoding starts half a frame before the piece's first frame, and never after the cut (the sound starts there).
  const from = cfr
    ? Math.max(0, Math.min(piece.at, (src.videoStart ?? 0) + (firstFrame(piece.at) - 0.5) / src.fps!))
    : Math.max(0, piece.at - PRE_ROLL)
  const pre = piece.at - from
  let encode: VideoEncode | null = null
  // Export formats are 8-bit SDR here, so an HDR source is tone-mapped for them (plan §2.1).
  if (keepsVideo) encode = isFormatOutput(s.output) ? { ...formatEncodeArgs(exportFormat(s.output), enc, { quality: 'high', preset: 'medium', threads }), label: encoderLabel(enc), tonemap: isHdr(src.color) } : matchVideo(v!, enc, threads, src.color)
  const tone = encode?.tonemap && src.color ? [toSdr(src.color)] : []
  const fadeV = (len: number): string[] => [
    ...(s.fadeIn > 0 ? [`fade=t=in:st=0:d=${Math.min(s.fadeIn, len)}`] : []),
    ...(s.fadeOut > 0 ? [`fade=t=out:st=${Math.max(0, len - s.fadeOut)}:d=${Math.min(s.fadeOut, len)}`] : [])
  ]
  const fadeA = (len: number): string[] => [
    ...(s.fadeIn > 0 ? [`afade=t=in:st=0:d=${Math.min(s.fadeIn, len)}`] : []),
    ...(s.fadeOut > 0 ? [`afade=t=out:st=${Math.max(0, len - s.fadeOut)}:d=${Math.min(s.fadeOut, len)}`] : [])
  ]
  // Picture-based subtitles and attachments are copied from a second input seeked exactly to the cut.
  const sideStreams = kept.filter((x) => (x.type === 'subtitle' || x.type === 'attachment') && !textSubs.includes(x))
  const args: string[] = [...(encode?.pre ?? [])]
  args.push(...(from > 0 ? ['-ss', sec(from)] : []), '-i', src.path)
  if (sideStreams.length) args.push(...(piece.at > 0 ? ['-ss', sec(piece.at)] : []), '-i', src.path)
  args.push(...subInputs)
  const audioFmt = info.kind === 'audio' ? s.audio : isFormatOutput(s.output) ? defaultAudio(exportFormat(s.output).container) : null
  let o = 0
  for (const x of kept) {
    if (x.type === 'video') {
      if (x !== v || info.kind === 'audio') continue
      args.push('-map', `0:${x.index}`)
      // Frames are counted in the filter: `-frames` would end the file before late subtitle cues are written.
      // The first frame keeps its distance from the cut, so picture and sound stay in step.
      const lag = cfr ? (src.videoStart ?? 0) + firstFrame(piece.at) / src.fps! - piece.at : 0
      const startPts = lag > 0.0005 ? `setpts=PTS-STARTPTS+${sec(lag)}/TB` : 'setpts=PTS-STARTPTS'
      const chain = cfr ? [`trim=end_frame=${frames}`, startPts] : [`trim=start=${sec(pre)}:duration=${sec(len)}`, 'setpts=PTS-STARTPTS']
      const filters = [...chain, ...tone, ...fadeV(len)].join(',') + (encode?.filterSuffix ?? '')
      args.push(`-filter:${o}`, filters, ...encode!.codec)
      // A whole-frame time base would round the lag up to a frame and push the last frame past `-t`.
      if (lag > 0.0005) args.push(`-enc_time_base:${o}`, '-1')
      if (encode!.codec.includes('libx265') || encode!.codec.includes('hevc_nvenc')) if (mp4) args.push(`-tag:${o}`, 'hvc1')
      o++
    } else if (x.type === 'audio') {
      if (info.kind === 'audio' && o > 0) continue
      args.push('-map', `0:${x.index}`)
      args.push(`-filter:${o}`, [`atrim=start=${sec(pre)}:duration=${sec(len)}`, 'asetpts=PTS-STARTPTS', ...fadeA(len)].join(','))
      const codec = audioFmt ? audioEncodeArgs(audioFmt, { rate: x.sampleRate, channels: x.channels, bits: x.bits }) : matchAudio(x)
      args.push(...forStream(codec, o))
      if (audioFmt?.codec === 'pcm' && info.container === 'wav') args.push('-rf64', 'auto')
      o++
    }
  }
  for (const x of kept) {
    if (textSubs.includes(x)) args.push(...mapText(x, o, sideStreams.length ? 2 : 1))
    else if (sideStreams.includes(x)) args.push('-map', `1:${x.index}`, `-c:${o}`, 'copy')
    else continue
    o++
  }
  args.push('-fps_mode', 'passthrough', '-t', sec(len), ...meta, ...(mp4 ? ['-movflags', '+faststart'] : []), out)
  return { args, frames, label: encode?.label ?? 'CPU' }
}

// ---------- running a piece ----------

export interface PieceResult {
  frames?: number
  seconds?: number
}

/** Sound length a finished piece may differ by (encoder delay and packet sizes of lossy codecs). */
const audioTolerance = (codec: string | null): number => (codec === 'mp3' ? 0.06 : codec === 'aac' || codec === 'opus' || codec === 'vorbis' ? 0.03 : 0.002)

/**
 * Cuts one piece to `<name>.part.<ext>`, checks it, then gives it its name. Copies must hold the planned
 * frames within one either way (a copy can't trim a frame); re-encoded pieces must hold exactly the frames
 * asked for, except at the very end of a file whose sound outlasts its last frame.
 */
export async function runPiece(src: SplitSource, s: SplitSettings, piece: PlannedPiece, copy: boolean, enc: EncoderRef, threads: number, out: string, signal: AbortSignal, target?: SealedTarget): Promise<PieceResult> {
  // Sealed: written under the final name through a pipe (the encrypted `.part` is renamed when complete); a container that
  // needs a seekable file (AVI, WAV...) keeps the restricted staging path.
  const seal = target && canSeal(out) ? target : undefined
  const tmp = seal ? out : partPath(out)
  await rm(tmp, { force: true }).catch(() => {})
  const kept = keptStreams(src, s)
  const wantVideo = kept.some((x) => x === mainVideo(src))
  let subDir: string | null = null
  try {
    const subs = new Map<number, string>()
    for (const x of kept.filter(isTextSubtitle)) {
      subDir ??= await makeWorkDir('split-subs')
      const file = path.join(subDir, `${x.index}.ass`)
      await writeFile(file, clipAss(await subtitleAss(src, x.index, signal), piece.at, piece.to), 'utf8')
      subs.set(x.index, file)
    }
    const { args, frames } = pieceArgs(src, s, piece, copy, enc, threads, tmp, subs)
    if (seal) {
      if (s.collision === 'replace') await rm(out, { force: true })
      await runSealedTo(seal, args, { signal })
    } else await runFfmpeg(args, { signal })
    // A sealed piece is read back through a loopback stream, never decrypted to a file.
    const readable = <T,>(fn: (file: string) => Promise<T>): Promise<T> => (seal ? seal.readable(tmp, fn) : fn(tmp))
    const info = await readable((f) => probeMedia(f, signal))
    if (wantVideo && !info.hasVideo) throw new Error('The piece came out without its picture.')
    if (kept.some((x) => x.type === 'audio') && !info.hasAudio) throw new Error('The piece came out without its sound.')
    const len = piece.to - piece.at
    const result: PieceResult = { seconds: info.duration ?? undefined }
    if (wantVideo) {
      const n = await readable((f) => videoFrames(f, signal))
      result.frames = n
      if (frames !== null) {
        const atEnd = piece.to >= src.duration - 1 / (src.fps ?? 30)
        const sourceLeft = src.frames && !src.vfr ? src.frames - Math.round(piece.at * src.fps!) : null
        const want = sourceLeft !== null ? Math.min(frames, sourceLeft) : frames
        const ok = copy ? Math.abs(n - want) <= 1 || (atEnd && n <= want && n >= want - 3) : n === want || (atEnd && n < want && n >= want - 3)
        if (!ok) throw new Error(`The piece has ${n} frames; ${want} were planned.`)
      } else if (info.duration !== null && Math.abs(info.duration - len) > Math.max(0.1, len * 0.02)) {
        throw new Error(`The piece is ${info.duration.toFixed(3)} s long; ${len.toFixed(3)} s were planned.`)
      }
    } else if (info.duration !== null) {
      const tol = copy ? 0.1 : audioTolerance(info.audioCodec)
      if (Math.abs(info.duration - len) > tol + (copy ? len * 0.001 : 0)) throw new Error(`The piece is ${info.duration.toFixed(3)} s long; ${len.toFixed(3)} s were planned.`)
    }
    if (!seal) {
      if (s.collision === 'replace') await rm(out, { force: true })
      await rename(tmp, out)
    }
    return result
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {})
    throw err
  } finally {
    if (subDir) await rm(subDir, { recursive: true, force: true }).catch(() => {})
  }
}

let subCache: { key: string; streams: Map<number, Promise<string>> } | null = null

/** A text subtitle stream as ASS, read once per source file (a job's pieces all cut the same stream). */
function subtitleAss(src: SplitSource, index: number, signal: AbortSignal): Promise<string> {
  const key = `${src.path}|${src.size}|${src.mtimeMs}`
  if (subCache?.key !== key) subCache = { key, streams: new Map() }
  const cache = subCache.streams
  let text = cache.get(index)
  if (!text) {
    text = (async () => {
      const dir = await makeWorkDir('split-subs')
      try {
        const file = path.join(dir, 'all.ass')
        await runFfmpeg(['-i', src.path, '-map', `0:${index}`, '-c:s', 'ass', '-f', 'ass', file], { signal })
        return await readFile(file, 'utf8')
      } finally {
        await rm(dir, { recursive: true, force: true }).catch(() => {})
      }
    })()
    text.catch(() => cache.delete(index))
    cache.set(index, text)
  }
  return text
}

// ---------- estimate ----------

/** `encodeScale` is for the CPU, `hwScale` for hardware encoders (they differ too much to share one). */
interface LearnedRates {
  copyBps?: number
  copyRuns?: number
  encodeScale?: number
  encodeRuns?: number
  hwScale?: number
  hwRuns?: number
}

let learned: LearnedRates | null = null

async function rates(): Promise<LearnedRates> {
  if (!learned) learned = (await readAppJson<LearnedRates>('splitrates').catch(() => null)) ?? {}
  return learned
}

/** After a job ran start to finish without pausing: how fast copying went, or how re-encoding compared with the estimate. */
export async function recordSplitRun(copy: boolean, hardware: boolean, bytes: number, seconds: number, predicted: number): Promise<void> {
  if (seconds < 1) return
  const r = await rates()
  const blend = (old: number | undefined, value: number, runs: number): number => (old === undefined ? value : old + (value - old) / Math.min(5, runs + 1))
  const scale = (old: number | undefined, runs: number): number => Math.max(0.1, Math.min(10, blend(old, seconds / predicted, runs)))
  if (copy) {
    if (bytes < 20e6) return
    r.copyBps = blend(r.copyBps, (bytes * 2) / seconds, r.copyRuns ?? 0)
    r.copyRuns = (r.copyRuns ?? 0) + 1
  } else if (predicted > 0 && hardware) {
    r.hwScale = scale(r.hwScale, r.hwRuns ?? 0)
    r.hwRuns = (r.hwRuns ?? 0) + 1
  } else if (predicted > 0) {
    r.encodeScale = scale(r.encodeScale, r.encodeRuns ?? 0)
    r.encodeRuns = (r.encodeRuns ?? 0) + 1
  }
  await writeAppJson('splitrates', r).catch(() => {})
}

/** The encoder a precise piece uses: the planned one for H.264 and export formats when it can, the CPU otherwise. */
export function splitEncoder(_src: SplitSource, s: SplitSettings, planned: EncoderRef): EncoderRef {
  if (isFormatOutput(s.output)) {
    const r = formatEncoderNow(exportFormat(s.output), planned)
    if (r.error) throw new Error(r.error)
    return r.encoder
  }
  return planned
}

export async function estimateSplitJob(src: SplitSource, s: SplitSettings, outputDir: string, reserved: string[], signal?: AbortSignal): Promise<SplitEstimateResult> {
  const plan = await planSplit(src, s, signal)
  const targets = plan.problem ? { files: [], existing: [] } : splitTargets(src, s, plan.planned.length, outputDir, reserved)
  if (plan.problem) return { plan, targets, estimate: null, encoder: null, builtIn: null }
  const budget = budgetFor({ units: plan.planned.length })
  let encoder: string | null = null
  let hardware = false
  if (!plan.method.copy) {
    const v = mainVideo(src)
    if (v && s.keep.includes(v.index) && outputInfo(src, s.output)?.kind !== 'audio') {
      try {
        const enc = splitEncoder(src, s, budget.encoder)
        const label = isFormatOutput(s.output) ? encoderLabel(enc) : matchVideo(v, enc, budget.threadsPerWorker, src.color).label
        encoder = label
        hardware = !/^CPU/.test(label)
      } catch (err) {
        return { plan: { ...plan, problem: (err as Error).message }, targets, estimate: null, encoder: null, builtIn: null }
      }
    }
  }
  const work = splitWork(src, s, plan.planned, plan.method, hardware)
  const free = await freeBytes(s.dir ?? defaultSplitDir(outputDir)).catch(() => null)
  const machine = { cores: CPU_COUNT, workers: plan.method.copy ? 2 : budget.workers }
  const r = await rates()
  const estimate = estimateSplit(work, machine, { copyBps: r.copyBps, encodeScale: hardware ? r.hwScale : r.encodeScale }, free === Number.POSITIVE_INFINITY ? null : free)
  const builtIn = estimateSplit(work, machine, {}, null).time.mid
  return { plan, targets, estimate, encoder, builtIn }
}
