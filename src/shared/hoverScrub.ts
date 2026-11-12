import { STRIP_FRAMES } from './timelineVisual'

/*
 * Hover-scrub previews (SE-1). Pure rules shared by the media pool, Library, Storyboard, Convert cards and the tests:
 * moving the pointer across a card picks one of the cached filmstrip frames (the same picture the timeline uses, built
 * from a few keyframe seeks, never a live decode); audio cards play a short snippet only when allowed.
 */

/** Shortest video worth scrubbing (the filmstrip itself needs more than half a second). */
export const SCRUB_MIN_SECONDS = 1

/** Which filmstrip frame the pointer is over: `x` inside a card that starts at `left` and is `width` wide. */
export function scrubFrame(x: number, left: number, width: number, frames: number = STRIP_FRAMES): number {
  if (!(width > 0) || !(frames > 0)) return 0
  const f = (x - left) / width
  return Math.min(frames - 1, Math.max(0, Math.floor(f * frames)))
}

/**
 * Timeline clip hover: the pointer at timeline second `t` over a clip that spans [x0, x1) and starts `inPoint` seconds
 * into its source. Returns the source time under the pointer (looping like the strip tiles) and the strip frame
 * showing it, or null when the pointer is outside the clip or the source length is unknown.
 */
export function clipHoverFrame(t: number, x0: number, x1: number, inPoint: number, natural: number, frames: number = STRIP_FRAMES): { source: number; frame: number } | null {
  if (!(natural > 0) || !(t >= x0) || !(t < x1)) return null
  const source = (((inPoint + (t - x0)) % natural) + natural) % natural
  return { source, frame: Math.min(frames - 1, Math.max(0, Math.floor((source / natural) * frames))) }
}

/** One frame left (-1) or right (+1) from the keyboard, kept inside the strip. */
export function scrubStep(frame: number, dir: -1 | 1, frames: number = STRIP_FRAMES): number {
  return Math.min(frames - 1, Math.max(0, Math.round(frame) + dir))
}

/** Where a frame sits in the wide strip picture, as a CSS background-position percentage (0 to 100). */
export function scrubBackgroundX(frame: number, frames: number = STRIP_FRAMES): number {
  return frames > 1 ? (Math.min(frames - 1, Math.max(0, frame)) / (frames - 1)) * 100 : 0
}

/** Whether a card can scrub: a plain video of useful length (GIFs, photos and audio have their own previews). */
export function canScrub(kind: string, duration: number | undefined, missing?: boolean): boolean {
  return kind === 'video' && !missing && typeof duration === 'number' && duration >= SCRUB_MIN_SECONDS
}

/** The short snippet an audio card plays: a few seconds from the middle of the file (clamped for short files). */
export const SNIPPET_SECONDS = 4
export function snippetWindow(duration: number | undefined): { start: number; length: number } {
  const d = typeof duration === 'number' && duration > 0 ? duration : 0
  const length = Math.min(SNIPPET_SECONDS, d || SNIPPET_SECONDS)
  const start = d > length ? Math.max(0, d / 2 - length / 2) : 0
  return { start, length }
}

/** A snippet plays only when the setting is on and nothing else makes sound (transport playing or recording). */
export function snippetAllowed(setting: 'on' | 'off' | undefined, transportPlaying: boolean): boolean {
  return setting === 'on' && !transportPlaying
}
