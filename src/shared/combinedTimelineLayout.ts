/**
 * Music Video (Combined) timeline pane height: size the video band to its content so collapsing
 * panels does not leave empty space above the music tracks.
 */

/** Toolbar + content stack; never reserves height for collapsed panel rows. */
export function combinedVideoPaneHeight(contentH: number, toolbarH: number): number {
  const c = Number.isFinite(contentH) ? Math.max(0, Math.round(contentH)) : 0
  const t = Number.isFinite(toolbarH) ? Math.max(0, Math.round(toolbarH)) : 0
  return t + c
}

/** True when the music tracks area and the video pane share an edge (no gap > 1 px). */
export function combinedTracksTouchVideo(videoBottom: number, musicTop: number, tol = 1): boolean {
  if (![videoBottom, musicTop].every((n) => Number.isFinite(n))) return false
  return Math.abs(musicTop - videoBottom) <= Math.max(0, tol)
}
