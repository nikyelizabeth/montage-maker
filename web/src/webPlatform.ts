// WebPlatform: the browser stand-in for the main-process services the Quick flow needs
// (media import + storage, decode, export). Desktop uses window.api for these; the web
// build replaces them here. See docs/spec/mirage-web-local-first.md.
import { exportMp4 } from './exportMp4'
import { clipAtFrame, clampSeconds, planFrames, type QuickClip } from './quickPlan'
import { MediaStore } from './storage'
import { classifyMedia, closeFrames, decodeVideo, frameAtTime, type DecodedVideo } from './videoInput'

export interface ExportSize {
  width: number
  height: number
  fps: number
}

export const QUICK_PRESETS: Record<string, ExportSize> = {
  landscape: { width: 1280, height: 720, fps: 30 },
  portrait: { width: 720, height: 1280, fps: 30 },
  square: { width: 1080, height: 1080, fps: 30 },
}

export type SealedKind = 'image' | 'video' | 'audio'

export interface SealedMedia {
  id: string
  name: string
  kind: SealedKind
  /** Seconds for images (default) or probed natural duration for video/audio. */
  seconds: number
  width: number
  height: number
  /** Video decode path used (for probes/tests). */
  decodePath?: 'videodecoder' | 'htmlvideo'
}

export class WebPlatform {
  private readonly store: MediaStore
  private seq = 0
  /** In-memory decoded video frames keyed by media id (not written to disk). */
  private readonly videoCache = new Map<string, DecodedVideo>()
  constructor(store: MediaStore) {
    this.store = store
  }

  /** Seal each picked file into the media store; the returned clips reference store ids only. */
  async addMedia(files: { name: string; bytes: Uint8Array; mime?: string }[]): Promise<SealedMedia[]> {
    const out: SealedMedia[] = []
    for (const f of files) {
      const kind = classifyMedia(f.name, f.mime)
      if (kind === 'unknown') throw new Error(`Unsupported media: ${f.name}`)
      const id = 'm' + Date.now().toString(36) + (this.seq++).toString(36)
      await this.store.put(id, f.bytes)
      if (kind === 'image') {
        const bmp = await createImageBitmap(new Blob([f.bytes as BlobPart]))
        out.push({ id, name: f.name, kind, seconds: 2, width: bmp.width, height: bmp.height })
        bmp.close()
      } else if (kind === 'video') {
        const decoded = await decodeVideo(f.bytes, { name: f.name, mime: f.mime, fps: 30 })
        this.videoCache.set(id, decoded)
        out.push({
          id,
          name: f.name,
          kind,
          seconds: Math.max(0.5, decoded.probe.duration),
          width: decoded.probe.width,
          height: decoded.probe.height,
          decodePath: decoded.probe.path,
        })
      } else {
        const dur = await probeAudioDuration(f.bytes, f.mime || 'audio/wav')
        out.push({ id, name: f.name, kind, seconds: Math.max(0.5, dur), width: 0, height: 0 })
      }
    }
    return out
  }

  async loadBitmap(id: string): Promise<ImageBitmap> {
    const cached = this.videoCache.get(id)
    if (cached?.frames.length) {
      const f = cached.frames[0]
      const canvas = new OffscreenCanvas(f.displayWidth || f.codedWidth, f.displayHeight || f.codedHeight)
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(f, 0, 0)
      return createImageBitmap(canvas)
    }
    const bytes = await this.store.get(id)
    return createImageBitmap(new Blob([bytes as BlobPart]))
  }

  getVideo(id: string): DecodedVideo | undefined {
    return this.videoCache.get(id)
  }

  async loadAudioPcm(id: string): Promise<{ sampleRate: number; channelData: Float32Array[] }> {
    const bytes = await this.store.get(id)
    return decodeAudioPcm(bytes)
  }

  /** Decrypted bytes for a sealed id (preview object URLs, diagnostics). */
  async getBytes(id: string): Promise<Uint8Array> {
    return this.store.get(id)
  }

  async removeMedia(id: string): Promise<void> {
    const cached = this.videoCache.get(id)
    if (cached) {
      closeFrames(cached.frames)
      this.videoCache.delete(id)
    }
    await this.store.remove(id)
  }

  /** Draw `bmp` letterboxed on `ctx` (contain, black bars). Shared by preview and export. */
  static drawContain(
    ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
    bmp: ImageBitmap | VideoFrame,
    w: number,
    h: number,
  ): void {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)
    const sw = 'displayWidth' in bmp ? (bmp.displayWidth || bmp.codedWidth) : bmp.width
    const sh = 'displayHeight' in bmp ? (bmp.displayHeight || bmp.codedHeight) : bmp.height
    const s = Math.min(w / sw, h / sh)
    const dw = sw * s
    const dh = sh * s
    ctx.drawImage(bmp as CanvasImageSource, (w - dw) / 2, (h - dh) / 2, dw, dh)
  }

  async exportQuick(
    clips: QuickClip[],
    size: ExportSize,
    onProgress?: (done: number, total: number) => void,
    musicId?: string,
  ): Promise<Uint8Array> {
    if (!clips.length) throw new Error('Add at least one clip first.')
    const clean = clips.map((c) => ({ ...c, seconds: clampSeconds(c.seconds) }))
    const { perClip, total } = planFrames(clean, size.fps)
    const canvas = new OffscreenCanvas(size.width, size.height)
    const ctx = canvas.getContext('2d')!

    // Prepare sources: image bitmaps or video frame lists
    type Src = { kind: 'image'; bmp: ImageBitmap } | { kind: 'video'; frames: import('./videoInput').DecodedVideo['frames'] }
    const sources: Src[] = []
    for (const c of clean) {
      const vid = this.videoCache.get(c.id)
      if (vid) sources.push({ kind: 'video', frames: vid.frames })
      else sources.push({ kind: 'image', bmp: await this.loadBitmap(c.id) })
    }

    let audio: { sampleRate: number; channelData: Float32Array[] } | undefined
    if (musicId) {
      try { audio = await this.loadAudioPcm(musicId) } catch { audio = undefined }
    }

    try {
      return await exportMp4({
        width: size.width,
        height: size.height,
        fps: size.fps,
        frames: total,
        audio,
        frameAt: (i) => {
          const ci = clipAtFrame(perClip, i)
          const src = sources[ci]
          let localFrame = i
          for (let k = 0; k < ci; k++) localFrame -= perClip[k]
          const localSec = localFrame / size.fps
          if (src.kind === 'image') {
            WebPlatform.drawContain(ctx, src.bmp, size.width, size.height)
          } else {
            const f = frameAtTime(src.frames, localSec)
            WebPlatform.drawContain(ctx, f, size.width, size.height)
          }
          onProgress?.(i + 1, total)
          return new VideoFrame(canvas, {
            timestamp: Math.round((i * 1_000_000) / size.fps),
            duration: Math.round(1_000_000 / size.fps),
          })
        },
      })
    } finally {
      for (const s of sources) if (s.kind === 'image') s.bmp.close()
    }
  }
}

async function probeAudioDuration(bytes: Uint8Array, mime: string): Promise<number> {
  // Prefer AudioContext decode when available (browser).
  if (typeof AudioContext !== 'undefined' || typeof (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext !== 'undefined') {
    try {
      const Ctx = AudioContext || (globalThis as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctx()
      try {
        const buf = await ctx.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
        return buf.duration
      } finally {
        await ctx.close().catch(() => undefined)
      }
    } catch { /* fall through */ }
  }
  // WAV header fallback (PCM)
  if (bytes.length >= 44 && String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === 'RIFF') {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const byteRate = v.getUint32(28, true)
    const dataSize = v.getUint32(40, true)
    if (byteRate > 0) return dataSize / byteRate
  }
  void mime
  return 2
}

async function decodeAudioPcm(bytes: Uint8Array): Promise<{ sampleRate: number; channelData: Float32Array[] }> {
  if (typeof AudioContext === 'undefined' && typeof (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext === 'undefined') {
    // Synthetic silence so export still runs in odd environments
    return { sampleRate: 48_000, channelData: [new Float32Array(48_000)] }
  }
  const Ctx = AudioContext || (globalThis as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new Ctx()
  try {
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    const buf = await ctx.decodeAudioData(copy)
    const channelData: Float32Array[] = []
    for (let c = 0; c < buf.numberOfChannels; c++) channelData.push(buf.getChannelData(c).slice())
    return { sampleRate: buf.sampleRate, channelData }
  } finally {
    await ctx.close().catch(() => undefined)
  }
}
