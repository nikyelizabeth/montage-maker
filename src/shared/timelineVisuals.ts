/**
 * Shared timeline visuals (UX-shared-timeline-visuals cp1): the pure constants and helpers both studios use so the Video
 * timeline and the Music arrangement draw the same ruler, with the same sizes and the same time labels. Visual only: nothing
 * here is saved in a project. The Video timeline draws on a canvas and the arrangement uses DOM; both read these values.
 */
import { formatTime } from './timeline'

/** Track-palette slot (1-based, matches the `--track-N` CSS tokens) per Video clip kind, so clips use the DAW track colour language. */
export const KIND_TRACK_SLOT: Readonly<Record<string, number>> = { video: 5, image: 2, gif: 3 }

/** CSS custom property for a clip kind's track colour, or the legacy kind variable for an unknown kind. */
export function kindTrackVar(kind: string): string {
  const slot = KIND_TRACK_SLOT[kind]
  return slot ? `--track-${slot}` : '--video'
}

/** Number of `--track-N` palette slots. */
export const TRACK_SLOTS = 8
/** Width in pixels of the coloured band on the left of a track header (Video label column and Arrangement header). */
export const TRACK_BAND_W = 4

/** CSS custom property for the track colour of the 0-based row `index`; the palette repeats after `TRACK_SLOTS` rows. */
export function trackSlotVar(index: number): string {
  const i = Number.isFinite(index) ? Math.floor(index) : 0
  return `--track-${((i % TRACK_SLOTS) + TRACK_SLOTS) % TRACK_SLOTS + 1}`
}

/** One coloured block in the overview strip (a clip), in seconds on a track row. */
export interface OverviewBlock { start: number; end: number; row: number }
/** Overview strip geometry: percentages of the strip width/height, ready for CSS `left/width/top/height`. */
export interface OverviewRect { leftPct: number; widthPct: number; topPct: number; heightPct: number; row: number }

/** Lay out clips as blocks on a full-length overview strip of `total` seconds and `rows` track rows. */
export function overviewBlocks(blocks: readonly OverviewBlock[], total: number, rows: number): OverviewRect[] {
  if (!(total > 0) || rows < 1) return []
  const heightPct = 100 / rows
  const out: OverviewRect[] = []
  for (const b of blocks) {
    const s = Math.max(0, Math.min(total, b.start))
    const e = Math.max(s, Math.min(total, b.end))
    out.push({ leftPct: (s / total) * 100, widthPct: ((e - s) / total) * 100, topPct: Math.min(rows - 1, Math.max(0, b.row)) * heightPct, heightPct, row: b.row })
  }
  return out
}

/** The visible-range box on the overview strip for a detail view starting at `scrollSec` and `viewSec` seconds wide. */
export function overviewViewBox(scrollSec: number, viewSec: number, total: number): { leftPct: number; widthPct: number } {
  if (!(total > 0)) return { leftPct: 0, widthPct: 100 }
  const w = Math.min(total, Math.max(0, viewSec))
  const l = Math.min(total - w, Math.max(0, scrollSec))
  return { leftPct: (l / total) * 100, widthPct: (w / total) * 100 }
}

/** Time in seconds for a click at `fraction` (0..1) across the overview strip. */
export function overviewTimeAt(fraction: number, total: number): number {
  return Math.min(1, Math.max(0, fraction)) * Math.max(0, total)
}

/** Scroll position that centres a `viewSec` wide detail view on overview time `t`, clamped to the project. */
export function overviewScrollFor(t: number, viewSec: number, total: number): number {
  return Math.min(Math.max(0, total - viewSec), Math.max(0, t - viewSec / 2))
}

/** Fill opacity of a tinted clip body: dimmed when its track is muted, stronger when selected (Video music clips and DAW clips). */
export function clipFillAlpha(selected: boolean, muted: boolean): number {
  return muted ? 0.25 : selected ? 0.6 : 0.4
}

function channel(v: number): number {
  const s = v / 255
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

/** WCAG relative luminance of a `#rrggbb` colour, or null when it is not that form. */
export function hexLuminance(hex: string): number | null {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim())
  if (!m) return null
  return 0.2126 * channel(parseInt(m[1], 16)) + 0.7152 * channel(parseInt(m[2], 16)) + 0.0722 * channel(parseInt(m[3], 16))
}

/** WCAG contrast ratio (1..21) between two `#rrggbb` colours; 1 when either is not parseable. */
export function contrastRatio(a: string, b: string): number {
  const la = hexLuminance(a)
  const lb = hexLuminance(b)
  if (la === null || lb === null) return 1
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** Clip label ink (black or white) with the better contrast on `fill`; black when the fill is not a `#rrggbb` colour. */
export function readableInk(fill: string): '#000000' | '#ffffff' {
  if (hexLuminance(fill) === null) return '#000000'
  return contrastRatio(fill, '#000000') >= contrastRatio(fill, '#ffffff') ? '#000000' : '#ffffff'
}

/** Height of the time ruler in pixels (Video canvas and Arrangement ruler row). */
export const RULER_H = 18
/** Height of the section strip above the time ruler (only present when the project has named range markers). */
export const SECTION_H = 16

export interface SectionBand { name: string; color: string; from: number; to: number }

/**
 * Sections for the strip above the ruler: the named range markers (a marker with an `end` after its start), sorted by
 * start, clipped to the montage length and trimmed so they never overlap. Plain point markers are not sections.
 */
export function sectionBands(markers: readonly { t: number; end?: number; name: string; color: string }[] | undefined, duration: number): SectionBand[] {
  const out: SectionBand[] = []
  const len = Number.isFinite(duration) && duration > 0 ? duration : Infinity
  const ranged = (markers ?? [])
    .filter((m) => Number.isFinite(m.t) && m.end !== undefined && Number.isFinite(m.end) && m.end > m.t && m.name.trim() !== '')
    .sort((x, y) => x.t - y.t)
  for (const m of ranged) {
    const prev = out[out.length - 1]
    const from = Math.max(0, m.t, prev ? prev.to : 0)
    const to = Math.min(len, m.end as number)
    if (to > from) out.push({ name: m.name.trim(), color: m.color, from, to })
  }
  return out
}

/** Minimum pixel distance between two labelled ruler ticks. */
export const MIN_TICK_PX = 70
/** Candidate ruler steps in seconds, smallest to largest. */
export const TICK_STEPS: readonly number[] = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200]

/** The smallest ruler step whose ticks are at least `MIN_TICK_PX` apart at `pps` pixels per second. */
export function tickStepFor(pps: number): number {
  return TICK_STEPS.find((s) => s * pps >= MIN_TICK_PX) ?? TICK_STEPS[TICK_STEPS.length - 1]
}

/** Ruler label for second `t` at ruler step `step`: m:ss, or m:ss.s when the step is below one second. */
export function tickLabel(t: number, step: number): string {
  if (step >= 1) return formatTime(t)
  const m = Math.floor(t / 60)
  return `${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`
}
