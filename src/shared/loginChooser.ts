// The profile tiles on the login / lock screen. Pure: main builds the list from the registry's VISIBLE entries,
// the renderer only draws it. Hidden profiles are not in the registry's visible list and never reach this code.
import { listedNow } from './privacy'
import type { VisibleEntry } from './profiles'

/** All a tile may carry: name, avatar and the protected flag. Never a path, a recent project or anything from inside a profile. */
export interface ChooserTile {
  id: string
  displayName: string
  avatar?: string
  /** true/false for the signed-in profile; null for the others (their lock state lives inside their own folder, which is not read here). */
  protected: boolean | null
}

/** The most tiles shown (same cap as the picker window). */
export const CHOOSER_MAX = 6

/** Listed profiles only (profiles set to "unlisted" or expired "for a while" are not shown), most recently used first, the own profile first. */
export function chooserTiles(entries: readonly VisibleEntry[], selfId: string, selfProtected: boolean, now: number): ChooserTile[] {
  const shown = entries
    .filter((e) => e.id === selfId || listedNow(e, now))
    .sort((a, b) => (a.id === selfId ? -1 : b.id === selfId ? 1 : b.lastUsed - a.lastUsed))
    .slice(0, CHOOSER_MAX)
  return shown.map((e) => {
    const t: ChooserTile = { id: e.id, displayName: e.displayName, protected: e.id === selfId ? selfProtected : null }
    if (e.avatar) t.avatar = e.avatar
    return t
  })
}

/** Next tile index for an arrow key (wraps); null when the key is not an arrow. */
export function chooserMove(key: string, index: number, count: number): number | null {
  if (count <= 0) return null
  if (key === 'ArrowRight' || key === 'ArrowDown') return (index + 1) % count
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (index - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}
