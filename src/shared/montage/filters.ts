import type { GradeSpec } from '../colour/gradeSpec'
import { isIdentityGrade, cleanGradeSpec } from '../colour/gradeSpec'
import {
  effectiveLensCoeffs,
  isIdentityLens,
  type LensSpec
} from '../colour/lensProfile'
import { filterPath } from '../jpeg2000'
import type { FilterName } from '../types'
import type { FilterStep } from './effects'

/**
 * Filter maths shared by the export (FFmpeg graphs, here) and the preview (the WebGL pass in
 * `preview/filtergl.ts`, which implements the same formulas). Strength runs 0..1; at 1 the three
 * original filters produce exactly their old FFmpeg strings, so old cached segments stay valid.
 *
 * COLOUR-K5: `ffGrade` appends `lut3d` from a shared bake (after HDR→SDR, before looks).
 * COLOUR-K6: `ffUserLut` appends `lut3d` (tetrahedral) after looks by default; intensity is baked into the cube.
 * COLOUR-lens: `ffLens` appends FFmpeg `lenscorrection` (+ TCA plane split + vignette backward)
 * from the same coeffs as preview CPU warp (`colour/lensWarp.ts`), before grade.
 * COLOUR-HDR: order contract `../colour/hdrGradeOrder.ts`; join helper `./hdrColourPipeline.ts`
 * (`colourFxAfterTonemap`). Preview: tonemap → grade → looks → user LUT. HDR export with a grade
 * takes the SDR-limited route (same order, then SDR→HDR output). Metadata stays on `hdr.ts`.
 */

/** Bump when a filter's FFmpeg graph changes; part of the cache key of every look except the original single filters. */
export const FILTER_PIPELINE = 1

/** Filters of the first version (their full-strength graphs never change). */
const ORIGINAL: ReadonlySet<FilterName> = new Set(['colorBoost', 'contrastSharpen', 'invert'])

export const FILTER_HELP: Record<FilterName, string> = {
  none: 'No filter.',
  contrastSharpen: 'More contrast and a little saturation, then sharpening.',
  colorBoost: 'Richer colours with a touch more contrast and brightness.',
  sepia: 'Brown-toned old photo look.',
  invert: 'Swaps every colour for its opposite (a photo negative).',
  vignette: 'Darkens the corners and edges, drawing the eye to the middle.',
  bwContrast: 'Black and white with strong contrast.',
  warm: 'Shifts colours towards orange and red.',
  cool: 'Shifts colours towards blue.',
  chromatic: 'Splits red and blue sideways, like a cheap lens (a colour fringe on edges).',
  grain: 'Fine film-style grain (deterministic pattern; preview and export share the same formula).',
  softGlow: 'Soft glow around detail (negative unsharp bloom; preview and export match).'
}

/** Filters whose preview needs the WebGL pass (no CSS equivalent). */
export const SHADER_ONLY: ReadonlySet<FilterName> = new Set([
  'contrastSharpen',
  'vignette',
  'warm',
  'cool',
  'chromatic',
  'grain',
  'softGlow'
])

/**
 * Suggested first-slice film-look stack: Grain + Soft glow + existing Vignette.
 * No brand/stock names. Gate-weave deferred (parity/temporal cost).
 */
export const FILM_LOOK_STEPS: ReadonlyArray<{ name: FilterName; strength: number }> = [
  { name: 'grain', strength: 0.45 },
  { name: 'softGlow', strength: 0.55 },
  { name: 'vignette', strength: 0.5 }
]

const clamp01 = (v: number | undefined): number => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : 1)
export const strengthOf = (f: FilterStep): number => clamp01(f.strength)

/** Shortest decimal form, so full strength gives the original strings (1.6, not 1.6000). */
const num = (v: number): string => String(+v.toFixed(4))

/** Sepia, as CSS `sepia(s)` defines it (rows: red, green, blue output). */
export function sepiaMatrix(s: number): number[] {
  const t = 1 - s
  return [
    0.393 + 0.607 * t, 0.769 - 0.769 * t, 0.189 - 0.189 * t,
    0.349 - 0.349 * t, 0.686 + 0.314 * t, 0.168 - 0.168 * t,
    0.272 - 0.272 * t, 0.534 - 0.534 * t, 0.131 + 0.869 * t
  ]
}

/** Grey by luminance (Rec. 709 weights), mixed with the original by `s`. */
export function greyMatrix(s: number): number[] {
  const w = [0.2126, 0.7152, 0.0722]
  const out: number[] = []
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push((r === c ? 1 - s : 0) + s * w[c])
  return out
}

/** Per-channel gains of the warm and cool grades. */
export const gradeGains = (name: 'warm' | 'cool', s: number): [number, number, number] =>
  name === 'warm' ? [1 + 0.12 * s, 1 + 0.03 * s, 1 - 0.15 * s] : [1 - 0.12 * s, 1 + 0.02 * s, 1 + 0.15 * s]

/** Contrast of B&W high contrast, around mid grey. */
export const bwContrast = (s: number): number => 1 + 0.6 * s

/** Vignette angle in radians (FFmpeg `vignette`: brightness falls as cos(angle x distance)^4). */
export const vignetteAngle = (s: number): number => (s * Math.PI) / 4

/** Chromatic aberration: red and blue shift by this many pixels of a picture `w` wide. */
export const chromaticShift = (s: number, w: number): number => Math.round(s * 0.004 * w)

/**
 * Deterministic grain amplitude in 0..255 channel units (±amp at full strength).
 * Same trig pattern as the WebGL pass (ARCH-7); not stochastic FFmpeg `noise`.
 */
export const grainAmp = (s: number): number => s * 15.3

/** Soft-glow unsharp amount (negative → bloom). Matrix size is 7×7 in FFmpeg and preview. */
export const softGlowAmount = (s: number): number => -1.2 * s

/** Shared grain sample in −1..1 scaled by strength (x,y in picture pixels). */
export const grainSample = (x: number, y: number, s: number): number => {
  if (s <= 0) return 0
  return Math.sin(x * 0.37 + y * 0.73) * Math.cos(x * 0.19 - y * 0.41) * grainAmp(s)
}

const mixer = (m: number[]): string => {
  const k = ['rr', 'rg', 'rb', 'gr', 'gg', 'gb', 'br', 'bg', 'bb']
  return `colorchannelmixer=${m.map((v, i) => `${k[i]}=${num(v)}`).join(':')}`
}

/** One filter as FFmpeg filters, for a picture `w` x `h` pixels where it runs. */
export function ffFilter(step: FilterStep, w: number, h: number): string[] {
  void h
  const s = strengthOf(step)
  if (step.name === 'none' || s <= 0) return []
  switch (step.name) {
    case 'colorBoost':
      return [`eq=saturation=${num(1 + 0.6 * s)}:contrast=${num(1 + 0.08 * s)}:brightness=${num(0.02 * s)}`]
    case 'contrastSharpen':
      return [`eq=contrast=${num(1 + 0.3 * s)}:saturation=${num(1 + 0.1 * s)}`, `unsharp=5:5:${num(1.5 * s)}:5:5:0`]
    case 'invert':
      if (s >= 1) return ['negate']
      return [`lutrgb=${['r', 'g', 'b'].map((c) => `${c}='val+${num(s)}*(255-2*val)'`).join(':')}`]
    case 'sepia':
      return [mixer(sepiaMatrix(s))]
    case 'bwContrast': {
      const c = num(bwContrast(s))
      return [mixer(greyMatrix(s)), `lutrgb=${['r', 'g', 'b'].map((x) => `${x}='clip((val-127.5)*${c}+127.5,0,255)'`).join(':')}`]
    }
    case 'warm':
    case 'cool': {
      const [r, g, b] = gradeGains(step.name, s)
      return [`colorchannelmixer=rr=${num(r)}:gg=${num(g)}:bb=${num(b)}`]
    }
    case 'vignette':
      return [`vignette=angle=${num(vignetteAngle(s))}`]
    case 'chromatic': {
      const d = chromaticShift(s, w)
      return d > 0 ? [`rgbashift=rh=${-d}:bh=${d}`] : []
    }
    case 'grain': {
      const a = num(grainAmp(s))
      // Deterministic spatial pattern (same formula as preview grainSample).
      const expr = (c: string): string => `${c}='clip(${c}+${a}*sin(X*0.37+Y*0.73)*cos(X*0.19-Y*0.41),0,255)'`
      return [`geq=${expr('r')}:${expr('g')}:${expr('b')}`]
    }
    case 'softGlow': {
      const a = softGlowAmount(s)
      if (a === 0) return []
      return [`unsharp=7:7:${num(a)}:7:7:0`]
    }
  }
  return []
}

const withEnable = (f: string, expr: string): string => (f.includes('=') ? `${f}:enable='${expr}'` : `${f}=enable='${expr}'`)

/** A look as a filter-chain suffix (`,a,b`), optionally only on frames where `enable` is true. */
export function ffLook(steps: FilterStep[], w: number, h: number, enable?: string): string {
  const fs = steps.flatMap((s) => ffFilter(s, w, h))
  return fs.map((f) => `,${enable ? withEnable(f, enable) : f}`).join('')
}

/**
 * Colour grade as FFmpeg `lut3d` (COLOUR-K5). `cubePath` is the baked .cube from shared colour bake.
 * Empty string when the grade is identity or the path is missing. Runs after SDR tonemap, before looks.
 */
export function ffGrade(grade: GradeSpec | null | undefined, cubePath: string): string {
  if (!cubePath || !grade || isIdentityGrade(cleanGradeSpec(grade))) return ''
  return `,lut3d=file=${filterPath(cubePath)}`
}

/**
 * User Library LUT as FFmpeg `lut3d` with tetrahedral interp (COLOUR-K6).
 * `cubePath` should already bake intensity (identity↔LUT blend). Empty when missing.
 */
export function ffUserLut(cubePath: string): string {
  if (!cubePath) return ''
  return `,lut3d=file=${filterPath(cubePath)}:interp=tetrahedral`
}

const ffNum = (n: number): string => {
  const s = n.toFixed(6)
  return s.replace(/\.?0+$/, '') || '0'
}

/**
 * Optical lens correction (SF-11 / COLOUR-lens). Same coeffs as preview `applyLensRgba8`.
 * Linear filter-chain safe (no labeled pads). Order: after decode/scale, before colour grade.
 * Radial `lenscorrection` → TCA `rgbashift` → vignette `mode=backward`. Empty when identity.
 * `w` is the picture width after scale (needed for TCA pixel shifts).
 */
export function ffLens(spec: LensSpec | null | undefined, w = 1920): string {
  if (!spec || isIdentityLens(spec)) return ''
  const c = effectiveLensCoeffs(spec)
  const parts: string[] = []
  if (c.k1 !== 0 || c.k2 !== 0) {
    parts.push(`lenscorrection=cx=${ffNum(c.cx)}:cy=${ffNum(c.cy)}:k1=${ffNum(c.k1)}:k2=${ffNum(c.k2)}`)
  }
  // Same scale as colour/lensWarp.caPixelShift and artistic chromaticShift.
  const rh = Math.round(c.caRed * 0.004 * w)
  const bh = Math.round(c.caBlue * 0.004 * w)
  if (rh !== 0 || bh !== 0) {
    parts.push(`rgbashift=rh=${rh}:bh=${bh}`)
  }
  if (c.vignette > 0) {
    const angle = c.vignette * (Math.PI / 4)
    parts.push(`vignette=angle=${ffNum(angle)}:mode=backward`)
  }
  if (!parts.length) return ''
  return ',' + parts.join(',')
}

/** Rough export cost per pixel of filters, relative to one simple colour filter (for estimates). */
const COST: Partial<Record<FilterName, number>> = {
  contrastSharpen: 2.5,
  chromatic: 2,
  vignette: 1.5,
  grain: 1.5,
  softGlow: 2.5
}

/** Relative export cost of a look (0 for none); a flashing look costs about its average option. */
export function lookCost(steps: FilterStep[] | undefined, dynamic?: DynamicLook): number {
  if (dynamic?.options.length) return dynamic.options.reduce((n, o) => n + lookCost(o), 0) / dynamic.options.length
  return (steps ?? []).reduce((n, s) => n + (s.name === 'none' || strengthOf(s) <= 0 ? 0 : (COST[s.name] ?? 1)), 0)
}

/** Whether a look keeps the original pipeline (one original filter at full strength, or nothing). */
export function originalLook(steps: FilterStep[]): boolean {
  return steps.every((f) => f.name === 'none' || (ORIGINAL.has(f.name) && strengthOf(f) === 1)) && steps.filter((f) => f.name !== 'none').length <= 1
}

/**
 * A look that changes while the clip plays (the opt-in rapid-flashing mode): one of `options`
 * every `frames` output frames, counted from the clip's first frame.
 */
export interface DynamicLook {
  options: FilterStep[][]
  frames: number
  pick: 'random' | 'cycle'
  /** Integer below 2^31, fixed per clip. */
  seed: number
}

/** Option shown on frame `k` of the clip. Integer maths only, so FFmpeg's expression gives the same answer. */
export function dynamicIndex(d: DynamicLook, k: number): number {
  const n = d.options.length
  if (n <= 1) return 0
  const step = Math.floor(Math.max(0, k) / Math.max(1, d.frames))
  if (d.pick === 'cycle') return step % n
  const h = (step * 1103515245 + d.seed) % 2147483648
  return Math.floor(h / 65536) % n
}

/** `dynamicIndex` as an FFmpeg expression of the clip frame `k`. */
export function ffDynamicIndex(d: DynamicLook, k: string): string {
  const n = d.options.length
  if (n <= 1) return '0'
  const step = `floor((${k})/${Math.max(1, d.frames)})`
  if (d.pick === 'cycle') return `mod(${step},${n})`
  return `mod(floor(mod(${step}*1103515245+${d.seed},2147483648)/65536),${n})`
}

/** The dynamic look as a chain: every option's filters, each enabled only on its own frames (`n` counts the clip's frames). */
export function ffDynamic(d: DynamicLook, w: number, h: number): string {
  const idx = ffDynamicIndex(d, 'n')
  return d.options.map((o, i) => ffLook(o, w, h, `eq(${idx},${i})`)).join('')
}
