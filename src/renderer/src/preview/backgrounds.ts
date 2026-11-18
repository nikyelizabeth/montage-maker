import { areaPx } from '../../../shared/montage/bgAreas'
import { MAX_BG_LAYERS } from '../../../shared/montage/bgLayers'
import {
  bgCoversScene,
  bgFrameAt,
  bgVideoTime,
  coverage,
  itemsCoverScene,
  pausesWhenCovered,
  sceneBaseColor,
  showsThrough,
  singleColorBackground,
  type BgItem
} from '../../../shared/montage/background'
import { parseResolution } from '../../../shared/montage/layouts'
import type { OverlayPreset, Scene } from '../../../shared/montage/model'
import { shownAlpha } from '../../../shared/montage/panelOpacity'
import { drawPreset, presetKey, presetPhase } from '../../../shared/montage/overlayPresets'
import { barBlurRadius, sceneFrames } from '../../../shared/montage/resolve'
import { frameSeconds } from '../../../shared/transport'
import type { Join, Mix } from '../../../shared/montage/transitions'
import type { ShapedKind } from '../../../shared/montage/txmath'
import type { MediaItem, Project } from '../../../shared/types'
import { blurSigma, COMPOSITE, cssFilter, filterFrame, paint, type Backdrop, type PanelPaint } from './compositor'
import { VideoPool, type Frame, type ImageCache, type VideoWant } from './decoders'
import { transitionGL } from './transitiongl'

/** Most layers a scope stacks (`MAX_BG_LAYERS`). */
const MAX_LAYERS = MAX_BG_LAYERS
/** Video elements for backgrounds: per layer, the item on screen and the next one (or the other side of a transition). */
const SLOTS = 2 * MAX_LAYERS
/** The items of layer `L` of a resolved scene (layer 0 of a plain background is `bg`). */
const layerItems = (s: Scene, L: number): BgItem[] => (s.bgLayers ? (s.bgLayers[L]?.items ?? []) : L === 0 ? (s.bg ?? []) : [])
/** Seconds before panels stop covering the background that its video is parked at the right time again. */
const PREROLL = 0.5

export interface BackdropHost {
  scale(): number
  /** Size of the preview canvas (canvas pixels). */
  size(): [number, number]
  images: ImageCache
  /** Where a file's picture comes from: a photo directly, else its proxy (undefined: not ready yet; false: failed). */
  url(m: MediaItem): string | false | undefined
  ask(m: MediaItem): void
}

interface Run {
  slot: number
  key: string
  /** First item of the next background video (to preload). */
  next: BgItem | null
}

const durationOf = (m: MediaItem): number | null => (m.naturalDuration && m.naturalDuration > 0 ? m.naturalDuration : null)

/**
 * Backgrounds in the live preview (D2 backgrounds plan §3): draws a scene's background items as one
 * canvas-sized picture for `paint`'s `Backdrop`, with the export's framing, filters, overlay
 * presets and transitions between items. Videos play on their own two elements (never the panels'),
 * from proxies only; while panels cover the whole picture the video is paused and parked again
 * shortly before it shows (the picture is the same either way).
 */
export class BackgroundPainter {
  private host: BackdropHost
  private videos: VideoPool
  private project: Project | null = null
  private files = new Map<string, MediaItem>()
  private clipMedia = new Map<string, MediaItem>()
  private runMap = new Map<BgItem, Run>()
  private runsFrom: unknown[] = []
  private covers = new WeakMap<Scene, [number, number][]>()
  private coversFrom: unknown[] = []
  private canvases: CanvasRenderingContext2D[] = []
  private presets = new Map<string, { c: OffscreenCanvas; key: string }>()
  /** Clip id each slot serves during the frame being drawn. */
  private claims: (string | null)[] = []
  /** Latest item of each layer drawn in the scene on screen (its next video is preloaded). */
  private currents: (BgItem | null)[] = []

  constructor(host: BackdropHost, onFrame: () => void) {
    this.host = host
    this.videos = new VideoPool(onFrame, { single: true })
    this.videos.setPanels(SLOTS)
  }

  setProject(p: Project): void {
    if (this.project?.layerMedia !== p.layerMedia) this.files = new Map((p.layerMedia ?? []).map((m) => [m.id, m]))
    if (this.project?.media !== p.media) this.clipMedia = new Map(p.media.map((m) => [m.id, m]))
    this.project = p
  }

  /** The file an item shows (null: a colour, an unknown id or a missing file, which show a colour). */
  private fileOf(it: BgItem): MediaItem | null {
    const m = it.source?.kind === 'media' ? this.files.get(it.source.sourceId) : undefined
    return m && !m.missing ? m : null
  }

  /** Every file the backgrounds show (for proxy requests). */
  usedFiles(): MediaItem[] {
    const out = new Map<string, MediaItem>()
    for (const s of this.project?.arrangement.scenes ?? [])
      for (const it of s.bgLayers ? s.bgLayers.flatMap((l) => l.items) : (s.bg ?? [])) {
        const m = this.fileOf(it)
        if (m) out.set(m.id, m)
      }
    return [...out.values()]
  }

  /**
   * Background videos in montage order, each continuous stretch of one file (an item continuing
   * across a cut is one stretch) on alternate elements, so the next one can be parked meanwhile.
   */
  private runs(): Map<BgItem, Run> {
    const p = this.project!
    const from = [p.arrangement, p.layerMedia]
    if (from.every((v, i) => v === this.runsFrom[i])) return this.runMap
    this.runsFrom = from
    const map = new Map<BgItem, Run>()
    // Each layer of a stacked background has its own pair of elements (layer L: slots 2L and 2L+1).
    for (let L = 0; L < MAX_LAYERS; L++) {
      const list: { it: BgItem; key: string; slot: number }[] = []
      let run = -1
      let last = ''
      for (const s of p.arrangement.scenes)
        for (const it of layerItems(s, L)) {
          const m = this.fileOf(it)
          if (!m || m.kind === 'image') continue
          const key = `bg:${L}:${m.id}:${it.u0}`
          if (key !== last) {
            run++
            last = key
          }
          list.push({ it, key, slot: 2 * L + (run % 2) })
        }
      let next: BgItem | null = null
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i]
        const after = list[i + 1]
        if (after && after.key !== e.key) next = after.it
        map.set(e.it, { slot: e.slot, key: e.key, next })
      }
    }
    this.runMap = map
    return map
  }

  private coverageOf(scene: Scene): [number, number][] {
    const p = this.project!
    const from = [p.render, p.panels, p.media]
    if (from.some((v, i) => v !== this.coversFrom[i])) {
      this.coversFrom = from
      this.covers = new WeakMap()
    }
    let c = this.covers.get(scene)
    if (!c) {
      c = coverage(scene, { render: p.render, panels: p.panels, media: this.clipMedia, showThrough: showsThrough(scene, p.render.effects?.background) })
      this.covers.set(scene, c)
    }
    return c
  }

  /** Starts a frame: no element is serving anything yet. */
  begin(): void {
    this.claims = new Array<string | null>(SLOTS).fill(null)
    this.currents = []
  }

  /** Ends a frame: parks the next background video of each layer on a free element, pauses the elements not used. */
  end(): void {
    for (const cur of this.currents) {
      const next = cur ? this.runs().get(cur)?.next : null
      if (next) this.park(next, next.f0)
    }
    for (let s = 0; s < SLOTS; s++) if (this.claims[s] === null) this.videos.idle(s)
  }

  /** An element for `clip`, preferably `slot`; null when both of its layer's elements serve other pictures this frame. */
  private claim(clip: string, slot: number): number | null {
    for (const s of [slot, slot ^ 1]) {
      if (this.claims[s] === null || this.claims[s] === clip) {
        this.claims[s] = clip
        return s
      }
    }
    return null
  }

  /** The video element of an item positioned for output frame `F`, or null (photo, colour, trimmed, no element free). */
  private video(it: BgItem, F: number, frac: number, playing: boolean): { r: { frame: Frame | null; exact: boolean } } | null {
    const m = this.fileOf(it)
    if (!m || m.kind === 'image') return null
    const url = this.host.url(m)
    if (url === undefined) this.host.ask(m)
    if (!url) return null
    const fps = this.project!.render.fps
    const dur = durationOf(m)
    const vt = bgVideoTime(it, F, fps, dur)
    if (!vt) return null
    const run = this.runs().get(it)
    const key = run?.key ?? `bg:${m.id}:${it.u0}`
    // The same stretch of video on both sides of a scene transition: the standing side takes the other element.
    const clip = this.claims.includes(key) ? `${key}:still` : key
    const slot = this.claim(clip, run?.slot ?? 0)
    if (slot === null) return null
    const want: VideoWant = {
      clip,
      url,
      time: vt.time,
      now: playing ? vt.time - frameSeconds(0.5, fps) + frameSeconds(frac, fps) : undefined,
      period: it.end === 'loop' ? (dur ?? undefined) : undefined
    }
    return { r: this.videos.frame(slot, want, null, playing, vt.still || !playing, fps) }
  }

  /** Puts an item's video on its element at frame `F`, paused (preload and preroll). */
  private park(it: BgItem, F: number): void {
    this.video(it, F, 0, false)
  }

  /** Canvas `i`: the preview's size, or (areas) `px` canvas pixels. */
  private canvas(i: number, px?: [number, number]): CanvasRenderingContext2D {
    let g = this.canvases[i]
    if (!g) g = this.canvases[i] = document.createElement('canvas').getContext('2d', { alpha: false })!
    const [w, h] = px ?? this.host.size()
    if (g.canvas.width !== w || g.canvas.height !== h) {
      g.canvas.width = w
      g.canvas.height = h
    }
    return g
  }

  /**
   * What lies behind a scene's panels at output frame `F`. `side` keeps the two scenes of a scene
   * transition on their own canvases; `solo` (the only scene on screen) allows pausing while covered.
   */
  backdrop(scene: Scene, F: number, frac: number, playing: boolean, side: 0 | 1, solo: boolean): { backdrop: string | Backdrop; exact: boolean } {
    const p = this.project!
    const fps = p.render.fps
    const base = sceneBaseColor(scene, p.render.background)
    const items = scene.bg
    // Stacked or see-through layers (those the export makes a picture of, `planStack`).
    const stack = scene.bgLayers?.filter((l) => itemsCoverScene(l.items, scene, fps))
    // Exactly when the export makes a background segment (`planBackground`).
    if (scene.bgLayers ? !stack?.length : !items?.length || singleColorBackground(scene) || !bgCoversScene(scene, fps)) return { backdrop: base, exact: true }
    const rule = p.render.effects?.background
    const { f0: S0, f1: S1 } = sceneFrames(scene, fps)
    if (!stack && solo && pausesWhenCovered(scene, rule)) {
      const local = F - S0
      const range = this.coverageOf(scene).find(([a, b]) => local >= a && local < b)
      if (range) {
        this.currents[0] = bgFrameAt(items!, F, fps)?.a ?? null
        const at = S0 + range[1]
        if (at < S1 && frameSeconds(range[1] - local, fps) <= PREROLL) {
          const fr = bgFrameAt(items!, at, fps)
          if (fr) for (const it of fr.b ? [fr.a, fr.b] : [fr.a]) this.park(it, at)
        }
        // Panels hide all of it: nothing to draw.
        return { backdrop: base, exact: true }
      }
    }
    const through = showsThrough(scene, rule)
    if (!stack) {
      const one = this.drawItems(items!, 0, side, F, frac, playing, base)
      return { backdrop: { color: base, picture: one.g.canvas, through }, exact: one.exact }
    }
    // Layers bottom-up over the base colour: each at its opacity and blend (the export's `stackJob`).
    const out = this.canvas(MAX_LAYERS * 4 + side)
    paint(out, this.host.scale(), base, [])
    let exact = true
    const scale = this.host.scale()
    const [FW, FH] = parseResolution(p.render.resolution)
    stack.forEach((l, i) => {
      // An area layer is drawn at the size of its area (the export's piece) and laid at its place.
      const px = l.area ? areaPx(l.area, FW, FH) : null
      const one = this.drawItems(l.items, i, side, F, frac, playing, base, px ? [px.w, px.h] : undefined)
      exact = one.exact && exact
      out.save()
      out.setTransform(1, 0, 0, 1, 0, 0)
      out.globalCompositeOperation = COMPOSITE[l.blend]
      out.globalAlpha = shownAlpha(l.opacity)
      if (px) {
        // Mixed with just that part of what lies under it.
        out.beginPath()
        out.rect(Math.round(px.x * scale), Math.round(px.y * scale), Math.round(px.w * scale), Math.round(px.h * scale))
        out.clip()
        out.drawImage(one.g.canvas, Math.round(px.x * scale), Math.round(px.y * scale), Math.round(px.w * scale), Math.round(px.h * scale))
      } else out.drawImage(one.g.canvas, 0, 0)
      out.restore()
    })
    return { backdrop: { color: base, picture: out.canvas, through }, exact }
  }

  /** One layer's items at frame `F` on its own canvas (two mixed by a transition); layer `L` has its own video elements. */
  private drawItems(items: BgItem[], L: number, side: 0 | 1, F: number, frac: number, playing: boolean, base: string, box?: [number, number]): { g: CanvasRenderingContext2D; exact: boolean } {
    const fr = bgFrameAt(items, F, this.project!.render.fps)!
    const scale = this.host.scale()
    // Area layers have canvases of their own (past the full-frame ones), the size of the area.
    const at = (k: number): CanvasRenderingContext2D => (box ? this.canvas(MAX_LAYERS * 8 + k, [Math.max(1, Math.round(box[0] * scale)), Math.max(1, Math.round(box[1] * scale))]) : this.canvas(k))
    const ga = at((side * MAX_LAYERS + L) * 2)
    let exact = this.drawItem(ga, fr.a, F, frac, playing, base, box)
    if (fr.b && fr.mix && fr.join) {
      const gb = at((side * MAX_LAYERS + L) * 2 + 1)
      // The incoming item holds its first picture until its start; the outgoing one plays on.
      exact = this.drawItem(gb, fr.b, F, frac, playing && F >= fr.b.f0, base, box) && exact
      this.mix(ga, gb, fr.mix, fr.join, box)
    }
    if (side === 0) this.currents[L] = fr.b ?? fr.a
    return { g: ga, exact }
  }

  /** One item on its own canvas, as the export's piece: framing, its filters, then its overlay presets. */
  private drawItem(g: CanvasRenderingContext2D, it: BgItem, F: number, frac: number, playing: boolean, base: string, box?: [number, number]): boolean {
    const p = this.project!
    const [W, H] = box ?? parseResolution(p.render.resolution)
    const scale = this.host.scale()
    const m = this.fileOf(it)
    let exact = true
    if (!m) {
      // A colour item is the picture (its filters apply); the base colour is not.
      const color = it.source?.kind === 'color' ? it.source.color : base
      paint(g, scale, color, [])
      if (it.source?.kind === 'color' && it.look.length) filterFrame(g, it.look, W, H)
    } else {
      let frame: Frame | null = null
      if (m.kind === 'image') {
        const url = this.host.url(m)
        if (url === undefined) this.host.ask(m)
        if (url) {
          const f = this.host.images.get(url, W * scale, H * scale)
          if (f === null) exact = false
          frame = f || null
        }
      } else {
        const v = this.video(it, F, frac, playing)
        if (v) {
          frame = v.r.frame
          exact = v.r.exact
        }
      }
      const pp: PanelPaint = {
        rect: { x: 0, y: 0, w: W, h: H },
        flip: 'none',
        frame,
        filter: cssFilter(it.look),
        steps: it.look,
        fit: it.fit === 'fill' ? 'cover' : 'contain',
        ...(it.fit === 'stretch' ? { stretch: true } : {}),
        focusX: it.focusX,
        focusY: it.focusY,
        blur: it.fit === 'blur' ? blurSigma(barBlurRadius(W, H)) : 0
      }
      // Bars of `fit`, a photo still loading, a video being prepared and a trimmed end show the base colour.
      paint(g, scale, base, frame ? [pp] : [])
    }
    this.drawOverlays(g, it, F)
    return exact
  }

  /** Overlay presets of an item, whole-frame on the montage's clock (as the export lays them on the piece). */
  private drawOverlays(g: CanvasRenderingContext2D, it: BgItem, F: number): void {
    if (!it.overlays.length) return
    const fps = this.project!.render.fps
    const { width: w, height: h } = g.canvas
    it.overlays.forEach((look, i) => {
      const c = this.presetFrame(`${it.unit}:${it.f0}:${i}`, look.preset, w, h, presetPhase(look.preset, F, fps))
      const a = Math.min(1, look.opacity ?? 1)
      if (a <= 0) return
      g.save()
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.globalCompositeOperation = COMPOSITE[look.blend ?? 'normal']
      g.globalAlpha = a
      g.drawImage(c, 0, 0)
      g.restore()
    })
    if (this.presets.size > 16) this.presets.clear()
  }

  private presetFrame(id: string, p: OverlayPreset, w: number, h: number, phase: number): OffscreenCanvas {
    let e = this.presets.get(id)
    if (!e || e.c.width !== w || e.c.height !== h) this.presets.set(id, (e = { c: new OffscreenCanvas(w, h), key: '' }))
    const key = `${presetKey(p)}|${phase}`
    if (e.key !== key) {
      const g = e.c.getContext('2d')!
      g.clearRect(0, 0, w, h)
      drawPreset(g, p, w, h, phase)
      e.key = key
    }
    return e.c
  }

  /** The transition between two items, into `ga` (the export's join weights; a crossfade without WebGL2). */
  private mix(ga: CanvasRenderingContext2D, gb: CanvasRenderingContext2D, m: Mix, j: Join, box?: [number, number]): void {
    const c = ga.canvas
    ga.save()
    ga.setTransform(1, 0, 0, 1, 0, 0)
    ga.filter = 'none'
    if (m.show === 'both') {
      ga.globalAlpha = m.w
      ga.drawImage(gb.canvas, 0, 0)
    } else if (m.show === 'shaped') {
      const [W, H] = box ?? parseResolution(this.project!.render.resolution)
      const whole = { x: 0, y: 0, w: c.width, h: c.height }
      const out = transitionGL()?.run(c, c.width, c.height, whole, gb.canvas, c.width, c.height, whole, c.width, c.height, {
        kind: j.kind as ShapedKind,
        params: j.params!,
        p: m.p,
        w: W,
        h: H,
        flip: 'none'
      })
      if (out) ga.drawImage(out.canvas, out.x, out.y, out.w, out.h, 0, 0, c.width, c.height)
      else {
        ga.globalAlpha = m.p
        ga.drawImage(gb.canvas, 0, 0)
      }
    } else {
      if (m.show === 'b') ga.drawImage(gb.canvas, 0, 0)
      ga.globalAlpha = Math.min(1, m.veil)
      ga.fillStyle = j.color
      ga.fillRect(0, 0, c.width, c.height)
    }
    ga.restore()
  }

  /** Video elements in use (diagnostics). */
  count(): number {
    return this.videos.count()
  }

  pause(): void {
    this.videos.pauseAll()
  }

  /** Speed and direction of the preview clock (backwards the backdrop videos are seeked, never played). */
  setTransport(rate: number, dir: 1 | -1): void {
    this.videos.rate = rate
    this.videos.dir = dir
  }

  /** Drops every element and drawn preset (protected media locked, or the preview closing). */
  destroy(): void {
    this.videos.destroy()
    this.presets.clear()
    this.runsFrom = []
  }
}
