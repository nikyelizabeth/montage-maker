import { snapWithin, type SnapGrid } from './snap'
import type { TempoMap } from './timebase'

/**
 * Pure view math of the Music Studio arrangement (DAW-B9b): zoom and scroll in pixels, the ruler's marks (bars/beats or
 * seconds), which clips are in view, and what a drag of a clip does (move / trim with snapping). No DOM and no store; the
 * component turns the results into `moveClip` / `trimClip` commands. Independent from the video timeline's zoom.
 */
export const MIN_PPS = 2 // pixels per second
export const MAX_PPS = 2000
export const DEFAULT_PPS = 40
export const MIN_CLIP_SAMPLES = 64
export const EDGE_PX = 6

export const clampPps = (v: number): number => (Number.isFinite(v) ? Math.min(MAX_PPS, Math.max(MIN_PPS, v)) : DEFAULT_PPS)
export const sampleToPx = (sample: number, sr: number, pps: number): number => (sample / sr) * pps
export const pxToSample = (px: number, sr: number, pps: number): number => Math.max(0, Math.round((px / pps) * sr))

/** Zoom by `factor` keeping the sample under `anchorPx` (a position inside the viewport) where it is. Returns the new scroll. */
export function zoomAround(pps: number, scrollPx: number, anchorPx: number, factor: number): { pps: number; scrollPx: number } {
  const next = clampPps(pps * factor)
  const ratio = next / pps
  return { pps: next, scrollPx: Math.max(0, (scrollPx + anchorPx) * ratio - anchorPx) }
}

/** Samples shown by a viewport `widthPx` wide scrolled to `scrollPx`. */
export function visibleRange(scrollPx: number, widthPx: number, sr: number, pps: number): { start: number; end: number } {
  return { start: pxToSample(scrollPx, sr, pps), end: pxToSample(scrollPx + widthPx, sr, pps) }
}

/** Virtualisation: a clip is drawn only when it overlaps the visible range (with `margin` samples either side). */
export const clipInRange = (start: number, length: number, range: { start: number; end: number }, margin = 0): boolean =>
  length > 0 && start < range.end + margin && start + length > range.start - margin

/** Total scrollable width in px: the song end (last clip, loop or 60 s) plus some room. */
export function contentWidthPx(endSample: number, sr: number, pps: number, viewportPx: number): number {
  const seconds = Math.max(60, endSample / sr + 30)
  return Math.max(viewportPx, Math.ceil(seconds * pps))
}

export interface RulerMark { sample: number; label: string; major: boolean }
const SECOND_STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600]
const MIN_LABEL_PX = 56

export function secondsLabel(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec - m * 60
  return m > 0 ? `${m}:${s.toFixed(s % 1 ? 1 : 0).padStart(s % 1 ? 4 : 2, '0')}` : `${s % 1 ? s.toFixed(2).replace(/0$/, '') : s}s`
}

/** Ruler marks for the range: whole-second steps (`seconds`) or bars with beat ticks when there is room (`bars`). */
export function rulerMarks(mode: 'bars' | 'seconds', range: { start: number; end: number }, map: TempoMap, pps: number): RulerMark[] {
  const sr = map.sr
  const out: RulerMark[] = []
  if (mode === 'seconds') {
    const step = SECOND_STEPS.find((s) => s * pps >= MIN_LABEL_PX) ?? 3600
    const first = Math.floor(range.start / sr / step)
    for (let i = first; i * step * sr <= range.end && out.length < 2000; i++) out.push({ sample: Math.round(i * step * sr), label: secondsLabel(i * step), major: true })
    return out
  }
  const bar0 = map.samplesToBbt(range.start).bar
  const barPx = (b: number): number => ((map.bbtToSamples({ bar: b + 1, beat: 1, tick: 0, subTick: 0 }) - map.bbtToSamples({ bar: b, beat: 1, tick: 0, subTick: 0 })) / sr) * pps
  const stepBars = Math.max(1, Math.ceil(MIN_LABEL_PX / Math.max(1, barPx(bar0))))
  const first = bar0 - ((bar0 - 1) % stepBars)
  for (let b = first; out.length < 2000; b += stepBars) {
    const at = map.bbtToSamples({ bar: b, beat: 1, tick: 0, subTick: 0 })
    if (at > range.end) break
    out.push({ sample: at, label: String(b), major: true })
    if (stepBars === 1 && barPx(b) >= 120) {
      const num = [...map.data.sig].reverse().find((e) => e.bar <= b)?.num ?? 4
      for (let k = 2; k <= num; k++) out.push({ sample: map.bbtToSamples({ bar: b, beat: k, tick: 0, subTick: 0 }), label: '', major: false })
    }
  }
  return out
}

/** Bars.beats text of a sample position, e.g. "3.2". */
export function barBeatLabel(sample: number, map: TempoMap): string {
  const b = map.samplesToBbt(Math.max(0, sample))
  return `${b.bar}.${b.beat}`
}

/** Mirage counter text "043 | 3 | 346" (bar | beat | tick, 480 ticks per quarter). */
export function counterBars(sample: number, map: TempoMap): { bar: string; beat: string; tick: string } {
  const b = map.samplesToBbt(Math.max(0, sample))
  return { bar: String(b.bar).padStart(3, '0'), beat: String(b.beat), tick: String(b.tick).padStart(3, '0') }
}

export type DragMode = 'move' | 'trimStart' | 'trimEnd'
export interface ClipGeom { start: number; length: number; sourceStart: number }

/** Drag mode from the pointer's x inside a clip box `widthPx` wide: the outer EDGE_PX are trim handles (never both on a tiny clip). */
export function dragModeAt(xInClip: number, widthPx: number): DragMode {
  if (widthPx < EDGE_PX * 3) return 'move'
  if (xInClip <= EDGE_PX) return 'trimStart'
  if (xInClip >= widthPx - EDGE_PX) return 'trimEnd'
  return 'move'
}

export interface DragOpts {
  grid: SnapGrid
  map: TempoMap
  /** Samples of the whole source (project sample rate), when known: a trim cannot reveal more than the file has. */
  sourceSamples?: number
  /** Other clips' edges: a drag within `radius` samples of one lands on it. */
  edges?: readonly number[]
  radius?: number
}

/** Result of dragging `clip` by `delta` samples. A trim keeps the audio under the untouched edge in place. */
export function dragClip(mode: DragMode, clip: ClipGeom, delta: number, o: DragOpts): ClipGeom {
  const edges = o.edges ?? []
  const r = o.radius ?? 0
  const end = clip.start + clip.length
  if (mode === 'move') return { ...clip, start: Math.max(0, snapWithin(clip.start + delta, o.grid, o.map, edges, r)) }
  if (mode === 'trimStart') {
    const lo = Math.max(0, clip.start - clip.sourceStart)
    const hi = end - MIN_CLIP_SAMPLES
    const start = Math.min(hi, Math.max(lo, snapWithin(clip.start + delta, o.grid, o.map, edges, r)))
    return { start, length: end - start, sourceStart: clip.sourceStart + (start - clip.start) }
  }
  const room = o.sourceSamples !== undefined ? Math.max(MIN_CLIP_SAMPLES, o.sourceSamples - clip.sourceStart) : Infinity
  const to = Math.min(clip.start + room, Math.max(clip.start + MIN_CLIP_SAMPLES, snapWithin(end + delta, o.grid, o.map, edges, r)))
  return { ...clip, length: to - clip.start }
}

/** The lane (track index) under a y offset inside the lane stack, clamped to the existing lanes. */
export const laneAt = (y: number, laneHeight: number, lanes: number): number => (lanes < 1 ? -1 : Math.min(lanes - 1, Math.max(0, Math.floor(y / laneHeight))))

/** Selection: plain click selects one; ctrl/shift toggles; returns the new list. */
export function selectClip(selected: readonly string[], id: string, additive: boolean): string[] {
  if (!additive) return [id]
  return selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]
}
