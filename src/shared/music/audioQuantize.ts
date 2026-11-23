/**
 * AU-quantize (MX-14), "Audio quantize" (beat detective): pure transient -> slice -> align planning for an AUDIO clip.
 * NOT the MIDI "Transform notes" (noteTransforms.ts, which is untouched). Nothing here touches disk, IPC, the audio thread or the
 * network: transients come from the shared analysis cache (`AnalysisData.onsets`, seconds into the source), the grid from the
 * project's `TempoMap` (never a second tempo engine). A plan is an ordinary `MusicCommand` batch (splitClip / trimClip /
 * setClipFades), so the original audio is never changed (non-destructive) and Apply is one undo step.
 */
import type { MusicClip, MusicCommand } from './model'
import { GROOVE_TEMPLATES, TRANSFORM_GRIDS, type GrooveTemplate, type TransformGrid } from './noteTransforms'
import type { TempoMap } from './timebase'

export interface AudioQuantizeOptions {
  grid: TransformGrid
  /** Optional groove: offsets (thousandths of a grid step) cycled over successive grid lines. */
  groove?: GrooveTemplate
  /** 0..100: how far each transient is pulled toward its grid line. */
  strength: number
  /** Samples a slice starts before its transient so the attack is not clipped. Default 5 ms. */
  preRollSamples?: number
  /** Samples of overlap (equal-power crossfade) at each slice join. Default 5 ms; 0 = hard joins. */
  crossfadeSamples?: number
  /** Transients closer than this to the previous kept one are ignored. Default 40 ms. */
  minGapSamples?: number
  /** Total source length in samples when known: a slice is never extended past it. */
  sourceLength?: number
}

export interface TransientMark {
  /** Samples into the SOURCE. */
  sourceSample: number
  /** Timeline sample the transient currently sits on. */
  timelineSample: number
}

export interface AlignedSlice {
  /** Index into the plan's slices (0 is the head before the first transient). */
  index: number
  /** Transient it starts on (absent for the head slice, which never moves). */
  mark?: TransientMark
  /** Timeline sample the grid asks the transient to land on (before strength). */
  target?: number
  /** Samples the slice moves (positive = later). */
  shift: number
  start: number
  sourceStart: number
  length: number
  /** Id of the clip this slice is. */
  id: string
}

export interface AudioQuantizePlan {
  clipId: string
  slices: AlignedSlice[]
  /** Transients that were found but not used, with the plain reason. */
  skipped: Array<{ sourceSample: number; reason: string }>
  /** One undoable batch; empty when nothing would move. */
  command: MusicCommand | null
}

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x))
const ms = (sr: number, n: number): number => Math.round((sr * n) / 1000)

/**
 * Transients inside a clip, from cached onsets (seconds into the source, any order). Pure filter + conversion: onsets outside the
 * clip's source window are dropped, near-duplicates (closer than `minGapSamples`) keep the first.
 */
export function detectTransients(onsetsSec: readonly number[] | undefined, clip: Pick<MusicClip, 'start' | 'sourceStart' | 'length'>, sr: number, minGapSamples = ms(sr, 40)): TransientMark[] {
  if (!onsetsSec || !(sr > 0)) return []
  const sorted = onsetsSec.filter((s) => Number.isFinite(s) && s >= 0).map((s) => Math.round(s * sr)).sort((a, b) => a - b)
  const out: TransientMark[] = []
  let last = -Infinity
  for (const src of sorted) {
    if (src < clip.sourceStart || src >= clip.sourceStart + clip.length) continue
    if (src - last < minGapSamples) continue
    out.push({ sourceSample: src, timelineSample: clip.start + (src - clip.sourceStart) })
    last = src
  }
  return out
}

/** Grid lines (timeline samples, with groove offsets) covering [from, to]: from the project tempo map. */
export function gridLines(tempo: TempoMap, from: number, to: number, grid: TransformGrid, groove?: GrooveTemplate): number[] {
  const step = TRANSFORM_GRIDS[grid]
  const offsets: readonly number[] = GROOVE_TEMPLATES[groove ?? 'straight']
  const first = Math.floor(tempo.samplesToTicks(Math.max(0, from)) / step) - 1
  const last = Math.ceil(tempo.samplesToTicks(Math.max(0, to)) / step) + 1
  const lines: number[] = []
  for (let i = Math.max(0, first); i <= last; i++) {
    const off = (offsets[i % offsets.length] / 1000) * step
    lines.push(tempo.ticksToSamples(i * step + off))
  }
  return lines
}

function nearest(lines: readonly number[], x: number): number {
  let best = lines[0], d = Math.abs(best - x)
  for (const l of lines) { const e = Math.abs(l - x); if (e < d) { best = l; d = e } }
  return best
}

/**
 * Plans the slices: the clip is cut `preRoll` before each kept transient; each slice after the head moves so its transient lands
 * `strength` percent of the way to the nearest grid line. The head and the clip's end stay put, so the clip's total span never
 * changes. A slice is lengthened or shortened at its END only (revealing or hiding the source that follows, no stretching), and
 * overlaps the next slice by the crossfade length. A transient whose slice would become too short is skipped, never dropped silently.
 */
export function planAudioQuantize(clip: MusicClip, marks: readonly TransientMark[], tempo: TempoMap, sr: number, opts: AudioQuantizeOptions, newId: () => string): AudioQuantizePlan {
  if (!Number.isFinite(opts.strength) || opts.strength < 0 || opts.strength > 100) throw new Error('Invalid strength')
  const strength = opts.strength / 100
  const preRoll = Math.max(0, Math.round(opts.preRollSamples ?? ms(sr, 5)))
  const xfade = Math.max(0, Math.round(opts.crossfadeSamples ?? ms(sr, 5)))
  const minSlice = Math.max(ms(sr, 10), xfade * 2 + 1)
  const end = clip.start + clip.length
  const skipped: AudioQuantizePlan['skipped'] = []
  const lines = gridLines(tempo, clip.start - sr, end + sr, opts.grid, opts.groove)

  // 1. choose cut points (timeline) and the shift each slice gets
  interface Cut { mark: TransientMark; cut: number; target: number; shift: number }
  const cuts: Cut[] = []
  let prevCut = clip.start
  let prevShift = 0
  for (const mark of [...marks].sort((a, b) => a.sourceSample - b.sourceSample)) {
    const cut = mark.timelineSample - preRoll
    if (cut <= clip.start + minSlice || cut >= end - minSlice) { skipped.push({ sourceSample: mark.sourceSample, reason: 'too close to the clip edge' }); continue }
    const target = nearest(lines, mark.timelineSample)
    const shift = Math.round((target - mark.timelineSample) * strength)
    // The previous slice (from prevCut+prevShift to cut+shift) must stay long enough.
    if (cut + shift - (prevCut + prevShift) < minSlice || cut - prevCut < minSlice) { skipped.push({ sourceSample: mark.sourceSample, reason: 'slice would be too short' }); continue }
    cuts.push({ mark, cut, target, shift })
    prevCut = cut
    prevShift = shift
  }

  // 2. slices: head + one per cut
  const slices: AlignedSlice[] = []
  const bounds = [clip.start, ...cuts.map((c) => c.cut), end]
  for (let i = 0; i <= cuts.length; i++) {
    const c = i === 0 ? undefined : cuts[i - 1]
    const origStart = bounds[i], origEnd = bounds[i + 1]
    const shift = c ? c.shift : 0
    const nextShift = i < cuts.length ? cuts[i].shift : 0
    const start = origStart + shift
    const srcStart = clip.sourceStart + (origStart - clip.start)
    // End = the next slice's new start (plus the crossfade overlap), so there is no gap; the final slice ends where the clip did.
    const overlap = i < cuts.length ? xfade : 0
    let length = origEnd + nextShift - start + overlap
    if (opts.sourceLength !== undefined) length = Math.min(length, Math.max(1, opts.sourceLength - srcStart))
    slices.push({ index: i, ...(c ? { mark: c.mark, target: c.target } : {}), shift, start, sourceStart: srcStart, length: Math.max(1, length), id: i === 0 ? clip.id : newId() })
  }

  const moved = slices.some((s) => s.shift !== 0)
  if (cuts.length === 0 || !moved) return { clipId: clip.id, slices, skipped, command: null }

  // 3. commands: cut, then place each slice, then crossfades
  const commands: MusicCommand[] = []
  for (let i = 1; i < slices.length; i++) commands.push({ op: 'splitClip', id: slices[i - 1].id, at: bounds[i], newId: slices[i].id })
  // Split pieces cover the ORIGINAL ranges; trimming to the aligned range follows (left to right keeps ids valid).
  for (const s of slices) commands.push({ op: 'trimClip', id: s.id, sourceStart: s.sourceStart, length: s.length, start: s.start })
  if (xfade > 0) {
    slices.forEach((s, i) => {
      const fadeIn = i === 0 ? clip.fadeIn : clamp(xfade, 0, s.length)
      const fadeOut = i === slices.length - 1 ? clip.fadeOut : clamp(xfade, 0, s.length - fadeIn)
      commands.push({ op: 'setClipFades', id: s.id, fadeIn, fadeOut, fadeInShape: 'equalPower', fadeOutShape: 'equalPower' })
    })
  }
  return { clipId: clip.id, slices, skipped, command: { op: 'batch', label: 'Audio quantize', commands } }
}

/** What the preview shows per slice: how far it moves in milliseconds (positive = later). */
export const shiftMs = (s: Pick<AlignedSlice, 'shift'>, sr: number): number => Math.round((s.shift / sr) * 10000) / 10
