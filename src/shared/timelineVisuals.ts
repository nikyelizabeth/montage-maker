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

/** Height of the time ruler in pixels (Video canvas and Arrangement ruler row). */
export const RULER_H = 18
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
