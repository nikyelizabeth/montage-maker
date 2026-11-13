// Browser preview for the Quick flow: paints the active clip on a canvas on rAF.
// Optional music via HTMLAudioElement (lazy; video-only projects never start audio).
import { WebPlatform } from './webPlatform'

export interface PreviewClip {
  id: string
  /** Seconds this clip occupies on the output timeline. */
  seconds: number
  kind: 'image' | 'video'
  /** Still: one bitmap. Video: frames in presentation order. */
  bitmap?: ImageBitmap
  frames?: VideoFrame[]
}

export interface PreviewEngineOptions {
  canvas: HTMLCanvasElement
  clips: PreviewClip[]
  /** Object URL for background music; omitted = silent. */
  musicUrl?: string
  onTick?: (tSec: number, playing: boolean) => void
}

export class PreviewEngine {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private clips: PreviewClip[] = []
  private music: HTMLAudioElement | null = null
  private musicUrl: string | undefined
  private playing = false
  private t0 = 0
  private tSec = 0
  private raf = 0
  private onTick?: (tSec: number, playing: boolean) => void

  constructor(opts: PreviewEngineOptions) {
    this.canvas = opts.canvas
    const ctx = opts.canvas.getContext('2d')
    if (!ctx) throw new Error('2d canvas unavailable')
    this.ctx = ctx
    this.onTick = opts.onTick
    this.setClips(opts.clips)
    if (opts.musicUrl) this.setMusic(opts.musicUrl)
  }

  get duration(): number {
    return this.clips.reduce((a, c) => a + c.seconds, 0)
  }

  setClips(clips: PreviewClip[]): void {
    this.clips = clips
    this.paint(this.tSec)
  }

  setMusic(url: string | undefined): void {
    if (this.music) {
      this.music.pause()
      this.music.removeAttribute('src')
      this.music = null
    }
    this.musicUrl = url
    if (url) {
      this.music = new Audio(url)
      this.music.loop = false
    }
  }

  play(): void {
    if (this.playing) return
    this.playing = true
    this.t0 = performance.now() - this.tSec * 1000
    if (this.music) {
      this.music.currentTime = Math.min(this.tSec, this.music.duration || this.tSec)
      void this.music.play().catch(() => undefined)
    }
    const loop = (now: number): void => {
      if (!this.playing) return
      this.tSec = (now - this.t0) / 1000
      if (this.tSec >= this.duration) {
        this.tSec = this.duration
        this.paint(this.tSec)
        this.pause()
        return
      }
      this.paint(this.tSec)
      this.onTick?.(this.tSec, true)
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  pause(): void {
    this.playing = false
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
    this.music?.pause()
    this.onTick?.(this.tSec, false)
  }

  seek(tSec: number): void {
    this.tSec = Math.max(0, Math.min(this.duration, tSec))
    this.t0 = performance.now() - this.tSec * 1000
    if (this.music) this.music.currentTime = this.tSec
    this.paint(this.tSec)
    this.onTick?.(this.tSec, this.playing)
  }

  dispose(): void {
    this.pause()
    this.setMusic(undefined)
  }

  private paint(tSec: number): void {
    const w = this.canvas.width
    const h = this.canvas.height
    let acc = 0
    let clip: PreviewClip | null = null
    let local = 0
    for (const c of this.clips) {
      if (tSec < acc + c.seconds) {
        clip = c
        local = tSec - acc
        break
      }
      acc += c.seconds
    }
    if (!clip && this.clips.length) {
      clip = this.clips[this.clips.length - 1]
      local = clip.seconds
    }
    this.ctx.fillStyle = '#000'
    this.ctx.fillRect(0, 0, w, h)
    if (!clip) return
    if (clip.bitmap) {
      WebPlatform.drawContain(this.ctx, clip.bitmap, w, h)
      return
    }
    if (clip.frames?.length) {
      const us = local * 1_000_000
      let best = clip.frames[0]
      let bestD = Math.abs(best.timestamp - us)
      for (let i = 1; i < clip.frames.length; i++) {
        const d = Math.abs(clip.frames[i].timestamp - us)
        if (d < bestD) { best = clip.frames[i]; bestD = d }
      }
      // VideoFrame is CanvasImageSource
      const fw = best.displayWidth || best.codedWidth
      const fh = best.displayHeight || best.codedHeight
      const s = Math.min(w / fw, h / fh)
      const dw = fw * s
      const dh = fh * s
      this.ctx.drawImage(best, (w - dw) / 2, (h - dh) / 2, dw, dh)
    }
  }
}
