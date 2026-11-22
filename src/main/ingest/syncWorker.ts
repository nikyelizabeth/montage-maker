/**
 * Clip sync worker (main process). Reads start timecode / BWF bext+iXML / decimated mono audio and feeds the pure matcher in
 * `shared/ingest/sync.ts`. Runs off the real-time audio thread; nothing is written to disk. Protected media (mmenc) is only
 * probed for timecode through `runCapture` (key by pipe); its audio is never decoded here, so no derived data exists to leak.
 */
import { spawn } from 'node:child_process'
import { open } from 'node:fs/promises'
import { basename } from 'node:path'
import { FFMPEG, FFPROBE, runCapture } from '../ffmpeg'
import { withLocalWhitelist } from '../protectedPaths'
import { isProtectedPath } from '../../shared/library'
import { FPS, type Fps } from '../../shared/music/timebase'
import { correlateWaveforms, judgeWaveform, matchByStartTime, type SyncResult, type SyncSource } from '../../shared/ingest/sync'

export interface WavMeta {
  sampleRate: number
  channels: number
  bits: number
  float: boolean
  frames: number
  dataOffset: number
  dataBytes: number
  bext: { timeReferenceSamples: number } | null
  ixml: { scene?: string; take?: string; tape?: string } | null
}

const tag = (xml: string, name: string): string | undefined => {
  const m = new RegExp(`<${name}>\\s*([^<]*?)\\s*</${name}>`, 'i').exec(xml)
  return m?.[1] ? m[1] : undefined
}

/** Walk the RIFF chunks of a WAV (no data read). Returns null when it is not a PCM/float WAV. */
export async function readWavMeta(file: string): Promise<WavMeta | null> {
  const fh = await open(file, 'r')
  try {
    const size = (await fh.stat()).size
    const head = Buffer.alloc(12)
    await fh.read(head, 0, 12, 0)
    const id = head.toString('latin1', 0, 4)
    if ((id !== 'RIFF' && id !== 'RF64') || head.toString('latin1', 8, 12) !== 'WAVE') return null
    const m: WavMeta = { sampleRate: 0, channels: 0, bits: 0, float: false, frames: 0, dataOffset: 0, dataBytes: 0, bext: null, ixml: null }
    let pos = 12
    const ch = Buffer.alloc(8)
    while (pos + 8 <= size) {
      await fh.read(ch, 0, 8, pos)
      const name = ch.toString('latin1', 0, 4)
      let len = ch.readUInt32LE(4)
      const body = pos + 8
      if (name === 'data') {
        m.dataOffset = body
        if (len === 0xffffffff || body + len > size) len = size - body
        m.dataBytes = len
      } else if (name === 'fmt ' && len >= 16) {
        const b = Buffer.alloc(Math.min(len, 40))
        await fh.read(b, 0, b.length, body)
        const fmt = b.readUInt16LE(0)
        m.channels = b.readUInt16LE(2)
        m.sampleRate = b.readUInt32LE(4)
        m.bits = b.readUInt16LE(14)
        m.float = fmt === 3 || (fmt === 0xfffe && b.length >= 26 && b.readUInt16LE(24) === 3)
      } else if (name === 'bext' && len >= 346 && len < 1 << 20) {
        const b = Buffer.alloc(len)
        await fh.read(b, 0, len, body)
        m.bext = { timeReferenceSamples: b.readUInt32LE(338) + b.readUInt32LE(342) * 4294967296 }
      } else if ((name === 'iXML' || name === 'IXML') && len < 1 << 20) {
        const b = Buffer.alloc(len)
        await fh.read(b, 0, len, body)
        const xml = b.toString('utf8')
        m.ixml = { scene: tag(xml, 'SCENE'), take: tag(xml, 'TAKE'), tape: tag(xml, 'TAPE') }
      }
      pos = body + len + (len & 1)
    }
    if (!m.sampleRate || !m.channels || !m.bits || !m.dataBytes) return null
    m.frames = Math.floor(m.dataBytes / (m.channels * (m.bits / 8)))
    return m
  } finally {
    await fh.close()
  }
}

export interface Mono { samples: Float32Array; rate: number }

const TARGET_RATE = 8000
const MAX_DECODE_SEC = 600

/** Mono mix of a WAV decimated to about 8 kHz (box average). Reads at most MAX_DECODE_SEC. */
export async function decodeWavMono(file: string, m: WavMeta): Promise<Mono> {
  const bytes = m.bits / 8
  const frameBytes = m.channels * bytes
  const step = Math.max(1, Math.round(m.sampleRate / TARGET_RATE))
  const frames = Math.min(m.frames, MAX_DECODE_SEC * m.sampleRate)
  const out = new Float32Array(Math.floor(frames / step))
  const fh = await open(file, 'r')
  try {
    const chunkFrames = 65536 - (65536 % step)
    const buf = Buffer.alloc(chunkFrames * frameBytes)
    let done = 0
    while (done < frames) {
      const want = Math.min(chunkFrames, frames - done)
      const { bytesRead } = await fh.read(buf, 0, want * frameBytes, m.dataOffset + done * frameBytes)
      const got = Math.floor(bytesRead / frameBytes)
      if (got <= 0) break
      for (let f = 0; f + step <= got; f += step) {
        let acc = 0
        for (let k = 0; k < step; k++) {
          let s = 0
          for (let c = 0; c < m.channels; c++) s += sampleAt(buf, (f + k) * frameBytes + c * bytes, m)
          acc += s / m.channels
        }
        out[(done + f) / step] = acc / step
      }
      done += got - (got % step)
    }
  } finally {
    await fh.close()
  }
  return { samples: out, rate: m.sampleRate / step }
}

function sampleAt(b: Buffer, o: number, m: WavMeta): number {
  if (m.float) return m.bits === 64 ? b.readDoubleLE(o) : b.readFloatLE(o)
  if (m.bits === 16) return b.readInt16LE(o) / 32768
  if (m.bits === 24) return b.readIntLE(o, 3) / 8388608
  if (m.bits === 32) return b.readInt32LE(o) / 2147483648
  return (b.readUInt8(o) - 128) / 128
}

/** Any other container: ffmpeg → raw f32 mono 8 kHz on stdout (never a file). */
function decodeWithFfmpeg(file: string, signal?: AbortSignal): Promise<Mono> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error('cancelled'))
    const args = withLocalWhitelist(['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', String(TARGET_RATE), '-t', String(MAX_DECODE_SEC), '-f', 'f32le', '-'])
    const p = spawn(FFMPEG, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
    const parts: Buffer[] = []
    p.stdout.on('data', (c: Buffer) => parts.push(c))
    signal?.addEventListener('abort', () => p.kill('SIGKILL'), { once: true })
    p.on('error', reject)
    p.on('close', (code) => {
      if (signal?.aborted) return reject(new Error('cancelled'))
      if (code !== 0) return reject(new Error(`ffmpeg exited with ${code}`))
      const all = Buffer.concat(parts)
      const n = Math.floor(all.length / 4)
      const samples = new Float32Array(n)
      for (let i = 0; i < n; i++) samples[i] = all.readFloatLE(i * 4)
      resolve({ samples, rate: TARGET_RATE })
    })
  })
}

export interface SyncDeps {
  probeVideo(file: string): Promise<Omit<SyncSource, 'id' | 'name'>>
  readRecorder(file: string): Promise<Omit<SyncSource, 'id' | 'name'>>
  decode(file: string): Promise<Mono | null>
}

const fpsFromRate = (r: string | undefined): Fps | undefined => {
  const m = /^(\d+)\/(\d+)$/.exec(r ?? '')
  if (!m || !Number(m[2])) return undefined
  return Object.values(FPS).find((f) => f.num * Number(m[2]) === Number(m[1]) * f.den)
}

export const defaultDeps: SyncDeps = {
  async probeVideo(file) {
    const json = JSON.parse(await runCapture(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]))
    const streams: { codec_type: string; r_frame_rate?: string; tags?: Record<string, string> }[] = json.streams ?? []
    const v = streams.find((s) => s.codec_type === 'video')
    const tc = [json.format?.tags?.timecode, ...streams.map((s) => s.tags?.timecode)].find((t) => typeof t === 'string' && /^\d{2}:\d{2}:\d{2}[:;]\d{2}$/.test(t)) ?? null
    return {
      startTc: tc, dropFrame: tc ? tc.includes(';') : false, fps: fpsFromRate(v?.r_frame_rate), durationSec: Number(json.format?.duration) || 0,
      reel: json.format?.tags?.reel_name ?? v?.tags?.reel_name ?? null
    }
  },
  async readRecorder(file) {
    const m = await readWavMeta(file).catch(() => null)
    if (!m) return { durationSec: 0 }
    return {
      durationSec: m.frames / m.sampleRate,
      bwf: m.bext ? { timeReferenceSamples: m.bext.timeReferenceSamples, sampleRate: m.sampleRate, ...m.ixml } : null,
      reel: m.ixml?.tape ?? null
    }
  },
  async decode(file) {
    if (isProtectedPath(file)) return null
    const m = await readWavMeta(file).catch(() => null)
    return m ? decodeWavMono(file, m) : decodeWithFfmpeg(file)
  }
}

export interface SyncRequest { videos: { id: string; file: string }[]; recorders: { id: string; file: string }[]; maxLagSec?: number }

/**
 * Per video: timecode when both sides carry it, else BWF time reference, else waveform against every recorder.
 * A result is only `matched` when exactly one recorder aligns; several plausible ones are `ambiguous`.
 */
export async function runSync(req: SyncRequest, deps: SyncDeps = defaultDeps, signal?: AbortSignal): Promise<SyncResult[]> {
  const recs: (SyncSource & { file: string })[] = []
  for (const r of req.recorders) recs.push({ id: r.id, name: basename(r.file), file: r.file, ...(await deps.readRecorder(r.file)) })
  const out: SyncResult[] = []
  for (const v of req.videos) {
    if (signal?.aborted) throw new Error('cancelled')
    const video: SyncSource = { id: v.id, name: basename(v.file), ...(await deps.probeVideo(v.file)) }
    const method = video.startTc && recs.some((r) => r.startTc) ? 'timecode' : video.bwf && recs.some((r) => r.bwf) ? 'bwf' : null
    if (method) { out.push(matchByStartTime(video, recs, method)); continue }
    out.push(await waveformMatch(video, v.file, recs, deps, req.maxLagSec ?? 30))
  }
  return out
}

async function waveformMatch(video: SyncSource, file: string, recs: (SyncSource & { file: string })[], deps: SyncDeps, maxLagSec: number): Promise<SyncResult> {
  const miss = (detail: string): SyncResult => ({ status: 'missing', method: 'waveform', videoId: video.id, audioId: null, offsetSec: null, confidence: 0, detail })
  const cam = await deps.decode(file).catch(() => null)
  if (!cam) return miss(isProtectedPath(file) ? 'Waveform sync is not available for protected media.' : 'The camera audio could not be read.')
  const judged: SyncResult[] = []
  for (const r of recs) {
    const rec = await deps.decode(r.file).catch(() => null)
    if (!rec) continue
    const rate = Math.min(cam.rate, rec.rate)
    // b (recorder) delayed vs a (camera) by lag => the recorder must start EARLIER by lag; offsetSec is the amount to ADD to its start.
    const c = correlateWaveforms(cam.samples, rec.samples, rate, maxLagSec)
    const j = judgeWaveform(video, r, c, rate)
    judged.push(j.status === 'matched' && j.offsetSec !== null ? { ...j, offsetSec: -j.offsetSec } : j)
  }
  if (!judged.length) return miss('No recorder audio could be read.')
  const good = judged.filter((j) => j.status === 'matched')
  if (good.length === 1) return good[0]!
  if (good.length > 1) {
    return { status: 'ambiguous', method: 'waveform', videoId: video.id, audioId: null, offsetSec: null, confidence: 0, candidates: good.map((g) => g.audioId!), detail: `${good.length} recorder files fit this clip; refusing to pick one.` }
  }
  const unclear = judged.filter((j) => j.status === 'ambiguous')
  if (unclear.length) {
    return { status: 'ambiguous', method: 'waveform', videoId: video.id, audioId: null, offsetSec: null, confidence: 0, candidates: unclear.map((u) => u.audioId!), detail: unclear[0]!.detail }
  }
  return judged.sort((a, b) => b.confidence - a.confidence)[0]!
}
