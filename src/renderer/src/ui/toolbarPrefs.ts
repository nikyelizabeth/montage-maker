/** Per-profile toolbar customization (UI preferences only, never project data). */
export type ToolbarPrefs = { hidden: string[]; order: string[] }

export const EMPTY_TOOLBAR_PREFS: ToolbarPrefs = { hidden: [], order: [] }

/** Parses stored prefs defensively: anything malformed becomes "no customization". */
export function parseToolbarPrefs(raw: string | null | undefined): ToolbarPrefs {
  try {
    const v = JSON.parse(raw ?? '') as Partial<ToolbarPrefs>
    const strs = (a: unknown): string[] => (Array.isArray(a) ? a.filter((s): s is string => typeof s === 'string') : [])
    return { hidden: strs(v.hidden), order: strs(v.order) }
  } catch {
    return EMPTY_TOOLBAR_PREFS
  }
}

/**
 * Applies a profile's order and visibility to toolbar items. Unknown ids in the prefs are ignored; items the prefs
 * do not mention (e.g. added by an update) keep their default place after the ordered ones and stay visible, so no
 * feature is ever lost. Hidden items stay reachable through Ctrl K.
 */
export function applyToolbarPrefs<T extends { id: string }>(items: T[], prefs: ToolbarPrefs): T[] {
  const hidden = new Set(prefs.hidden)
  const rank = new Map(prefs.order.map((id, i) => [id, i]))
  const known = items.filter((it) => rank.has(it.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
  const rest = items.filter((it) => !rank.has(it.id))
  return [...known, ...rest].filter((it) => !hidden.has(it.id))
}

/** Moves `id` one step (-1 earlier, +1 later) within `ids`; returns the new order. */
export function moveToolbarItem(ids: string[], id: string, delta: -1 | 1): string[] {
  const i = ids.indexOf(id)
  const j = i + delta
  if (i < 0 || j < 0 || j >= ids.length) return ids
  const out = ids.slice()
  ;[out[i], out[j]] = [out[j], out[i]]
  return out
}
