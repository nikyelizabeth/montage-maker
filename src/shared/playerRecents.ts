import type { PlayerItem } from './player'

/** How many recent player items the launcher lists. */
export const MAX_PLAYER_RECENTS = 8

/**
 * Recent player items (HM-1). Kept in memory for the session only: nothing is written to disk, and the list is emptied when the
 * app locks. Items from protected (locked / hidden / decoy) Library areas, and `mmlib:` paths, are never remembered.
 */
export function addPlayerRecents(list: readonly PlayerItem[], items: readonly PlayerItem[], isProtected: (p: string) => boolean): PlayerItem[] {
  const fresh = items.filter((x) => !!x.path && !x.path.startsWith('mmlib:') && !isProtected(x.path))
  const seen = new Set<string>()
  const out: PlayerItem[] = []
  for (const x of [...fresh.slice().reverse(), ...list]) {
    if (seen.has(x.path)) continue
    seen.add(x.path)
    out.push(x)
    if (out.length >= MAX_PLAYER_RECENTS) break
  }
  return out
}

/** The same list with protected items removed (when a protected area locks). */
export function dropProtectedRecents(list: readonly PlayerItem[], isProtected: (p: string) => boolean): PlayerItem[] {
  return list.filter((x) => !x.path.startsWith('mmlib:') && !isProtected(x.path))
}
