/**
 * Music Video (Combined) timeline pane height: size the video band to its content so collapsing
 * panels does not leave empty space above the music tracks — without clipping the Video group header.
 */

/**
 * Pane height = chrome above the canvas body + content stack.
 * `chromeH` is toolbar + overview row + combined-ruler-slot (everything above `.tl-body`).
 * Counting only the toolbar left the ruler/overview eating the collapsed content and hid "▸ Video · N".
 */
export function combinedVideoPaneHeight(contentH: number, chromeH: number): number {
  const c = Number.isFinite(contentH) ? Math.max(0, Math.round(contentH)) : 0
  const chrome = Number.isFinite(chromeH) ? Math.max(0, Math.round(chromeH)) : 0
  return chrome + c
}

/** True when the music tracks area and the video pane share an edge (no gap > 1 px). */
export function combinedTracksTouchVideo(videoBottom: number, musicTop: number, tol = 1): boolean {
  if (![videoBottom, musicTop].every((n) => Number.isFinite(n))) return false
  return Math.abs(musicTop - videoBottom) <= Math.max(0, tol)
}

/**
 * Collapsed Video header stays on screen when the canvas body has at least `headerH` px
 * between the chrome bottom and the music band top (within `tol`).
 */
export function collapsedVideoHeaderVisible(args: {
  bodyTop: number
  bodyHeight: number
  musicTop: number
  headerH: number
  tol?: number
}): boolean {
  const tol = Number.isFinite(args.tol) ? Math.max(0, args.tol!) : 2
  const headerH = Number.isFinite(args.headerH) ? Math.max(0, args.headerH) : 0
  if (!headerH) return false
  if (![args.bodyTop, args.bodyHeight, args.musicTop].every((n) => Number.isFinite(n))) return false
  if (args.bodyHeight + tol < headerH) return false
  const headerBottom = args.bodyTop + headerH
  return headerBottom <= args.musicTop + tol
}
