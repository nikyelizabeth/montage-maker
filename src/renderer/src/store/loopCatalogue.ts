/**
 * In-window Loop browser catalogue for Arrangement drop resolution (REACH-03).
 * Pack loops sit outside the Library index; Library asset ids still resolve via libraryAudioRefs first.
 */
import type { LoopEntry } from '../../../shared/music/loopBrowser'
import { loopRefsFromIds } from '../../../shared/music/loopBrowser'
import { libraryAudioRefs } from './musicImport'

let catalogue: readonly LoopEntry[] = []

/** Host publishes the merged Library ∪ pack feed whenever it refreshes. */
export function setLoopCatalogue(loops: readonly LoopEntry[]): void {
  catalogue = loops
}

export function getLoopCatalogue(): readonly LoopEntry[] {
  return catalogue
}

/**
 * Resolve drag ids to audio refs: Library assets first, then pack/loop catalogue rows.
 * Missing ids are skipped (same as libraryAudioRefs).
 */
export function audioRefsFromLoopOrLibraryIds(ids: readonly string[]): string[] {
  const fromLib = libraryAudioRefs([...ids])
  if (fromLib.length === ids.length) return fromLib
  const fromCat = loopRefsFromIds([...ids], catalogue)
  if (fromLib.length === 0) return fromCat
  const seen = new Set(fromLib.map((s) => s.replace(/\\/g, '/').toLowerCase()))
  const out = [...fromLib]
  for (const s of fromCat) {
    const k = s.replace(/\\/g, '/').toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(s)
  }
  return out
}
