/**
 * Preview apply point of music-driven picture modulation (R14-modulation-video-b). Reads the SAME whole-picture keys as
 * the export (`shared/music/visualModTrack.ts`, built from the project's music section and the timeline's length and
 * frame rate) and redraws the finished frame (after layers and texts, as the export lays it after the overlays):
 * colour and blur, then position / scale / rotation about the centre, faded by opacity over black.
 * Colour uses the canvas filters (brightness is the nearest canvas form of FFmpeg's `eq` offset, like the looks' CSS
 * preview); the values themselves are the export's (see test/modulationVideoParity.test.ts).
 * Panel lanes (R14-modulation-video-c): `laneAt` gives a lane's values for engine.paintShot, which combines them with the
 * clip's keyframes (`combineLaneMod`) and draws colour/blur as a canvas filter on the cell picture.
 * No audio, no IPC: the keys are a pure function of project data, so video-only projects never start the audio service.
 */
import { visualAt, type VisualState } from '../../../shared/montage/kfVisual'
import { parseResolution } from '../../../shared/montage/layouts'
import { readMusic } from '../../../shared/music/model'
import { laneTracks, outputKeys, pictureModulation, visualModAt, type VisualModKeys, type VisualModState } from '../../../shared/music/visualModTrack'
import type { Project } from '../../../shared/types'

/** Every track of a project as the export builds them (music section with tracks, edited timeline); empty when none. */
export function previewPictureTracks(p: Pick<Project, 'music' | 'render' | 'arrangement'>): Map<string, VisualModKeys> {
  if (p.music === undefined) return new Map()
  const r = readMusic(p.music)
  if (r.status !== 'ok' || r.section.tracks.length === 0) return new Map()
  const fps = p.render.fps
  return pictureModulation(r.section, fps, Math.round(p.arrangement.duration * fps))
}

/** The whole-picture keys of a project as the export builds them. */
export const previewPictureKeys = (p: Pick<Project, 'music' | 'render' | 'arrangement'>): VisualModKeys | undefined => outputKeys(previewPictureTracks(p))

/**
 * A panel lane's modulation combined with the clip's own picture keyframes (R14-modulation-video-c): position adds, scale
 * and opacity multiply, rotation adds; the crop stays the clip's. With no clip keyframes this is exactly the export's
 * lane transform (the moved cell over the scene colour); with both, the export applies the lane's move to the already
 * keyed cell, which matches this rule when the clip itself is not offset (documented limit). `undefined` when nothing moves.
 */
export function combineLaneMod(kf: VisualState | undefined, st: VisualModState | undefined): VisualState | undefined {
  if (!st) return kf
  const still = st.positionX === 0 && st.positionY === 0 && st.scale === 1 && st.rotation === 0 && st.opacity === 1
  if (still) return kf
  const b = kf ?? visualAt(undefined, 0)
  return { ...b, x: b.x + st.positionX, y: b.y + st.positionY, scale: b.scale * st.scale, rotation: b.rotation + st.rotation, opacity: b.opacity * st.opacity }
}

/** Canvas filter of the colour and blur values (`k`: canvas pixels per export pixel). */
export function modFilter(st: ReturnType<typeof visualModAt>, k: number): string {
  const f: string[] = []
  if (st.brightness !== 0) f.push(`brightness(${Math.max(0, 1 + st.brightness)})`)
  if (st.contrast !== 1) f.push(`contrast(${st.contrast})`)
  if (st.saturation !== 1) f.push(`saturate(${st.saturation})`)
  if (st.blur > 0) f.push(`blur(${st.blur * k}px)`)
  return f.length ? f.join(' ') : 'none'
}

export class PictureModulation {
  private from: unknown[] = []
  private keys: VisualModKeys | undefined
  private lanes = new Map<string, VisualModKeys>()
  private scratch: HTMLCanvasElement | null = null

  private keysFor(p: Project): VisualModKeys | undefined {
    const from = [p.music, p.render.fps, p.arrangement.duration]
    if (from.some((v, i) => v !== this.from[i])) {
      this.from = from
      const tracks = previewPictureTracks(p)
      this.keys = outputKeys(tracks)
      this.lanes = laneTracks(tracks)
    }
    return this.keys
  }

  /** A panel lane's values at output frame `F` (the scene's first frame + the frame inside it); undefined when not modulated. */
  laneAt(p: Project, lane: string, F: number): VisualModState | undefined {
    this.keysFor(p)
    const keys = this.lanes.get(lane)
    return keys ? visualModAt(keys, F / p.render.fps) : undefined
  }

  /** Redraws the finished frame `F` of `g` with the modulation; nothing when the project has none. */
  apply(g: CanvasRenderingContext2D, p: Project, F: number): void {
    const keys = this.keysFor(p)
    if (!keys) return
    const st = visualModAt(keys, F / p.render.fps)
    const c = g.canvas
    const w = c.width
    const h = c.height
    if (!this.scratch) this.scratch = document.createElement('canvas')
    const s = this.scratch
    if (s.width !== w || s.height !== h) {
      s.width = w
      s.height = h
    }
    s.getContext('2d')!.drawImage(c, 0, 0)
    const [W] = parseResolution(p.render.resolution)
    g.save()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.filter = 'none'
    g.fillStyle = '#000000' // design-check-allow: the export's black under a moved or faded picture, not a UI colour
    g.fillRect(0, 0, w, h)
    g.translate(w / 2 + st.positionX * w, h / 2 + st.positionY * h)
    g.rotate((st.rotation * Math.PI) / 180)
    g.scale(st.scale, st.scale)
    g.globalAlpha = Math.max(0, Math.min(1, st.opacity))
    g.filter = modFilter(st, w / W)
    g.drawImage(s, -w / 2, -h / 2)
    g.restore()
  }
}
