/**
 * Placing a new text from the preview (spec §21): a box from a click or a drag inside its target
 * (the whole frame or one panel), and when it shows. Pure; points and targets are 0..1 of the frame,
 * boxes 0..1 of their target (as `TextScript` stores them).
 */

export interface Frac {
  x: number
  y: number
  w: number
  h: number
}

/** Default box (0..1 of its target) for a click: smaller than the target, roomier inside a panel. */
export const CLICK_BOX = { frame: { w: 0.5, h: 0.2 }, panel: { w: 0.8, h: 0.3 } } as const

/** The smallest box a drag makes (0..1 of its target). */
export const MIN_BOX = 0.04

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** A frame point (0..1) as a point of the target (0..1, may lie outside). */
function local(t: Frac, fx: number, fy: number): { x: number; y: number } {
  return { x: t.w > 0 ? (fx - t.x) / t.w : 0, y: t.h > 0 ? (fy - t.y) / t.h : 0 }
}

/** A box of `size` centred on frame point (fx, fy), moved (not shrunk) to lie inside the target. */
export function boxAtPoint(fx: number, fy: number, target: Frac, size: { w: number; h: number }): Frac {
  const w = clamp(size.w, MIN_BOX, 1)
  const h = clamp(size.h, MIN_BOX, 1)
  const c = local(target, fx, fy)
  return { x: clamp(c.x - w / 2, 0, 1 - w), y: clamp(c.y - h / 2, 0, 1 - h), w, h }
}

/** The box dragged from frame point a to b, cut to the target, at least `min` each way (grown away from the edges). */
export function boxFromDrag(ax: number, ay: number, bx: number, by: number, target: Frac, min = MIN_BOX): Frac {
  const a = local(target, ax, ay)
  const b = local(target, bx, by)
  const span = (p: number, q: number): [number, number] => {
    let lo = clamp(Math.min(p, q), 0, 1)
    let hi = clamp(Math.max(p, q), 0, 1)
    if (hi - lo < min) {
      const mid = (lo + hi) / 2
      lo = clamp(mid - min / 2, 0, 1 - min)
      hi = lo + min
    }
    return [lo, hi]
  }
  const [x0, x1] = span(a.x, b.x)
  const [y0, y1] = span(a.y, b.y)
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/**
 * When a new text shows: from frame `F` (the playhead) for `want` seconds, inside a stretch of
 * `length` seconds starting at `from` (the montage, or the panel's scene). Near the stretch's end
 * it starts earlier so it still covers the playhead. `lead` (seconds) starts it that much (whole
 * frames, rounded up) before the playhead, e.g. its fade-in, so the playhead frame isn't mid-fade;
 * never before the stretch's start. `start` is from the stretch's start, on a frame; `into` is how
 * far the playhead is into the new text (seconds) — less than `lead` when there was no room.
 */
export function newTextTiming(
  F: number,
  fps: number,
  from: number,
  length: number,
  want = 4,
  lead = 0
): { start: number; span: number; into: number } {
  const span = Math.max(1 / fps, Math.min(want, length))
  const f0 = Math.round(from * fps)
  const last = Math.max(0, Math.floor((length - span) * fps + 1e-6))
  const at = F - f0
  const s = clamp(at - Math.max(0, Math.ceil(lead * fps - 1e-6)), 0, last)
  return { start: s / fps, span, into: Math.max(0, at - s) / fps }
}

/**
 * The fade-in for a new text made at the playhead: `fade`, or none when the text couldn't start a
 * full fade before the playhead (at the very start of its stretch), so the playhead frame shows it.
 */
export const newTextFadeIn = (into: number, fade: number): number => (into + 1e-6 >= fade ? fade : 0)

/**
 * The fade-out for a new text made at the playhead, `into` seconds into its `span`: `fade`, or none
 * when the playhead lies inside the last `fade` seconds (a text made near the end of its stretch),
 * so the playhead frame shows it fully.
 */
export const newTextFadeOut = (into: number, span: number, fade: number): number => (span - into + 1e-6 >= fade ? fade : 0)

/** A title's font size that fits a smaller target: full size over half the frame or more, less inside small panels. */
export function sizeForTarget(size: number, target: Frac): number {
  return Math.max(8, Math.round(size * Math.min(1, 2 * Math.min(target.w, target.h))))
}
