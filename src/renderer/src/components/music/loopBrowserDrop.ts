import {
  decodeLoopBrowserDrag,
  loopRefsFromIds,
  type LoopEntry
} from '../../../../shared/music/loopBrowser'

/**
 * Drop helper for the loop browser (R14-loop-browser). Pure: no DOM / IPC.
 * Arrangement already imports `assets` drags via libraryAudioRefs; this path is for
 * a loop catalogue that may sit outside the Library index (installed packs).
 */
export function loopBrowserRefsFromDrag(
  raw: unknown,
  loops: readonly Pick<LoopEntry, 'id' | 'src'>[]
): string[] {
  return loopRefsFromIds(raw, loops)
}

/** Parse drag MIME JSON (or in-window id list) into loop ids. */
export function loopBrowserIdsFromDrag(raw: unknown): string[] {
  return decodeLoopBrowserDrag(raw)
}
