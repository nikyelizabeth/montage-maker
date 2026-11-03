/**
 * Preview transport rates (C1). Pure: shared by the engine, the editor's command parser and the pop-out windows.
 * The rate is a speed multiplier of the preview clock (never part of a project or an export).
 */
export const PLAY_RATES: readonly number[] = [0.25, 0.5, 1, 1.5, 2, 4]
export const DEFAULT_RATE = 1
/** Above this the video elements stop playing and follow the clock by seeking (the audio is muted from any rate other than 1). */
export const MAX_NATIVE_RATE = 2

export type PlayDir = 1 | -1

export const isPlayRate = (r: unknown): r is number => typeof r === 'number' && PLAY_RATES.includes(r)

/** The nearest listed rate to `r` (the default for anything that is not a finite number). */
export function nearestRate(r: unknown): number {
  if (typeof r !== 'number' || !Number.isFinite(r)) return DEFAULT_RATE
  let best = DEFAULT_RATE
  let d = Infinity
  for (const x of PLAY_RATES) {
    const e = Math.abs(x - r)
    if (e < d) {
      d = e
      best = x
    }
  }
  return best
}

/** One step slower (-1) or faster (+1) in `PLAY_RATES`; stays at the ends. */
export function stepRate(current: number, step: -1 | 1): number {
  const i = PLAY_RATES.indexOf(nearestRate(current))
  return PLAY_RATES[Math.max(0, Math.min(PLAY_RATES.length - 1, i + step))]!
}

/** Speed readout: `1x`, `0.25x`, `1.5x`. */
export const rateLabel = (r: number): string => `${nearestRate(r)}x`

/** Which speed buttons can act at `current` (Slower/Faster stop at the ends; Reset only off the default). */
export function rateButtons(current: number): { slower: boolean; faster: boolean; reset: boolean } {
  const r = nearestRate(current)
  return { slower: r > PLAY_RATES[0]!, faster: r < PLAY_RATES[PLAY_RATES.length - 1]!, reset: r !== DEFAULT_RATE }
}

/** A clock reading from its anchor: `base + dir * rate * elapsed`, kept inside `[0, duration]`. */
export function clockAt(base: number, dir: PlayDir, rate: number, elapsed: number, duration: number): number {
  return Math.min(duration, Math.max(0, base + dir * rate * elapsed))
}

/**
 * Reverse plays by showing every frame the clock passes, one seek at a time. When a seek takes longer than a frame the
 * clock has moved on and frames are dropped: true when the frame shown last (`prev`) and this one (`cur`) are more than
 * one apart at a speed of 1x or less (above 1x frames are skipped by design, so the note would say nothing).
 */
export const reverseSkipped = (prev: number, cur: number, rate: number): boolean => rate <= 1 && prev - cur >= 2

/** Frame number on the clock at `t` (the frame whose picture is on screen). */
export const frameAt = (t: number, fps: number): number => Math.floor(t * fps + 1e-6)

/** Whether a playing clock has reached the end it is heading for (so it cannot stay stuck there). */
export const atBoundary = (t: number, dir: PlayDir, duration: number): boolean => (dir > 0 ? t >= duration : t <= 0)
