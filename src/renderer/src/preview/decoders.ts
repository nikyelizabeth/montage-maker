import { frameSeconds, MAX_NATIVE_RATE } from '../../../shared/transport'

/** A drawable frame and its pixel size. */
export interface Frame {
  source: CanvasImageSource
  w: number
  h: number
}

const IMAGE_CACHE_BYTES = 256 * 1024 * 1024
const IMAGE_CACHE_MAX = 96
const IMAGE_DECODES = 3

interface ImageEntry {
  bitmap: ImageBitmap | null
  bytes: number
  failed?: boolean
  used: number
}

/**
 * Decoded photos (and photo proxies), scaled to what the preview needs and kept in a small LRU,
 * so memory stays bounded however many photos the project has.
 */
export class ImageCache {
  private map = new Map<string, ImageEntry>()
  private bytes = 0
  private queue: { key: string; url: string; maxW: number; maxH: number }[] = []
  private active = 0
  private onReady: () => void

  constructor(onReady: () => void) {
    this.onReady = onReady
  }

  private key(url: string, maxW: number, maxH: number): string {
    return `${url}|${Math.round(maxW)}x${Math.round(maxH)}`
  }

  /** The decoded frame if ready; otherwise starts decoding it. `null` means not ready, `false` failed. */
  get(url: string, maxW: number, maxH: number): Frame | null | false {
    const key = this.key(url, maxW, maxH)
    const e = this.map.get(key)
    if (e) {
      e.used = performance.now()
      if (e.failed) return false
      return e.bitmap ? { source: e.bitmap, w: e.bitmap.width, h: e.bitmap.height } : null
    }
    this.request(url, maxW, maxH)
    return null
  }

  request(url: string, maxW: number, maxH: number): void {
    const key = this.key(url, maxW, maxH)
    if (this.map.has(key)) return
    this.map.set(key, { bitmap: null, bytes: 0, used: performance.now() })
    this.queue.push({ key, url, maxW, maxH })
    this.pump()
  }

  private pump(): void {
    while (this.active < IMAGE_DECODES && this.queue.length) {
      const job = this.queue.shift()!
      if (!this.map.has(job.key)) continue
      this.active++
      void this.decode(job.url, job.maxW, job.maxH)
        .then((bitmap) => {
          const e = this.map.get(job.key)
          if (!e) return bitmap.close()
          e.bitmap = bitmap
          e.bytes = bitmap.width * bitmap.height * 4
          this.bytes += e.bytes
          this.evict()
          this.onReady()
        })
        .catch(() => {
          const e = this.map.get(job.key)
          if (e) e.failed = true
          this.onReady()
        })
        .finally(() => {
          this.active--
          this.pump()
        })
    }
  }

  /** Decodes upright; anything much larger than needed is scaled down so it costs less memory. */
  private async decode(url: string, maxW: number, maxH: number): Promise<ImageBitmap> {
    const res = await fetch(url)
    if (!res.ok) throw new Error(String(res.status))
    const full = await createImageBitmap(await res.blob(), { imageOrientation: 'from-image' })
    const k = Math.max(maxW / full.width, maxH / full.height)
    if (k >= 0.75) return full
    const small = await createImageBitmap(full, {
      resizeWidth: Math.max(1, Math.round(full.width * k)),
      resizeHeight: Math.max(1, Math.round(full.height * k)),
      resizeQuality: 'high'
    })
    full.close()
    return small
  }

  private evict(): void {
    if (this.bytes <= IMAGE_CACHE_BYTES && this.map.size <= IMAGE_CACHE_MAX) return
    const loaded = [...this.map.entries()].filter(([, e]) => e.bitmap || e.failed).sort((a, b) => a[1].used - b[1].used)
    for (const [key, e] of loaded) {
      if (this.bytes <= IMAGE_CACHE_BYTES * 0.8 && this.map.size <= IMAGE_CACHE_MAX * 0.8) break
      e.bitmap?.close()
      this.bytes -= e.bytes
      this.map.delete(key)
    }
  }

  /** Drops queued decodes (e.g. after a big seek); finished bitmaps stay cached. */
  cancelQueued(): void {
    for (const j of this.queue) this.map.delete(j.key)
    this.queue = []
  }

  stats(): { entries: number; bytes: number } {
    return { entries: this.map.size, bytes: this.bytes }
  }

  clear(): void {
    for (const e of this.map.values()) e.bitmap?.close()
    this.map.clear()
    this.queue = []
    this.bytes = 0
  }
}

interface Deck {
  el: HTMLVideoElement
  url: string | null
  /** Clip this element is prepared for, so back-to-back clips of the same file stay distinct. */
  clip: string | null
  target: number | null
}

export interface VideoWant {
  clip: string
  url: string
  /** Media time to seek to for the frame on screen. */
  time: number
  /** Continuous media time the clock is at (for the sync statistics). */
  now?: number
  /** Loop length of the media (its natural duration), when it repeats within the clip. */
  period?: number
  /** The clip's speed, direction or freeze remaps time (K4): the element is seeked to each frame, never played natively. */
  mapped?: boolean
}

/** Largest drift seen while playing (seconds), corrective seeks, and how many samples were taken. */
export interface SyncStats {
  max: number
  seeks: number
  samples: number
}

/**
 * Two video elements per panel: the clip on screen and the next one, preloaded and parked on its
 * first frame. The element count is fixed by the panel count, not by the number of library items.
 */
/** Above this many panels, panels don't preload their next clip (one video element each). */
const PRELOAD_PANELS = 16

export class VideoPool {
  private decks: (Deck[] | undefined)[] = []
  private preload = true
  private single: boolean
  private onFrame: () => void
  readonly stats: SyncStats = { max: 0, seeks: 0, samples: 0 }
  /** Playback speed of the preview clock (set by the engine). */
  rate = 1
  /** Direction of the preview clock. Backwards the elements never play: each is seeked to the frame on screen (one seek in flight, frames dropped when behind). */
  dir: 1 | -1 = 1

  /** `single`: one element per slot, never a preloading second one (the background pool). */
  constructor(onFrame: () => void, opts: { single?: boolean } = {}) {
    this.onFrame = onFrame
    this.single = !!opts.single
    if (this.single) this.preload = false
  }

  private make(): Deck {
    const el = document.createElement('video')
    el.muted = true
    el.playsInline = true
    el.preload = 'auto'
    el.crossOrigin = 'anonymous'
    el.disablePictureInPicture = true
    const d: Deck = { el, url: null, clip: null, target: null }
    el.addEventListener('seeked', () => {
      if (d.target !== null && Math.abs(el.currentTime - d.target) > 0.002) el.currentTime = d.target
      else d.target = null
      this.onFrame()
    })
    // A seek requested before the metadata loaded only set the start position, with no `seeked` event.
    el.addEventListener('loadedmetadata', () => {
      if (d.target !== null) el.currentTime = d.target
    })
    el.addEventListener('loadeddata', () => this.onFrame())
    return d
  }

  /**
   * Panels the montage can show at once. Elements are created when a panel first shows a video;
   * with many panels each gets one element (no preloading of its next clip) to bound the count.
   */
  setPanels(n: number): void {
    const preload = !this.single && n <= PRELOAD_PANELS
    if (preload !== this.preload) {
      this.preload = preload
      for (const pair of this.decks) while (pair && pair.length > (preload ? 2 : 1)) this.unload(pair.pop()!)
    }
    while (this.decks.length > n) for (const d of this.decks.pop() ?? []) this.unload(d)
  }

  private decksFor(p: number): Deck[] {
    let pair = this.decks[p]
    if (!pair) {
      while (this.decks.length <= p) this.decks.push(undefined)
      pair = this.decks[p] = this.preload ? [this.make(), this.make()] : [this.make()]
    }
    return pair
  }

  private unload(d: Deck): void {
    d.el.pause()
    d.el.removeAttribute('src')
    d.el.load()
    d.url = null
    d.clip = null
    d.target = null
  }

  private seek(d: Deck, t: number): void {
    if (d.el.seeking || d.el.readyState === 0) {
      d.target = t
      return
    }
    d.target = t
    d.el.currentTime = t
  }

  /**
   * Positions panel `p`'s element for `want` and preloads `next`. Returns the frame to draw and
   * whether it is the exact frame (false while loading or seeking).
   */
  frame(p: number, want: VideoWant, next: VideoWant | null, playing: boolean, holding: boolean, fps: number): { frame: Frame | null; exact: boolean } {
    const [a, b] = this.decksFor(p)
    // Clip ids repeat across projects and regenerations, so a deck only matches with the same file too.
    const holds = (d: Deck | undefined, w: VideoWant | null): boolean => !!d && !!w && d.clip === w.clip && d.url === w.url
    let cur = holds(a, want) ? a : holds(b, want) ? b! : null
    if (!cur) {
      // Reuse the element that isn't holding the next clip.
      cur = b && holds(a, next) ? b : a
      cur.clip = want.clip
      if (cur.url !== want.url) {
        cur.url = want.url
        cur.el.src = want.url
      }
      this.seek(cur, want.time)
    }
    const other = cur === a ? b : a
    if (other) {
      if (next && !holds(other, next)) {
        other.clip = next.clip
        if (other.url !== next.url) {
          other.url = next.url
          other.el.src = next.url
        }
        this.seek(other, next.time)
      }
      if (!other.el.paused) other.el.pause()
    }

    const el = cur.el
    const tol = frameSeconds(1, fps)
    // While playing, times compare across a loop's wrap (the element at 5.99 s and the clock just
    // past 0 are close); a paused frame must be the exact one.
    const P = playing ? (want.period ?? 0) : 0
    const wrap = (d: number): number => (P > 0 ? d - P * Math.round(d / P) : d)
    const drift = wrap(el.currentTime - want.time)
    // Above MAX_NATIVE_RATE the element does not play: it is paused and seeked to each frame like a scrub.
    if (playing && !holding && !want.mapped && this.dir > 0 && this.rate <= MAX_NATIVE_RATE) {
      if (el.playbackRate !== this.rate) el.playbackRate = this.rate
      if (el.loop !== P > 0) el.loop = P > 0
      if (want.now !== undefined && !el.paused && !el.seeking && cur.target === null) {
        this.stats.samples++
        this.stats.max = Math.max(this.stats.max, Math.abs(wrap(el.currentTime - want.now)))
      }
      if (!el.seeking && Math.abs(drift) > tol) {
        this.stats.seeks++
        this.seek(cur, want.time)
      }
      if (el.paused && !el.seeking) void el.play().catch(() => {})
    } else {
      if (!el.paused) el.pause()
      if (!el.seeking && Math.abs(drift) > frameSeconds(0.5, fps) && cur.target === null) this.seek(cur, want.time)
    }
    const has = el.readyState >= 2 && el.videoWidth > 0
    const exact = has && !el.seeking && cur.target === null && Math.abs(drift) <= tol
    return { frame: has ? { source: el, w: el.videoWidth, h: el.videoHeight } : null, exact }
  }

  /**
   * The parked frame of the clip `frame()` was given as `next` for panel `p` (the other picture of
   * a transition, standing still). Without a second element (many panels) there is none.
   */
  still(p: number, want: VideoWant, fps: number): { frame: Frame | null; exact: boolean } {
    const d = (this.decks[p] ?? []).find((x) => x.clip === want.clip && x.url === want.url)
    if (!d) return { frame: null, exact: !this.preload }
    const el = d.el
    if (!el.paused) el.pause()
    const drift = el.currentTime - want.time
    if (!el.seeking && Math.abs(drift) > frameSeconds(0.5, fps) && d.target === null) this.seek(d, want.time)
    const has = el.readyState >= 2 && el.videoWidth > 0
    return { frame: has ? { source: el, w: el.videoWidth, h: el.videoHeight } : null, exact: has && !el.seeking && d.target === null && Math.abs(drift) <= frameSeconds(1, fps) }
  }

  /** Panel `p` shows no video now: park its elements (keeping them loaded for a quick return). */
  idle(p: number): void {
    for (const d of this.decks[p] ?? []) if (!d.el.paused) d.el.pause()
  }

  /** Panels `n` and up aren't in the current scene. */
  idleFrom(n: number): void {
    for (let p = n; p < this.decks.length; p++) this.idle(p)
  }

  pauseAll(): void {
    for (const pair of this.decks) for (const d of pair ?? []) if (!d.el.paused) d.el.pause()
  }

  count(): number {
    return this.decks.reduce((n, pair) => n + (pair?.length ?? 0), 0)
  }

  destroy(): void {
    for (const pair of this.decks) for (const d of pair ?? []) this.unload(d)
    this.decks = []
  }
}
