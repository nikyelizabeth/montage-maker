/**
 * MX-1b: pure fader rules for the mixer (no DOM, no audio). Pointer gestures for faders and pan knobs (grab threshold for touch
 * and pen, Ctrl/Cmd fine drag), keyboard and wheel nudges, and the gain targets of a multi-strip move that keeps the offsets
 * between the selected strips. Components feed these functions; the audio path never sees them.
 */

export type PointerKind = 'mouse' | 'pen' | 'touch'

/** Fine drag (Ctrl/Cmd held) moves a fader this fraction as far as the pointer. */
export const FINE_FACTOR = 0.1
/** Keyboard and wheel step in fader position (0..1); Shift multiplies by 10, Ctrl/Cmd makes a fine step. */
export const NUDGE_STEP = 0.01
export const FINE_NUDGE_STEP = 0.001

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Px a pointer must travel before a drag engages: touch and pen can start a scroll or a tap, so they wait for a real move. */
export const grabThresholdPx = (kind: PointerKind): number => (kind === 'touch' ? 8 : kind === 'pen' ? 3 : 0)

/** One pointer sample. `frac` is where the pointer sits on the control's track (0..1, absolute). */
export interface PointerSample {
  id: number
  kind: PointerKind
  x: number
  y: number
  frac: number
  fine: boolean
  vertical: boolean
  lenPx: number
}

export interface DragState {
  id: number
  kind: PointerKind
  x0: number
  y0: number
  engaged: boolean
  fine: boolean
  vertical: boolean
  lenPx: number
  /** Value (0..1) when the current anchor was set, and the pointer axis position at that moment (up/right is larger). */
  anchorFrac: number
  anchorAxis: number
  /** Last value this gesture produced. */
  lastFrac: number
}

/** Pointer position along the control's axis: up or right is larger. */
const axis = (p: Pick<PointerSample, 'x' | 'y' | 'vertical'>): number => (p.vertical ? -p.y : p.x)

/** Starts a drag on `p`; `current` is the control's value (0..1) before the gesture. Nothing changes until the threshold is passed. */
export function dragBegin(p: PointerSample, current: number): DragState {
  return {
    id: p.id,
    kind: p.kind,
    x0: p.x,
    y0: p.y,
    engaged: false,
    fine: p.fine,
    vertical: p.vertical,
    lenPx: p.lenPx,
    anchorFrac: clamp01(current),
    anchorAxis: axis(p),
    lastFrac: clamp01(current)
  }
}

/**
 * One pointer move. Returns the new value (0..1) to apply, or `null` when nothing should change: another pointer's move, or a
 * touch/pen move still inside the grab threshold. Absolute mode jumps to the pointer; fine mode moves `FINE_FACTOR` of the
 * pointer travel from the anchor. Switching fine on or off mid-drag re-anchors at the current value, so it never jumps.
 */
export function dragMove(s: DragState, p: PointerSample): { state: DragState; frac: number | null } {
  if (p.id !== s.id) return { state: s, frac: null }
  if (!s.engaged && Math.hypot(p.x - s.x0, p.y - s.y0) < grabThresholdPx(s.kind)) return { state: s, frac: null }
  let st: DragState = s
  if (!st.engaged) {
    // first engagement keeps the gesture's start as the anchor, so travel made inside the threshold still counts in fine mode
    st = { ...st, engaged: true, fine: p.fine, vertical: p.vertical, lenPx: p.lenPx }
  } else if (p.fine !== st.fine) {
    st = { ...st, fine: p.fine, lenPx: p.lenPx, anchorFrac: st.lastFrac, anchorAxis: axis(p) }
  }
  const frac = st.fine && st.lenPx > 0 ? clamp01(st.anchorFrac + ((axis(p) - st.anchorAxis) / st.lenPx) * FINE_FACTOR) : clamp01(p.frac)
  st = { ...st, lastFrac: frac }
  return { state: st, frac }
}

/** A keyboard or wheel step: `steps` notches (negative lowers), Ctrl/Cmd for a fine step. Clamped to 0..1. */
export function nudgeFrac(frac: number, steps: number, fine: boolean): number {
  return clamp01(frac + steps * (fine ? FINE_NUDGE_STEP : NUDGE_STEP))
}

/**
 * Gains of a move over the selected strips. `starts` holds each selected track's gain before the gesture; the dragged strip is
 * `anchorId`. A relative move (`alt` false) adds the anchor's change to every selected strip, so the offsets between them are
 * kept; each result is clamped to [min, max] (a strip at a limit stops, the others keep moving). With `alt` every selected strip
 * is set to the same value. Negative infinity (the fader bottom) is a valid input and clamps to `min`.
 */
export function groupGains(
  starts: Readonly<Record<string, number>>,
  anchorId: string,
  value: number,
  alt: boolean,
  min: number,
  max: number
): Record<string, number> {
  const clampDb = (v: number): number => Math.max(min, Math.min(max, v))
  const delta = value - (starts[anchorId] ?? value)
  const out: Record<string, number> = {}
  for (const [id, db] of Object.entries(starts)) {
    if (id === anchorId || alt) out[id] = clampDb(value)
    else out[id] = clampDb(db + delta)
  }
  return out
}
