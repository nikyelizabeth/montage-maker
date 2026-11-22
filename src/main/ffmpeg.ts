import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import ffmpegStatic from 'ffmpeg-static'
import ffprobeStatic from 'ffprobe-static'
import { colorOf, type ColorInfo, type ProbeFrame, type ProbeStream } from './hdr'
import { localArgs, localFile } from './protectedPaths'
import { isProtectedPath } from '../shared/library'
import { deliverKeys, keyStdio, mmencUsable, type MmencLease } from './mmencInput'
import { getRole, workFolderName } from './profileContext'
import { gifDuration } from '../shared/stillGif'
import { isVfr } from '../shared/player'
import { chooseTool } from '../shared/toolResolve'
import { parseReelTc } from '../shared/ingest/proxyBinding'

/** Prefer self-built GPL FFmpeg (3495f2); fall back to npm static packages. */
export function resolveTool(kind: 'ffmpeg' | 'ffprobe'): string {
  const exe = process.platform === 'win32' ? `${kind}.exe` : kind
  const candidates: string[] = []
  if (typeof process.resourcesPath === 'string' && process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'ffmpeg', exe))
  }
  // Packaged layout next to the exe when resourcesPath is unset or incomplete (portable/NSIS).
  if (typeof process.execPath === 'string' && process.execPath) {
    candidates.push(path.join(path.dirname(process.execPath), 'resources', 'ffmpeg', exe))
  }
  candidates.push(path.join(process.cwd(), 'vendor', 'ffmpeg', exe))
  candidates.push(path.join(process.cwd(), 'artifacts', 'ffmpeg', 'bin', exe))
  const fallback = kind === 'ffmpeg' ? (ffmpegStatic as unknown as string) : ffprobeStatic.path
  return chooseTool(kind, candidates, existsSync, fallback)
}

export const FFMPEG = resolveTool('ffmpeg')
export const FFPROBE = resolveTool('ffprobe')

export interface RunOptions {
  signal?: AbortSignal
  /** Called with seconds of output written, parsed from `-progress pipe:1`. */
  onTime?: (seconds: number) => void
  /** Written to stdin (for `-i pipe:0` inputs); chunks are produced as ffmpeg reads them. */
  input?: Buffer | Iterable<Uint8Array> | AsyncIterable<Uint8Array>
  /** The end of ffmpeg's log after a successful run (e.g. for `volumedetect`). */
  onStderr?: (text: string) => void
}

/** Windows refuses command lines over 32,767 characters; long filter graphs go in a file instead. */
const MAX_COMMAND = 24_000

export async function runFfmpeg(args: string[], opts: RunOptions = {}): Promise<void> {
  const i = args.indexOf('-filter_complex')
  if (i < 0 || args.reduce((n, a) => n + a.length + 3, 0) <= MAX_COMMAND) return runFfmpegNow(args, opts)
  // Legacy keeps its historic folder; a profile process uses its own work folder (nothing shared between profiles).
  const graphDir = getRole().kind === 'legacy' ? path.join(os.tmpdir(), 'montage-maker-work') : path.join(os.tmpdir(), workFolderName('montage-maker-work'))
  const file = path.join(graphDir, `graph-${randomUUID()}.txt`)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, args[i + 1])
  try {
    await runFfmpegNow([...args.slice(0, i), '-/filter_complex', file, ...args.slice(i + 2)], opts)
  } finally {
    await rm(file, { force: true }).catch(() => {})
  }
}

async function runFfmpegNow(args: string[], opts: RunOptions): Promise<void> {
  // Encrypted Library items are read from temporary decrypted copies, released when FFmpeg exits.
  const local = await localArgs(args, opts.signal, { mmenc: await mmencUsable(FFMPEG) })
  try {
    await spawnFfmpeg(local.args, opts, local.mmenc).catch(async (err) => {
      if (local.revoked()) await dropOutput(args)
      throw err
    })
    // FFmpeg exits 0 after a cut-off HTTP read: a lock during the run must fail the job and leave no output.
    if (local.revoked()) {
      await dropOutput(args)
      throw new Error(LOCKED_MID_JOB)
    }
  } finally {
    local.release()
  }
}

/**
 * Runs FFmpeg with its single output on stdout (`pipe:1`, a seek-free format such as mjpeg) and returns
 * the bytes, so a result made from protected content never exists as a plaintext file. A lock during
 * the run fails it (FFmpeg exits 0 after a cut-off read). The caller writes the result encrypted.
 */
export async function runFfmpegBuffer(args: string[], opts: { signal?: AbortSignal; maxBytes?: number } = {}): Promise<Buffer> {
  const local = await localArgs(args, opts.signal, { mmenc: await mmencUsable(FFMPEG) })
  try {
    const out = await new Promise<Buffer>((resolve, reject) => {
      if (opts.signal?.aborted) return reject(new Error('cancelled'))
      const proc = spawn(FFMPEG, ['-hide_banner', '-nostdin', '-loglevel', 'error', ...local.args], {
        windowsHide: true,
        stdio: keyStdio(['ignore', 'pipe', 'pipe'], local.mmenc)
      })
      deliverKeys(proc, local.mmenc)
      const chunks: Buffer[] = []
      let bytes = 0
      let over = false
      let stderr = ''
      const max = opts.maxBytes ?? 256 * 1024 * 1024
      proc.stdout!.on('data', (c: Buffer) => {
        bytes += c.length
        if (bytes > max) {
          over = true
          proc.kill('SIGKILL')
        } else chunks.push(c)
      })
      proc.stderr!.on('data', (c: Buffer) => {
        stderr = (stderr + c.toString()).slice(-4000)
      })
      const onAbort = (): void => void proc.kill('SIGKILL')
      opts.signal?.addEventListener('abort', onAbort, { once: true })
      proc.on('error', reject)
      proc.on('close', (code) => {
        opts.signal?.removeEventListener('abort', onAbort)
        if (opts.signal?.aborted) return reject(new Error('cancelled'))
        if (over) return reject(new Error('ffmpeg output was larger than allowed'))
        if (code !== 0) return reject(new Error(`ffmpeg exited with code ${code}\n${stderr.trim().split('\n').slice(-6).join('\n')}`))
        resolve(Buffer.concat(chunks))
      })
    })
    if (local.revoked()) {
      out.fill(0)
      throw new Error(LOCKED_MID_JOB)
    }
    return out
  } finally {
    local.release()
  }
}

const LOCKED_MID_JOB ='A protected folder was locked while this was running, so it was stopped.'

/** The output of a run whose protected input was cut off (the last argument, unless it is a pipe, null sink or input). */
async function dropOutput(args: string[]): Promise<void> {
  const last = args[args.length - 1]
  if (!last || last.startsWith('-') || last.startsWith('pipe:') || /^nul$/i.test(last) || args[args.length - 2] === '-i') return
  await rm(last, { force: true }).catch(() => {})
}

function spawnFfmpeg(args: string[], opts: RunOptions, keys: MmencLease[] = []): Promise<void> {
  return new Promise((resolve, reject) => {
    if (opts.signal?.aborted) return reject(new Error('cancelled'))
    const proc = spawn(FFMPEG, ['-hide_banner', '-y', '-progress', 'pipe:1', '-nostats', ...args], {
      windowsHide: true,
      stdio: keyStdio([opts.input ? 'pipe' : 'ignore', 'pipe', 'pipe'], keys)
    })
    deliverKeys(proc, keys)
    if (opts.input) {
      proc.stdin!.on('error', () => {})
      if (Buffer.isBuffer(opts.input)) proc.stdin!.end(opts.input)
      else Readable.from(opts.input, { objectMode: false }).on('error', () => proc.kill('SIGKILL')).pipe(proc.stdin!)
    }
    let stderr = ''
    let buffered = ''
    proc.stdout!.on('data', (chunk: Buffer) => {
      buffered += chunk.toString()
      const lines = buffered.split(/\r?\n/)
      buffered = lines.pop() ?? ''
      for (const line of lines) {
        const m = /^out_time_us=(\d+)/.exec(line)
        if (m && opts.onTime) opts.onTime(Number(m[1]) / 1e6)
      }
    })
    proc.stderr!.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-8000)
    })
    const onAbort = (): void => {
      proc.kill('SIGKILL')
    }
    opts.signal?.addEventListener('abort', onAbort, { once: true })
    proc.on('error', reject)
    proc.on('close', (code) => {
      opts.signal?.removeEventListener('abort', onAbort)
      if (opts.signal?.aborted) return reject(new Error('cancelled'))
      // ffmpeg exits normally when a filter graph produced no frames at all.
      if (code === 0 && stderr.includes('Output file is empty')) reject(new Error(`ffmpeg produced no frames\n${stderr.trim().split('\n').slice(-6).join('\n')}`))
      else if (code === 0) {
        opts.onStderr?.(stderr)
        resolve()
      }
      else reject(new Error(`ffmpeg exited with code ${code}\n${stderr.trim().split('\n').slice(-6).join('\n')}`))
    })
  })
}

export async function runCapture(bin: string, args: string[], signal?: AbortSignal): Promise<string> {
  // ffprobe takes its file positionally; localArgs only treats `-i` inputs as stream/mmenc inputs.
  const last = args.length - 1
  const named = last > 0 && /^ffprobe(\.exe)?$/i.test(path.basename(bin)) && isProtectedPath(args[last]) && args[last - 1] !== '-i' ? [...args.slice(0, last), '-i', args[last]] : args
  const local = await localArgs(named, signal, { mmenc: await mmencUsable(bin) })
  try {
    const out = await capture(bin, local.args, signal, local.mmenc)
    if (local.revoked()) throw new Error(LOCKED_MID_JOB)
    return out
  } finally {
    local.release()
  }
}

function capture(bin: string, args: string[], signal?: AbortSignal, keys: MmencLease[] = []): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('cancelled'))
    const proc = spawn(bin, args, { windowsHide: true, stdio: keyStdio(['ignore', 'pipe', 'ignore'], keys) })
    deliverKeys(proc, keys)
    let out = ''
    const onAbort = (): void => {
      proc.kill('SIGKILL')
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    proc.stdout!.on('data', (c: Buffer) => (out += c.toString()))
    proc.on('error', reject)
    proc.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort)
      if (signal?.aborted) reject(new Error('cancelled'))
      else if (code === 0) resolve(out)
      else reject(new Error(`${path.basename(bin)} exited with ${code}`))
    })
  })
}

export interface ProbeInfo {
  duration: number | null
  /** Frame count, read for GIFs only (null otherwise or when unknown). */
  frames: number | null
  width: number
  height: number
  hasVideo: boolean
  hasAudio: boolean
  videoCodec: string | null
  audioCodec: string | null
  /** First audio stream: sample rate, channels and bits per sample (32 for float), when known. */
  sampleRate: number | null
  channels: number | null
  audioBits: number | null
  pixFmt: string | null
  /** Display rotation in degrees (0, 90, 180, 270). */
  rotation: number
  /** The picture stores transparency (an alpha pixel format, or WebM's separate alpha). */
  alpha: boolean
  /** Recording date from the container's tags, when present (ISO text). */
  created?: string | null
  /** Average frame rate of the video stream, when stated (player info, MP-1). */
  fps?: number | null
  /** Average and declared frame rates differ (variable frame rate; player frame stepping is approximate). */
  vfr?: boolean
  /** The video's colour description (null: no video stream). */
  color: ColorInfo | null
  /** Camera reel name (`reel_name` tag) and start timecode (`timecode` tag), when the file states them. */
  reel?: string
  tcStart?: string
}

/** Protected items are decrypted once; the stream read, the first-frame read and the duration fallback share that copy. */
export async function probeMedia(file: string, signal?: AbortSignal): Promise<ProbeInfo> {
  // Each probe call opens a protected item itself (mmenc: key by pipe, HTTP stream as the fallback), so no
  // shared stream is needed; an animated WebP still needs the one converted copy below.
  if (!/\.webp$/i.test(file)) return probeLocal(file, signal)
  const local = await localFile(file, signal, { stream: true })
  try {
    // The probe's own runCapture calls get the protocol whitelist for the stream URL.
    const info = await probeLocal(local.file, signal)
    if (local.revoked?.()) throw new Error(LOCKED_MID_JOB)
    return info
  } finally {
    local.release()
  }
}

/** "30000/1001" → 29.97; "0/0" or junk → null. */
function rateOf(v: unknown): number | null {
  const m = /^(\d+)\/(\d+)$/.exec(String(v ?? ''))
  if (!m || !Number(m[2])) return null
  const r = Number(m[1]) / Number(m[2])
  return r > 0 && r < 1000 ? Math.round(r * 100) / 100 : null
}

async function probeLocal(file: string, signal?: AbortSignal): Promise<ProbeInfo> {
  const json = await runCapture(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file], signal)
  const data = JSON.parse(json)
  const streams: { codec_type: string; codec_name?: string; [k: string]: unknown }[] = data.streams ?? []
  const video = streams.find((s) => s.codec_type === 'video' && !(s as { disposition?: { attached_pic?: number } }).disposition?.attached_pic)
  const audio = streams.find((s) => s.codec_type === 'audio')
  const candidates = [data.format?.duration, video?.duration, audio?.duration].map(Number).filter((n) => isFinite(n) && n > 0)
  let width = Number(video?.width) || 0
  let height = Number(video?.height) || 0
  const sideData = video?.side_data_list as { rotation?: number }[] | undefined
  const tags = video?.tags as { rotate?: string } | undefined
  const rotation = Math.abs(Number(sideData?.find((d) => d.rotation != null)?.rotation ?? tags?.rotate ?? 0))
  if (rotation === 90 || rotation === 270) [width, height] = [height, width]
  let duration: number | null = candidates[0] ?? null
  if (duration === null && video) duration = await packetDuration(file, signal)
  let frames: number | null = null
  if (video?.codec_name === 'gif') {
    // GIFs don't state a frame count: count the packets (cheap, no decoding).
    const n = Number(video.nb_frames)
    frames = n > 0 ? n : await packetCount(file, signal)
    duration = gifDuration(duration, frames)
  }
  let color: ColorInfo | null = null
  if (video) {
    const stream = video as ProbeStream
    let frame: ProbeFrame | undefined
    // HDR10 metadata sits in the first frame's side data; only worth a second call for PQ.
    if (stream.color_transfer === 'smpte2084') {
      const out = await runCapture(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-read_intervals', '%+#1', '-show_frames', '-print_format', 'json', file], signal).catch(() => '')
      try {
        frame = (JSON.parse(out) as { frames?: ProbeFrame[] }).frames?.[0]
      } catch {
        frame = undefined
      }
    }
    color = colorOf(stream, frame)
  }
  const reelTc = parseReelTc([data.format?.tags, video?.tags as Record<string, unknown> | undefined, ...streams.filter((s) => s !== video).map((s) => s.tags as Record<string, unknown> | undefined)])
  return {
    ...reelTc,
    color,
    duration,
    frames,
    width,
    height,
    hasVideo: !!video,
    hasAudio: !!audio,
    videoCodec: video?.codec_name ?? null,
    audioCodec: audio?.codec_name ?? null,
    sampleRate: Number(audio?.sample_rate) || null,
    channels: Number(audio?.channels) || null,
    audioBits: audio ? audioBits(audio) : null,
    pixFmt: (video?.pix_fmt as string | undefined) ?? null,
    fps: rateOf(video?.avg_frame_rate) ?? rateOf(video?.r_frame_rate),
    vfr: isVfr(rateOf(video?.avg_frame_rate), rateOf(video?.r_frame_rate)),
    rotation,
    created: (data.format?.tags?.creation_time as string | undefined) ?? (video?.tags as { creation_time?: string } | undefined)?.creation_time ?? null,
    alpha: !!video && (ALPHA_FMT.test(String(video.pix_fmt ?? '')) || (video.tags as { alpha_mode?: string; ALPHA_MODE?: string } | undefined)?.alpha_mode === '1' || (video.tags as { ALPHA_MODE?: string } | undefined)?.ALPHA_MODE === '1')
  }
}

let hdrFiltersCache: Promise<boolean> | undefined

/**
 * Whether this FFmpeg build has the filters HDR→SDR conversion needs (`zscale`, `tonemap`). Without them
 * HDR clips are used unconverted, as before, and the UI says so.
 */
export function hdrFilters(): Promise<boolean> {
  hdrFiltersCache ??= runCapture(FFMPEG, ['-hide_banner', '-filters'])
    .then((t) => /\bzscale\b/.test(t) && /\btonemap\b/.test(t))
    .catch(() => false)
  return hdrFiltersCache
}

const ALPHA_FMT =/^(yuva|rgba|bgra|argb|abgr|gbrap|ya[18]|pal8)/

/** Bits per sample of a lossless or PCM stream; null for lossy codecs, which have no fixed depth. */
function audioBits(s: Record<string, unknown>): number | null {
  if (!/^(pcm_|flac$|alac$|wavpack$|ape$|tta$|truehd$)/.test(String(s.codec_name ?? ''))) return null
  const raw = Number(s.bits_per_raw_sample) || Number(s.bits_per_sample)
  if (raw) return raw
  const fmt = String(s.sample_fmt ?? '')
  if (/^(flt|dbl)/.test(fmt)) return 32
  if (/^s16/.test(fmt)) return 16
  return /^s32/.test(fmt) ? 24 : null
}

/**
 * Input options that keep a video's transparency: FFmpeg's own VP8/VP9 decoders drop the alpha
 * that WebM stores beside the picture, libvpx reads it.
 */
export function alphaDecoder(info: Pick<ProbeInfo, 'videoCodec' | 'alpha'>): string[] {
  if (!info.alpha) return []
  if (info.videoCodec === 'vp9') return ['-c:v', 'libvpx-vp9']
  if (info.videoCodec === 'vp8') return ['-c:v', 'libvpx']
  return []
}

/** GIFs often report no container duration, so sum per-frame delays instead. */
async function packetCount(file: string, signal?: AbortSignal): Promise<number | null> {
  const csv = await runCapture(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', file], signal).catch(() => '')
  const n = Number(csv.trim())
  return n > 0 ? n : null
}

async function packetDuration(file: string, signal?: AbortSignal): Promise<number | null> {
  const csv = await runCapture(
    FFPROBE,
    ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=duration_time', '-of', 'csv=p=0', file],
    signal
  ).catch(() => '')
  const total = csv.split(/\r?\n/).reduce((sum, line) => sum + (Number(line) || 0), 0)
  return total > 0 ? total : null
}
