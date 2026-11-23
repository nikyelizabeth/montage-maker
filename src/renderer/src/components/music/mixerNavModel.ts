/**
 * MIX-v3-pin-search-nav (Mixer V3 items 4, 5, 17): pure helpers for the channel search, the overview navigator and the channel
 * nav sidebar (bookmarks + recent history). View state only: nothing here touches the project or the sound.
 */

/** Strip count the recent-history list keeps (newest first). */
export const NAV_HISTORY_MAX = 4

/**
 * Channel search: a strip matches when every word of the query is found in its name (case-insensitive), or the query is its
 * track number. A plain number ("6", "808") matches the track number OR the name ("808 Kick"); "#6" matches the number only.
 * An empty query matches everything.
 */
export function channelMatches(name: string, number: number, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  if (/^#\d+$/.test(q)) return Number(q.slice(1)) === number
  const n = name.toLowerCase()
  if (/^\d+$/.test(q) && Number(q) === number) return true
  return q.split(/\s+/).every((w) => n.includes(w))
}

/** Newest first, no duplicates, at most `max` entries. */
export function pushHistory(list: readonly string[], id: string, max = NAV_HISTORY_MAX): string[] {
  return [id, ...list.filter((x) => x !== id)].slice(0, Math.max(0, max))
}

export function toggleBookmark(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
}

/** Keeps only ids of tracks that still exist (removed tracks drop out of bookmarks / history / pins). */
export function pruneIds(list: readonly string[], existing: readonly string[]): readonly string[] {
  const keep = new Set(existing)
  return list.every((x) => keep.has(x)) ? list : list.filter((x) => keep.has(x))
}

/** Stored sidebar preference: off unless the profile turned it on (beginner Mixing stays clean). */
export function parseNavOpen(raw: unknown): boolean {
  return raw === true
}
