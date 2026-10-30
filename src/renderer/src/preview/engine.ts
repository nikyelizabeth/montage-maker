import { gutterPx, panelRects, parseResolution, type PxRect } from '../../../shared/montage/layouts'
import type { Scene, ScenePanel } from '../../../shared/montage/model'
import {
  barBlurRadius,
  clipIndexAt,
  combineFlips,
  croppedSize,
  decodeTime,
  musicPlan,
  outputDuration,
  panelFrameAt,
  panelFraming,
  resolveFit,
  sceneAtFrame,
  sourcePanel
} from '../../../shared/montage/resolve'
import type { MediaItem, Project, ProxyRequest } from '../../../shared/types'
import { mediaUrl } from '../util'
import { Clock } from './clock'
import { MusicPlayer } from './audio'
import { blurSigma, cssFilter, paint, type PanelPaint } from './compositor'
import { ImageCache, VideoPool, type SyncStats, type VideoWant } from './decoders'

export type PreviewScale = 1 | 0.5 | 0.25

export interface PreviewState {
  time: number
  duration: number
  fps: number
  playing: boolean
  /** The picture or music is waiting for data (shown as "Buffering…"). */
  buffering: boolean
  /** Proxies for the videos, GIFs and HEIC/TIFF photos the montage uses. */
  preparing: { ready: number; total: number; failed: number }
}

const PROXY_IMAGE_EXTS = ['.heic', '.heif', '.tif', '.tiff']
const ext = (p: string): string => p.slice(p.lastIndexOf('.')).toLowerCase()
const needsProxy = (m: MediaItem): boolean => m.kind !== 'image' || PROXY_IMAGE_EXTS.includes(ext(m.path))

/** Seconds of upcoming clips whose proxies are requested ahead (interactive priority). */
const LOOKAHEAD = 8
/** How long the picture may lag during playback before the clock waits for it. */
const STALL_MS = 250

/**
 * The live preview: draws the stored arrangement on a canvas at the clock's time, using the same
 * shared frame maths (`resolve.ts`) and panel geometry (`layouts.ts`) as the export.
 */
export class PreviewEngine {
  private canvas: HTMLCanvasElement
  private g: CanvasRenderingContext2D
  private clock = new Clock()
  private music: MusicPlayer
  private images: ImageCache
  private videos: VideoPool
  private project: Project | null = null
  private items = new Map<string, MediaItem>()
  /** Panel rectangles per scene, for the current output size and gutter. */
  private sceneRects = new WeakMap<Scene, PxRect[]>()
  private geometry = ''
  private rects: PxRect[] = []
  private proxies = new Map<string, string | false>()
  private proxyPaths: string[] = []
  private asked = new Set<string>()
  private askBatch: ProxyRequest[] = []
  private scale: PreviewScale
  private raf = 0
  private dirty = true
  private exact = false
  private wantPlaying = false
  private stalled = false
  private notReadySince = 0
  private lastAhead = 0
  private lastEmit = 0
  private listeners = new Set<(s: PreviewState) => void>()
  private state: PreviewState = { time: 0, duration: 0, fps: 30, playing: false, buffering: false, preparing: { ready: 0, total: 0, failed: 0 } }
  private offProxy: () => void
  private settleWaiters: (() => void)[] = []

  constructor(canvas: HTMLCanvasElement, scale: PreviewScale) {
    this.canvas = canvas
    this.g = canvas.getContext('2d', { alpha: false })!
    this.scale = scale
    const redraw = (): void => {
      this.dirty = true
    }
    this.music = new MusicPlayer(this.clock.ctx)
    this.images = new ImageCache(redraw)
    this.videos = new VideoPool(redraw)
    this.offProxy = window.api.preview.onProxy((r) => {
      if (!this.proxyPaths.includes(r.path) && !this.asked.has(r.path)) return
      this.proxies.set(r.path, 'file' in r ? mediaUrl(r.file) : false)
      this.dirty = true
      this.updatePreparing()
    })
    this.raf = requestAnimationFrame(this.loop)
  }

  setProject(p: Project): void {
    const prev = this.project
    this.project = p
    if (prev?.media !== p.media) this.items = new Map(p.media.map((m) => [m.id, m]))
    const geometry = `${p.render.resolution}|${p.render.gutter ?? 0}`
    if (geometry !== this.geometry) {
      this.geometry = geometry
      this.sceneRects = new WeakMap()
    }
    const scene = p.arrangement.scenes[0]
    this.rects = scene ? this.rectsFor(scene) : []
    this.videos.setPanels(Math.max(0, ...p.arrangement.scenes.map((s) => s.panels.length)))
    this.resize()
    const duration = outputDuration(p.arrangement, p.render.fps)
    this.clock.duration = duration
    if (this.clock.now() > duration) this.clock.seek(duration)
    const plan = musicPlan(p.audio, p.render.loopAudio, p.render.audioFadeOut, duration)
    this.music.setMusic(
      plan,
      p.audio.map((a) => (a.missing ? '' : mediaUrl(a.path)))
    )
    this.requestProxies()
    this.dirty = true
    this.emit(true)
  }

  private rectsFor(scene: Scene): PxRect[] {
    let r = this.sceneRects.get(scene)
    if (!r) {
      const s = this.project!.render
      const [W, H] = parseResolution(s.resolution)
      r = panelRects(scene.layout, W, H, gutterPx(s, W, H))
      this.sceneRects.set(scene, r)
    }
    return r
  }

  private resize(): void {
    if (!this.project) return
    const [W, H] = parseResolution(this.project.render.resolution)
    const w = Math.max(2, Math.round(W * this.scale))
    const h = Math.max(2, Math.round(H * this.scale))
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
  }

  setScale(s: PreviewScale): void {
    this.scale = s
    this.images.cancelQueued()
    this.resize()
    this.dirty = true
  }

  /** Every item the arrangement shows that needs a proxy, requested in the background. */
  private requestProxies(): void {
    const p = this.project!
    const used = new Set<string>()
    for (const scene of p.arrangement.scenes) for (const panel of scene.panels) for (const c of panel.clips) if (c.sourceId) used.add(c.sourceId)
    const reqs: ProxyRequest[] = []
    const seen = new Set<string>()
    for (const id of used) {
      const m = this.items.get(id)
      if (!m || m.missing || !needsProxy(m) || seen.has(m.path)) continue
      seen.add(m.path)
      reqs.push({ path: m.path, kind: m.kind })
    }
    const paths = reqs.map((r) => r.path)
    if (paths.join('\n') === this.proxyPaths.join('\n')) return
    this.proxyPaths = paths
    this.updatePreparing()
    if (!reqs.length) return
    void window.api.preview.proxies(reqs, 'background').then((ready) => {
      for (const [path, file] of Object.entries(ready)) if (file) this.proxies.set(path, mediaUrl(file))
      this.dirty = true
      this.updatePreparing()
    })
  }

  private ask(m: MediaItem): void {
    if (this.asked.has(m.path) || this.proxies.has(m.path)) return
    this.asked.add(m.path)
    this.askBatch.push({ path: m.path, kind: m.kind })
    if (this.askBatch.length === 1) {
      queueMicrotask(() => {
        const batch = this.askBatch
        this.askBatch = []
        void window.api.preview.proxies(batch, 'interactive').then((ready) => {
          for (const [path, file] of Object.entries(ready)) if (file) this.proxies.set(path, mediaUrl(file))
          this.dirty = true
          this.updatePreparing()
        })
      })
    }
  }

  private updatePreparing(): void {
    let ready = 0
    let failed = 0
    for (const p of this.proxyPaths) {
      const v = this.proxies.get(p)
      if (v) ready++
      else if (v === false) failed++
    }
    this.state = { ...this.state, preparing: { ready, total: this.proxyPaths.length, failed } }
    this.emit(true)
  }

  // ---- Transport ----

  async play(): Promise<void> {
    if (!this.project) return
    this.wantPlaying = true
    if (this.clock.now() >= this.clock.duration - 1e-6) this.clock.seek(0)
    await this.clock.play()
    this.dirty = true
    this.emit(true)
  }

  pause(): void {
    this.wantPlaying = false
    this.stalled = false
    this.clock.pause()
    this.videos.pauseAll()
    this.music.pause()
    this.dirty = true
    this.emit(true)
  }

  toggle(): void {
    if (this.wantPlaying) this.pause()
    else void this.play()
  }

  seek(t: number): void {
    this.clock.seek(t)
    this.images.cancelQueued()
    this.dirty = true
    this.emit(true)
  }

  /** Moves whole frames from the current one (and pauses). */
  step(frames: number): void {
    if (this.wantPlaying) this.pause()
    const fps = this.project?.render.fps ?? 30
    const n = Math.floor(this.clock.now() * fps + 1e-6) + frames
    this.seek(Math.max(0, Math.min(n, Math.round(this.clock.duration * fps) - 1)) / fps)
  }

  getState(): PreviewState {
    return this.state
  }

  /** The clock's time right now (state updates are throttled). */
  now(): number {
    return this.clock.now()
  }

  subscribe(cb: (s: PreviewState) => void): () => void {
    this.listeners.add(cb)
    cb(this.state)
    return () => this.listeners.delete(cb)
  }

  /** Resolves once the frame on screen is exactly the one for the current time (tests and capture). */
  settled(timeoutMs = 10000): Promise<boolean> {
    if (this.exact && !this.dirty) return Promise.resolve(true)
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => resolve(false), timeoutMs)
      this.settleWaiters.push(() => {
        window.clearTimeout(timer)
        resolve(true)
      })
    })
  }

  diagnostics(): {
    videoElements: number
    images: { entries: number; bytes: number }
    musicDrift: number | null
    time: number
    latency: number
    rects: PxRect[]
    canvas: [number, number]
    sync: { video: SyncStats; music: SyncStats }
  } {
    const t = this.clock.now()
    return {
      sync: { video: { ...this.videos.stats }, music: { ...this.music.stats } },
      videoElements: this.videos.count(),
      images: this.images.stats(),
      musicDrift: this.music.drift(t),
      time: t,
      latency: this.music.latency(),
      rects: this.rects,
      canvas: [this.canvas.width, this.canvas.height]
    }
  }

  resetSyncStats(): void {
    for (const s of [this.videos.stats, this.music.stats]) Object.assign(s, { max: 0, seeks: 0, samples: 0 })
  }

  private emit(force = false): void {
    const now = performance.now()
    if (!force && now - this.lastEmit < 100) return
    this.lastEmit = now
    this.state = {
      ...this.state,
      time: this.clock.now(),
      duration: this.clock.duration,
      fps: this.project?.render.fps ?? 30,
      playing: this.wantPlaying,
      buffering: this.notReadySince > 0 && now - this.notReadySince > 300
    }
    for (const l of this.listeners) l(this.state)
  }

  // ---- Frame loop ----

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop)
    const p = this.project
    if (!p) return
    const playing = this.clock.isPlaying
    if (!playing && !this.dirty && this.exact && !this.wantPlaying) return
    let t = this.clock.now()
    if (playing && t >= this.clock.duration) {
      this.pause()
      t = this.clock.duration
    }
    const exact = this.render(t, playing)
    const musicReady = this.music.sync(t, playing)
    const now = performance.now()
    const ready = exact && musicReady
    if (!ready) {
      if (!this.notReadySince) this.notReadySince = now
      if (playing && now - this.notReadySince > STALL_MS) {
        this.clock.pause()
        this.stalled = true
        this.videos.pauseAll()
        this.music.pause()
      }
    } else {
      this.notReadySince = 0
      if (this.stalled && this.wantPlaying) {
        this.stalled = false
        void this.clock.play()
      }
    }
    this.exact = exact
    this.dirty = false
    if (exact && !playing) {
      const w = this.settleWaiters
      this.settleWaiters = []
      w.forEach((f) => f())
    }
    if (now - this.lastAhead > 400) {
      this.lastAhead = now
      this.lookAhead(t)
    }
    this.emit(!ready !== this.state.buffering)
  }

  private laneFrameTime(panel: ScenePanel, local: number, fps: number): number {
    return (Math.round(panel.offset * fps) + Math.floor(local * fps + 1e-6)) / fps
  }

  /** Draws time `t`; returns true when every panel shows its exact frame. */
  private render(t: number, playing: boolean): boolean {
    const p = this.project!
    const fps = p.render.fps
    const frameT = Math.max(0, Math.min(t, this.clock.duration - 1 / fps))
    const background = p.render.background ?? '#000000'
    const at = sceneAtFrame(p.arrangement, Math.floor(frameT * fps + 1e-6), fps)
    if (!at) {
      paint(this.g, this.scale, background, [])
      return true
    }
    const { scene, local, index: sceneIndex } = at
    this.rects = this.rectsFor(scene)
    this.videos.idleFrom(scene.panels.length)
    let exact = true
    const panels: PanelPaint[] = scene.panels.map((panel, i) => {
      const rect = this.rects[i] ?? this.rects[0]
      const framing = panelFraming(p.render, p.panels[panel.index])
      const pf = panelFrameAt(scene, panel, local, fps, (id) => this.items.get(id))
      const paintOf = (extra: Partial<PanelPaint>, item?: MediaItem): PanelPaint => {
        const crop = item ? pf?.clip.crop : undefined
        const size = item ? croppedSize(item.width, item.height, crop) : null
        const fit = size ? resolveFit(framing.fit, size.w, size.h, rect.w, rect.h) : 'contain'
        const blur = p.render.letterbox === 'blur' && fit === 'contain' ? blurSigma(barBlurRadius(rect.w, rect.h)) : 0
        // The export flips the clip inside its cell, then the panel's cell: together, one combined flip.
        const flip = item ? combineFlips(panel.flip, pf?.clip.flip ?? 'none') : panel.flip
        return { rect, flip, frame: null, filter: 'none', fit, focusX: framing.focusX, focusY: framing.focusY, blur, crop, ...extra }
      }
      const item = pf?.clip.sourceId ? this.items.get(pf.clip.sourceId) : undefined
      if (!pf || !item || item.missing) {
        this.videos.idle(i)
        return paintOf({})
      }
      const filter = cssFilter([item.filter === 'inherit' ? 'none' : item.filter, pf.clip.filter])
      if (item.kind === 'image') {
        this.videos.idle(i)
        const url = needsProxy(item) ? this.proxies.get(item.path) : mediaUrl(item.path)
        if (url === false) return paintOf({ label: "Can't preview this photo" })
        if (!url) {
          this.ask(item)
          return paintOf({ label: 'Preparing preview…' })
        }
        const f = this.images.get(url, rect.w * this.scale, rect.h * this.scale)
        if (f === false) return paintOf({ label: "Can't preview this photo" })
        if (!f) exact = false
        return paintOf({ frame: f || null, filter }, item)
      }
      const url = this.proxies.get(item.path)
      if (!url) {
        this.videos.idle(i)
        if (url === undefined) this.ask(item)
        // Waiting for a proxy doesn't hold playback up; the panel says so instead.
        return paintOf({ label: url === false ? "Can't preview this file" : 'Preparing preview…' })
      }
      const frac = local * fps - Math.floor(local * fps + 1e-6)
      const want: VideoWant = {
        clip: pf.clip.id,
        url,
        time: pf.sourceTime,
        now: playing ? pf.sourceTime - 0.5 / fps + frac / fps : undefined,
        period: item.naturalDuration ?? undefined
      }
      const r = this.videos.frame(i, want, this.nextVideo(sceneIndex, panel, pf.clipIndex), playing, pf.holding, fps)
      if (!r.exact) exact = false
      return paintOf({ frame: r.frame, filter }, item)
    })
    paint(this.g, this.scale, background, panels)
    return exact
  }

  /** The clip this panel plays next: later in its lane, or first in the same panel of the next scene. */
  private nextVideo(sceneIndex: number, panel: ScenePanel, clipIndex: number): VideoWant | null {
    const a = this.project!.arrangement
    const scene = a.scenes[sceneIndex]
    let c = sourcePanel(scene, panel).clips[clipIndex + 1]
    if (!c) {
      const after = a.scenes[sceneIndex + 1]
      const p = after?.panels[scene.panels.indexOf(panel)]
      c = p ? sourcePanel(after, p).clips[0] : undefined!
    }
    const m = c?.sourceId ? this.items.get(c.sourceId) : undefined
    if (!c || !m || m.kind === 'image' || m.missing) return null
    const url = this.proxies.get(m.path)
    return url ? { clip: c.id, url, time: decodeTime(0, this.project!.render.fps, m.naturalDuration, c.in ?? 0) } : null
  }

  /** Requests proxies and decodes photos for the next few seconds of every panel, into the next scene too. */
  private lookAhead(t: number): void {
    const p = this.project!
    const fps = p.render.fps
    const at = sceneAtFrame(p.arrangement, Math.floor(t * fps + 1e-6), fps)
    if (!at) return
    const visit = (scene: Scene, from: number, until: number): void => {
      const rects = this.rectsFor(scene)
      scene.panels.forEach((panel, i) => {
        const lane = sourcePanel(scene, panel)
        const laneT = this.laneFrameTime(panel, from, fps)
        let k = Math.max(0, clipIndexAt(lane.clips, laneT))
        let photos = 0
        for (; k < lane.clips.length && lane.clips[k].start < laneT + until; k++) {
          const m = lane.clips[k].sourceId ? this.items.get(lane.clips[k].sourceId!) : undefined
          if (!m || m.missing) continue
          if (needsProxy(m) && !this.proxies.get(m.path)) this.ask(m)
          if (m.kind === 'image' && photos < 4) {
            const url = needsProxy(m) ? this.proxies.get(m.path) : mediaUrl(m.path)
            const r = rects[i] ?? rects[0]
            if (url) this.images.request(url, r.w * this.scale, r.h * this.scale)
            photos++
          }
        }
      })
    }
    visit(at.scene, at.local, LOOKAHEAD)
    const left = at.scene.duration - at.local
    const after = p.arrangement.scenes[at.index + 1]
    if (after && left < LOOKAHEAD) visit(after, 0, LOOKAHEAD - left)
  }

  destroy(): void {
    cancelAnimationFrame(this.raf)
    this.offProxy()
    this.videos.destroy()
    this.images.clear()
    this.music.destroy()
    this.clock.close()
    this.listeners.clear()
  }
}
