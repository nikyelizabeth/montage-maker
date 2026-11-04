import { clamp, type PlayerItem } from './player'

/**
 * Comparison viewing (MP-3): two items in the one player, side by side or with a wipe divider. Pure rules only; the DOM work
 * is in `MediaPlayer.tsx` / `playerCompare.tsx`. Nothing here is saved: a compare is a player-only view of two files.
 */

export type CompareLayout = 'side' | 'wipe'
export type CompareAudio = 'a' | 'b'

/** Where the wipe divider starts and how far one key press moves it (fraction of the width). */
export const WIPE_DEFAULT = 0.5
export const WIPE_STEP = 0.02
export const WIPE_STEP_FINE = 0.005

/** The wipe position is kept for this session only (module memory; never localStorage). */
let sessionWipe = WIPE_DEFAULT
export const getSessionWipe = (): number => sessionWipe
export const setSessionWipe = (p: number): void => {
  sessionWipe = clampWipe(p)
}

export const clampWipe = (p: number): number => (Number.isFinite(p) ? clamp(p, 0, 1) : WIPE_DEFAULT)

/** The divider position for a pointer at `clientX` over a box starting at `left` and `width` wide. */
export function wipeFromPointer(clientX: number, left: number, width: number): number {
  if (!(width > 0)) return WIPE_DEFAULT
  return clampWipe((clientX - left) / width)
}

/** The divider after a Left/Right key (`dir` -1 / 1; `fine` for Shift). */
export const nudgeWipe = (p: number, dir: -1 | 1, fine = false): number => clampWipe(Math.round((clampWipe(p) + dir * (fine ? WIPE_STEP_FINE : WIPE_STEP)) * 10000) / 10000)

/**
 * The geometry of a wipe: B is shown right of the divider, A left of it. `clip` is the CSS inset that hides B's left part;
 * `percent` is the divider's left edge.
 */
export function wipeGeometry(p: number): { percent: number; clip: string } {
  const q = clampWipe(p)
  const percent = Math.round(q * 10000) / 100
  return { percent, clip: `inset(0 0 0 ${percent}%)` }
}

export interface Drift {
  /** B minus A, seconds. */
  drift: number
  /** More than one frame apart: B should be moved to A. */
  correct: boolean
}

/** How far B is from A, and whether it is more than one frame at `fps` (30 when unknown) away. */
export function syncDrift(a: number, b: number, fps: number | null | undefined): Drift {
  const rate = fps && Number.isFinite(fps) && fps > 0 ? fps : 30
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { drift: 0, correct: false }
  const drift = b - a
  return { drift, correct: Math.abs(drift) > 1 / rate + 1e-9 }
}

/** The time B should show for A at `a`: the shorter side holds its last frame (a hair before its end, so it stays decoded). */
export function holdTime(a: number, bDuration: number | null | undefined): number {
  const t = Math.max(0, Number.isFinite(a) ? a : 0)
  if (!bDuration || !Number.isFinite(bDuration) || bDuration <= 0) return t
  return Math.min(t, Math.max(0, bDuration - 0.001))
}

/** Items that can be the other side: pictures, GIFs and videos (not sounds), other than A itself. */
export function compareCandidates(items: PlayerItem[], index: number): { item: PlayerItem; at: number }[] {
  const a = items[index]
  return items.flatMap((item, at) => (at !== index && item.kind !== 'audio' && item.path !== a?.path ? [{ item, at }] : []))
}

/** Why Compare is not available for this item, or null. */
export function compareRefusal(a: PlayerItem | undefined, unlocked = true): string | null {
  if (!unlocked) return 'Unlock the app first. Protected items are only compared in an unlocked session.'
  if (!a) return 'There is nothing to compare.'
  if (a.kind === 'audio') return 'Compare is for videos, GIFs and pictures.'
  return null
}

/** The note shown when the two differ in size: both are fitted into the same box. */
export function sizeNote(a: { w: number; h: number } | null, b: { w: number; h: number } | null): string | null {
  if (!a || !b || !a.w || !a.h || !b.w || !b.h) return null
  if (a.w === b.w && a.h === b.h) return null
  return `A is ${a.w} × ${a.h} and B is ${b.w} × ${b.h}: both are fitted into the same box, so the smaller one is scaled up and edges may look softer.`
}
