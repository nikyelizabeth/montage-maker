// Video clip input: WebCodecs VideoDecoder when a progressive avc1 MP4 demuxes; HTMLVideoElement
// seek+draw for WebM / other containers the browser can play. No ffmpeg.wasm.
import { demuxAvcMp4 } from './mp4AvcDemux'

export type MediaFileKind = 'image' | 'video' | 'audio' | 'unknown'

export function classifyMedia(name: string, mime?: string): MediaFileKind {
  const m = (mime || '').toLowerCase()
  const n = name.toLowerCase()
  if (m.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp)$/.test(n)) return 'image'
  if (m.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/.test(n)) return 'video'
  if (m.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|opus|flac)$/.test(n)) return 'audio'
  return 'unknown'
}

export interface VideoProbe {
  width: number
  height: number
  /** Seconds. */
  duration: number
  /** How frames were obtained. */
  path: 'videodecoder' | 'htmlvideo'
}

export interface DecodedVideo {
  probe: VideoProbe
  /** Decoded frames in presentation order (caller must close). */
  frames: VideoFrame[]
}

function isAvcMp4(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false
  // ftyp ... brand
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (String.fromCharCode(v.getUint8(4), v.getUint8(5), v.getUint8(6), v.getUint8(7)) !== 'ftyp') return false
  return true
}

/** Decode via WebCodecs VideoDecoder + our avc1 demuxer. */
export async function decodeWithVideoDecoder(bytes: Uint8Array): Promise<DecodedVideo> {
  if (typeof VideoDecoder === 'undefined') throw new Error('VideoDecoder unavailable')
  const track = demuxAvcMp4(bytes)
  const frames: VideoFrame[] = []
  let failure: unknown = null
  const dec = new VideoDecoder({
    output: (f) => frames.push(f),
    error: (e) => { failure = e },
  })
  dec.configure({
    codec: track.codec,
    description: track.description,
    codedWidth: track.width,
    codedHeight: track.height,
    optimizeForLatency: true,
  })
  for (const s of track.samples) {
    if (failure) break
    dec.decode(new EncodedVideoChunk({
      type: s.isKey ? 'key' : 'delta',
      timestamp: s.timestampUs,
      duration: s.durationUs,
      data: s.data,
    }))
  }
  await dec.flush()
  dec.close()
  if (failure) {
    frames.forEach((f) => f.close())
    throw failure instanceof Error ? failure : new Error(String(failure))
  }
  if (!frames.length) throw new Error('VideoDecoder produced no frames')
  const duration = track.durationUs / 1_000_000
  return {
    probe: { width: track.width, height: track.height, duration, path: 'videodecoder' },
    frames,
  }
}

function waitSeeked(v: HTMLVideoElement): Promise<void> {
  return new Promise((res, rej) => {
    const ok = () => { cleanup(); res() }
    const bad = () => { cleanup(); rej(new Error('video seek failed')) }
    const cleanup = () => {
      v.removeEventListener('seeked', ok)
      v.removeEventListener('error', bad)
    }
    v.addEventListener('seeked', ok)
    v.addEventListener('error', bad)
  })
}

/** Fallback: browser demux+decode via HTMLVideoElement, sample at `fps`. */
export async function decodeWithHtmlVideo(bytes: Uint8Array, mime: string, fps: number): Promise<DecodedVideo> {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime || 'video/mp4' }))
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.preload = 'auto'
  v.src = url
  try {
    await new Promise<void>((res, rej) => {
      v.onloadedmetadata = () => res()
      v.onerror = () => rej(new Error('HTMLVideoElement failed to load'))
    })
    const duration = Number.isFinite(v.duration) ? v.duration : 0
    if (!(duration > 0) || !(v.videoWidth > 0)) throw new Error('video has no dimensions/duration')
    const canvas = new OffscreenCanvas(v.videoWidth, v.videoHeight)
    const ctx = canvas.getContext('2d')!
    const frames: VideoFrame[] = []
    const step = 1 / Math.max(1, fps)
    // Inclusive of the last frame near end; clamp seek target.
    for (let t = 0, i = 0; t < duration - 1e-4; t += step, i++) {
      const target = Math.min(t, Math.max(0, duration - 1e-3))
      v.currentTime = target
      await waitSeeked(v)
      ctx.drawImage(v, 0, 0)
      const ts = Math.round(t * 1_000_000)
      frames.push(new VideoFrame(canvas, { timestamp: ts, duration: Math.round(step * 1_000_000) }))
    }
    if (!frames.length) {
      v.currentTime = 0
      await waitSeeked(v)
      ctx.drawImage(v, 0, 0)
      frames.push(new VideoFrame(canvas, { timestamp: 0, duration: Math.round(1_000_000 / fps) }))
    }
    return {
      probe: { width: v.videoWidth, height: v.videoHeight, duration, path: 'htmlvideo' },
      frames,
    }
  } finally {
    v.removeAttribute('src')
    v.load()
    URL.revokeObjectURL(url)
  }
}

/** Probe + decode; prefer VideoDecoder for avc1 MP4. */
export async function decodeVideo(bytes: Uint8Array, opts: { name?: string; mime?: string; fps?: number } = {}): Promise<DecodedVideo> {
  const fps = opts.fps ?? 30
  const mime = opts.mime || (/\.webm$/i.test(opts.name || '') ? 'video/webm' : 'video/mp4')
  if (isAvcMp4(bytes)) {
    try {
      return await decodeWithVideoDecoder(bytes)
    } catch {
      // fall through to HTMLVideoElement
    }
  }
  return decodeWithHtmlVideo(bytes, mime, fps)
}

/** Close every frame (export/preview finished). */
export function closeFrames(frames: VideoFrame[]): void {
  for (const f of frames) {
    try { f.close() } catch { /* already closed */ }
  }
}

/** Pick the frame nearest to timeline time `tSec` without transferring ownership. */
export function frameAtTime(frames: VideoFrame[], tSec: number): VideoFrame {
  if (!frames.length) throw new Error('no frames')
  const us = tSec * 1_000_000
  let best = frames[0]
  let bestD = Math.abs(best.timestamp - us)
  for (let i = 1; i < frames.length; i++) {
    const d = Math.abs(frames[i].timestamp - us)
    if (d < bestD) { best = frames[i]; bestD = d }
  }
  return best
}
