/**
 * Ken Burns (K3): pan and zoom of a photo (or video) as TWO crop-box keyframes (start and end framing rectangles)
 * on the clip's `cropX/cropY/cropW/cropH` keyframes (K1). No second mechanism: Preview and export already draw
 * crop keyframes with the same sampler, so this only decides the numbers. Pure.
 *
 * A framing rectangle is a part of the framed cell picture (0..1 of its width and height). Automatic rectangles keep
 * the cell's aspect (width fraction = height fraction, so nothing is stretched) and always stay inside the picture.
 */
import { cleanKeys, type KeyframeMap } from './keyframes'
import { hashString } from './ids'

export interface KbRect {
  x: number
  y: number
  w: number
  h: number
}
export type KbMode = 'auto' | 'in' | 'out' | 'pan'
export const KB_MODES: readonly KbMode[] = ['auto', 'in', 'out', 'pan']
/** Zoom amount: how much of the picture the tighter framing cuts away (0.30 = shows 70 percent). */
export const KB_MAX_AMOUNT = 0.3
export const KB_DEFAULT_AMOUNT = 0.15
/** The shortest part of the picture a framing may show. */
export const KB_MIN_SIZE = 0.05

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** 0..1 from a string (stable across runs and machines). */
export const kbRandom = (text: string): number => parseInt(hashString(text).slice(-6), 36) / 36 ** 6

/** A rectangle forced inside the picture (size kept when it fits). */
export function fitRect(r: KbRect): KbRect {
  const w = clamp(r.w, KB_MIN_SIZE, 1)
  const h = clamp(r.h, KB_MIN_SIZE, 1)
  return { x: clamp(r.x, 0, 1 - w), y: clamp(r.y, 0, 1 - h), w, h }
}

const centred = (s: number): KbRect => ({ x: (1 - s) / 2, y: (1 - s) / 2, w: s, h: s })

/**
 * The start and end framing for a clip. Same inputs -> same result. `seed` and `clipId` make "randomise per clip" stable:
 * every clip gets its own pick, and it does not change when other clips are added or removed.
 */
export function kenBurnsRects(mode: KbMode, amount: number, seed: number, clipId: string): { from: KbRect; to: KbRect } {
  const a = clamp(amount, 0, KB_MAX_AMOUNT)
  const r = (k: string): number => kbRandom(`kb|${seed}|${clipId}|${k}`)
  let m: Exclude<KbMode, 'auto'>
  if (mode === 'auto') m = (['in', 'out', 'pan'] as const)[Math.min(2, Math.floor(r('mode') * 3))]
  else m = mode
  const s = 1 - a
  // The tight framing sits near the centre, shifted by up to half the free space in a random direction (the picture's
  // centre is where faces usually are, so the move stays gentle).
  const free = 1 - s
  const tight = (k: string): KbRect => fitRect({ x: free / 2 + (r(`${k}x`) - 0.5) * free * 0.6, y: free / 2 + (r(`${k}y`) - 0.5) * free * 0.6, w: s, h: s })
  if (m === 'in') return { from: centred(1), to: tight('in') }
  if (m === 'out') return { from: tight('out'), to: centred(1) }
  // Pan: a slightly zoomed framing (at least a third of the amount) drifting from one side towards the other.
  const ps = 1 - Math.max(a, KB_MAX_AMOUNT / 3) * 0.8
  const room = 1 - ps
  const horizontal = r('axis') < 0.5
  const flip = r('dir') < 0.5
  const lo = room * 0.05
  const hi = room * 0.95
  const along = flip ? [hi, lo] : [lo, hi]
  const across = room * (0.3 + r('across') * 0.4)
  return horizontal
    ? { from: fitRect({ x: along[0], y: across, w: ps, h: ps }), to: fitRect({ x: along[1], y: across, w: ps, h: ps }) }
    : { from: fitRect({ x: across, y: along[0], w: ps, h: ps }), to: fitRect({ x: across, y: along[1], w: ps, h: ps }) }
}

/** The crop keyframes (start at 0, end at `duration`, ease in-out by default) for two framings. */
export function kenBurnsKeys(from: KbRect, to: KbRect, duration: number, easing: 'linear' | 'inOut' | 'in' | 'out' = 'inOut'): KeyframeMap {
  const f = fitRect(from)
  const t = fitRect(to)
  const end = Math.max(0.05, duration)
  const pair = (prop: 'cropX' | 'cropY' | 'cropW' | 'cropH', a: number, b: number) => cleanKeys(prop, [{ t: 0, v: a, e: { k: easing } }, { t: end, v: b, e: { k: 'linear' } }])
  return { cropX: pair('cropX', f.x, t.x), cropY: pair('cropY', f.y, t.y), cropW: pair('cropW', f.w, t.w), cropH: pair('cropH', f.h, t.h) }
}

/** The start and end framing a clip's crop keyframes currently hold (null when it has no complete crop animation). */
export function framingsOf(kf: KeyframeMap | undefined): { from: KbRect; to: KbRect } | null {
  if (!kf?.cropX?.length || !kf.cropY?.length || !kf.cropW?.length || !kf.cropH?.length) return null
  const first = (k: NonNullable<KeyframeMap['cropX']>): number => k[0].v
  const last = (k: NonNullable<KeyframeMap['cropX']>): number => k[k.length - 1].v
  return {
    from: { x: first(kf.cropX), y: first(kf.cropY), w: first(kf.cropW), h: first(kf.cropH) },
    to: { x: last(kf.cropX), y: last(kf.cropY), w: last(kf.cropW), h: last(kf.cropH) }
  }
}
