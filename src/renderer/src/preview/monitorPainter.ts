import { effectiveArrangement } from '../../../shared/montage/effects'
import { flattenCompounds } from '../../../shared/oplayer/compound'
import type { FilterStep } from '../../../shared/montage/effects'
import { gutterPx, panelRects, parseResolution } from '../../../shared/montage/layouts'
import { anyPictureSolo, panelPictureShown } from '../../../shared/montage/trackState'
import { barBlurRadius, combineFlips, croppedSize, panelFrameAt, panelFraming, resolveFit } from '../../../shared/montage/resolve'
import type { MonitorMedia } from '../../../shared/monitors'
import type { MediaItem, Project } from '../../../shared/types'
import { blurSigma, cssFilter, paint, type PanelPaint } from './compositor'
import { visualAt, visualKeyframes } from '../../../shared/montage/kfVisual'
import { ImageCache, VideoPool } from './decoders'
import { frameSeconds } from '../../../shared/transport'

export type MonitorQuality = 1 | 0.5 | 0.25

export interface MonitorPaint {
  /** The frame on screen is the exact one (otherwise paint again soon). */
  exact: boolean
  /** Something the viewer should know (outside the scene, hidden panel, media not shown). */
  note: string | null
}

/**
 * The picture of one panel for a monitor window (D3.5, "Panel content" mode): the panel's clip at the editor's time,
 * framed and flipped as in the preview, with the clip's looks (filters). It does not draw transitions, texts, overlay
 * layers or the scene's whole-picture looks; that is why the monitor labels it "Panel content". It reuses the preview's
 * image cache, video pool and compositor, but none of its clock or audio: a monitor has no sound at all (the video
 * elements are muted) and only decodes the clips of its own panel. Media comes from the editor (`MonitorMedia`).
 */
export class MonitorPainter {
  private readonly g: CanvasRenderingContext2D
  private readonly images: ImageCache
  private readonly videos: VideoPool
  /** Which clip's frame is on the canvas now. */
  private shown = ''
  private raw: Project | null = null
  private eff: Project | null = null
  private items = new Map<string, MediaItem>()

  private readonly canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, onChange: () => void) {
    this.canvas = canvas
    this.g = canvas.getContext('2d', { alpha: false })!
    this.images = new ImageCache(onChange)
    this.videos = new VideoPool(onChange, { single: true })
    this.videos.setPanels(1)
  }

  private effective(raw: Project): Project {
    if (raw !== this.raw) {
      this.raw = raw
      this.eff = { ...raw, arrangement: effectiveArrangement(raw, flattenCompounds(raw)) }
      this.items = new Map(raw.media.map((m) => [m.id, m]))
    }
    return this.eff!
  }

  paint(raw: Project, target: { sceneIndex: number; panelIndex: number }, t: number, media: Record<string, MonitorMedia>, quality: MonitorQuality, playing = false): MonitorPaint {
    const p = this.effective(raw)
    const scene = p.arrangement.scenes[target.sceneIndex]
    const panel = scene?.panels[target.panelIndex]
    if (!scene || !panel) return { exact: true, note: null }
    const fps = p.render.fps
    const [W, H] = parseResolution(p.render.resolution)
    const rects = panelRects(scene.layout, W, H, gutterPx(p.render, W, H))
    const r = rects[target.panelIndex] ?? rects[0]
    if (!r) return { exact: true, note: null }
    const cw = Math.max(2, Math.round(r.w * quality))
    const ch = Math.max(2, Math.round(r.h * quality))
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw
      this.canvas.height = ch
    }
    const cell = { x: 0, y: 0, w: r.w, h: r.h }
    const background = p.render.background ?? '#000000' // design-check-allow: default of saved project data
    const local = Math.min(Math.max(0, t - scene.start), Math.max(0, scene.duration - frameSeconds(1, fps)))
    const outside = t < scene.start - 1e-6 || t >= scene.start + scene.duration - 1e-6
    let note = outside ? 'The playhead is outside this scene. Showing the nearest frame of it.' : null
    const empty = (label?: string): MonitorPaint => {
      this.shown = ''
      this.videos.idle(0)
      paint(this.g, quality, background, [{ rect: cell, flip: panel.flip, frame: null, filter: 'none', fit: 'contain', focusX: 0.5, focusY: 0.5, blur: 0, label }])
      return { exact: true, note }
    }
    const anySolo = anyPictureSolo(p.panels)
    if (!panelPictureShown(panel, p.panels[panel.index], anySolo)) {
      note = 'This panel is hidden, muted, or not soloed in this scene.'
      return empty()
    }
    const framing = panelFraming(p.render, p.panels[panel.index])
    const pf = panelFrameAt(scene, panel, local, fps, (id) => this.items.get(id))
    if (!pf) return empty()
    const clip = pf.clip
    const item = clip.sourceId ? this.items.get(clip.sourceId) : undefined
    if (!clip.sourceId) return empty()
    if (!item || item.missing) return empty('Missing media')
    const m = media[item.path]
    if (!m) return empty('Waiting for the main window…')
    if (!m.ok) {
      if (!m.wait) note = m.reason
      return empty(m.wait ? 'Preparing preview…' : 'Not shown here')
    }
    const size = croppedSize(item.width, item.height, clip.crop)
    const fit = resolveFit(framing.fit, size.w, size.h, cell.w, cell.h)
    const steps: FilterStep[] = [...(item.filter !== 'inherit' && item.filter !== 'none' ? [{ name: item.filter }] : []), ...(clip.look ?? [])]
    const base: PanelPaint = {
      rect: cell,
      flip: combineFlips(panel.flip, clip.flip ?? 'none'),
      frame: null,
      filter: cssFilter(steps),
      steps,
      fit,
      focusX: framing.focusX,
      focusY: framing.focusY,
      blur: p.render.letterbox === 'blur' && fit === 'contain' ? blurSigma(barBlurRadius(cell.w, cell.h)) : 0,
      crop: clip.crop
    }
    // Picture keyframes (K1d), sampled as the docked Preview does.
    const vk = visualKeyframes(clip.kf)
    if (vk) base.kf = visualAt(vk, frameSeconds(pf.k, fps))
    let exact: boolean
    if (item.kind === 'image') {
      this.shown = ''
      this.videos.idle(0)
      const f = this.images.get(m.url, cell.w * quality, cell.h * quality)
      exact = !!f
      paint(this.g, quality, background, [{ ...base, frame: f || null, label: f === false ? "Can't preview this photo" : undefined }])
    } else {
      // The editor owns the clock: while it plays, this muted element runs along and is corrected whenever it drifts;
      // otherwise it seeks to the exact frame.
      const want = { clip: clip.id, url: m.url, time: pf.sourceTime, now: playing ? pf.sourceTime : undefined, period: item.naturalDuration ?? undefined }
      const v = this.videos.frame(0, want, null, playing, pf.holding, fps)
      exact = v.exact
      const key = `${clip.id}|${m.url}|${cell.w}x${cell.h}|${quality}`
      // While the element is seeking it may offer no frame: keep the picture already on screen instead of blanking it.
      if (v.frame || this.shown !== key) paint(this.g, quality, background, [{ ...base, frame: v.frame }])
      if (v.frame) this.shown = key
    }
    return { exact, note }
  }

  destroy(): void {
    this.videos.destroy()
  }
}
