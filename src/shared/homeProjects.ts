/**
 * Home project visibility (UX-home-project-card-previews CP7–8).
 * Per-profile hide + pin lists; never deletes the project file. Pure helpers.
 */

/** Parses a stored path list; anything that is not a list of non-empty strings is dropped. */
export function parsePathList(raw: string | null): string[] {
  if (!raw) return []
  try {
    const v: unknown = JSON.parse(raw)
    if (!Array.isArray(v)) return []
    return [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0))]
  } catch {
    return []
  }
}

/** Hide a project from Home (stays in library / on disk / in recent). */
export function hideFromHome(hidden: readonly string[], file: string): string[] {
  if (!file || hidden.includes(file)) return [...hidden]
  return [...hidden, file]
}

/** Restore a previously hidden project to Home. */
export function restoreToHome(hidden: readonly string[], file: string): string[] {
  return hidden.filter((f) => f !== file)
}

/** Pin a project onto Home (from library / from computer). Also clears a hide entry. */
export function pinToHome(pinned: readonly string[], hidden: readonly string[], file: string): { pinned: string[]; hidden: string[] } {
  if (!file) return { pinned: [...pinned], hidden: [...hidden] }
  const nextPinned = pinned.includes(file) ? [...pinned] : [...pinned, file]
  return { pinned: nextPinned, hidden: restoreToHome(hidden, file) }
}

/** Unpin (does not hide; just drops an Add-from-library pin). */
export function unpinFromHome(pinned: readonly string[], file: string): string[] {
  return pinned.filter((f) => f !== file)
}

/**
 * Projects shown on Home: (recent ∪ pinned) minus hidden, newest-recent order first,
 * then pinned-only paths in pin order. Cap applied after merge.
 */
export function homeProjectFiles(recent: readonly string[], pinned: readonly string[], hidden: readonly string[], cap = 8): string[] {
  const hide = new Set(hidden)
  const out: string[] = []
  const seen = new Set<string>()
  for (const f of recent) {
    if (!f || hide.has(f) || seen.has(f)) continue
    out.push(f)
    seen.add(f)
    if (out.length >= cap) return out
  }
  for (const f of pinned) {
    if (!f || hide.has(f) || seen.has(f)) continue
    out.push(f)
    seen.add(f)
    if (out.length >= cap) return out
  }
  return out
}

/**
 * Candidates for Customize → Add → From library: recent ∪ pinned ∪ hidden (so removed
 * projects can be restored in one click). Order: hidden first (restore), then others.
 */
export function homeLibraryCandidates(recent: readonly string[], pinned: readonly string[], hidden: readonly string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const f of [...hidden, ...recent, ...pinned]) {
    if (!f || seen.has(f)) continue
    out.push(f)
    seen.add(f)
  }
  return out
}

export const REMOVE_FROM_HOME_CONFIRM = (name: string): string =>
  `Remove ${name} from Home? The project stays in your library and on disk.`
