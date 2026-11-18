/**
 * J/K/L shuttle for the video preview (TL-keymap-ui).
 * Pure next-state helpers; PreviewPlayer applies them through the existing engine
 * (play / playReverse / pause / setRate / setDir / step). Never touches the RT audio thread.
 *
 * Thread: renderer UI only. K-held is set only from a physical K keydown (PreviewPlayer),
 * cleared on keyup / blur / visibilitychange — never from the shuttleStop command itself.
 */
import { nearestRate } from '../../../shared/transport'

/** Accelerate ladder for shuttle (subset of PLAY_RATES; matches trim dynamic rates). */
export const SHUTTLE_RATES: readonly number[] = [1, 2, 4]

export type ShuttleSnap = {
  playing: boolean
  /** Clock direction: +1 forward, −1 reverse. */
  dir: 1 | -1
  rate: number
}

export type ShuttleAction =
  | { type: 'pause' }
  | { type: 'play'; dir: 1 | -1; rate: number }
  | { type: 'step'; frames: -1 | 1 }

let heldK = false

export function setShuttleKHeld(held: boolean): void {
  heldK = held
}

export function isShuttleKHeld(): boolean {
  return heldK
}

function nearestShuttleRate(rate: number): number {
  const r = nearestRate(rate)
  let best = SHUTTLE_RATES[0]!
  let d = Infinity
  for (const x of SHUTTLE_RATES) {
    const e = Math.abs(x - r)
    if (e < d) {
      d = e
      best = x
    }
  }
  return best
}

/**
 * Next shuttle action for J / K / L.
 * K stops (pause only — does not seek). While K is held, J/L frame-step instead of shuttling.
 */
export function nextShuttle(which: 'j' | 'k' | 'l', snap: ShuttleSnap, kHeld: boolean = heldK): ShuttleAction {
  if (which === 'k') return { type: 'pause' }
  if (kHeld) return { type: 'step', frames: which === 'j' ? -1 : 1 }
  const want: 1 | -1 = which === 'l' ? 1 : -1
  if (!snap.playing) return { type: 'play', dir: want, rate: 1 }
  if (snap.dir === want) {
    const cur = nearestShuttleRate(snap.rate)
    const ix = SHUTTLE_RATES.indexOf(cur)
    const rate = SHUTTLE_RATES[Math.min(Math.max(ix, 0) + 1, SHUTTLE_RATES.length - 1)]!
    return { type: 'play', dir: want, rate }
  }
  const cur = nearestShuttleRate(snap.rate)
  const ix = SHUTTLE_RATES.indexOf(cur)
  if (ix > 0) return { type: 'play', dir: snap.dir, rate: SHUTTLE_RATES[ix - 1]! }
  return { type: 'play', dir: want, rate: 1 }
}

/** Test helper. */
export function resetShuttleForTests(): void {
  heldK = false
}
