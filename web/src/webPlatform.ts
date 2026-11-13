// WebPlatform: the browser stand-in for the main-process services the Quick flow needs
// (media import + storage, decode, export). Desktop uses window.api for these; the web
// build replaces them here. See docs/spec/mirage-web-local-first.md.
import { exportMp4 } from './exportMp4'
import { clipAtFrame, clampSeconds, planFrames, type QuickClip } from './quickPlan'
import { MediaStore } from './storage'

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

export class WebPlatform {
  private readonly store: MediaStore
  private seq = 0
  constructor(store: MediaStore) {
    this.store = store
  }

  /** Seal each picked file into the media store; the returned clips reference store ids only. */
  async addMedia(files: { name: string; bytes: Uint8Array }[]): Promise<QuickClip[]> {
    const out: QuickClip[] = []
    for (const f of files) {
      const id = 'm' + Date.now().toString(36) + (this.seq++).toString(36)
      await this.store.put(id, f.bytes)
      out.push({ id, name: f.name, seconds: 2 })
    }
    return out
  }

  async loadBitmap(id: string): Promise<ImageBitmap> {
    const bytes = await this.store.get(id)
    return createImageBitmap(new Blob([bytes as BlobPart]))
  }

  async removeMedia(id: string): Promise<void> {
    await this.store.remove(id)
  }

  /** Draw `bmp` letterboxed on `ctx` (contain, black bars). Shared by preview and export. */
  static drawContain(ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, bmp: ImageBitmap, w: number, h: number): void {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)
    const s = Math.min(w / bmp.width, h / bmp.height)
    const dw = bmp.width * s
    const dh = bmp.height * s
    ctx.drawImage(bmp, (w - dw) / 2, (h - dh) / 2, dw, dh)
  }

  async exportQuick(clips: QuickClip[], size: ExportSize, onProgress?: (done: number, total: number) => void): Promise<Uint8Array> {
    if (!clips.length) throw new Error('Add at least one clip first.')
    const clean = clips.map((c) => ({ ...c, seconds: clampSeconds(c.seconds) }))
    const { perClip, total } = planFrames(clean, size.fps)
    const bitmaps = await Promise.all(clean.map((c) => this.loadBitmap(c.id)))
    const canvas = new OffscreenCanvas(size.width, size.height)
    const ctx = canvas.getContext('2d')!
    try {
      return await exportMp4({
        width: size.width,
        height: size.height,
        fps: size.fps,
        frames: total,
        frameAt: (i) => {
          WebPlatform.drawContain(ctx, bitmaps[clipAtFrame(perClip, i)], size.width, size.height)
          onProgress?.(i + 1, total)
          return new VideoFrame(canvas, { timestamp: Math.round((i * 1_000_000) / size.fps), duration: Math.round(1_000_000 / size.fps) })
        },
      })
    } finally {
      bitmaps.forEach((b) => b.close())
    }
  }
}
