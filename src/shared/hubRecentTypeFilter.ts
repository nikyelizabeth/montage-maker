/**
 * Home "Recent projects" type filter (UX-home-recent-filter-by-type).
 * Empty selection = all types. Pure helpers; persistence lives in the renderer store.
 */
import { RECENT_KIND_LABEL, recentKind, type RecentMeta } from './recentMeta'
import { WORKSPACE_MODES, type WorkspaceMode } from './workspaceMode'

export const RECENT_TYPE_KINDS: readonly WorkspaceMode[] = ['video', 'music', 'combined']

/** Reads a stored selection; unknown values are dropped. Empty = all types. */
export function parseRecentTypeFilter(raw: string | null): WorkspaceMode[] {
  if (!raw) return []
  try {
    const v: unknown = JSON.parse(raw)
    if (!Array.isArray(v)) return []
    const out: WorkspaceMode[] = []
    const seen = new Set<WorkspaceMode>()
    for (const x of v) {
      if (typeof x !== 'string') continue
      const k = WORKSPACE_MODES.find((m) => m === x)
      if (!k || seen.has(k)) continue
      seen.add(k)
      out.push(k)
    }
    // All three selected is stored as "all" (empty).
    if (out.length >= RECENT_TYPE_KINDS.length) return []
    return out
  } catch {
    return []
  }
}

export function isAllRecentTypes(sel: readonly WorkspaceMode[]): boolean {
  return sel.length === 0
}

/** Toggle one kind. From "all", choosing a kind starts a single-type filter. */
export function toggleRecentTypeFilter(sel: readonly WorkspaceMode[], kind: WorkspaceMode): WorkspaceMode[] {
  if (isAllRecentTypes(sel)) return [kind]
  if (sel.includes(kind)) {
    const next = sel.filter((k) => k !== kind)
    return next
  }
  const next = [...sel, kind]
  if (next.length >= RECENT_TYPE_KINDS.length) return []
  return next
}

export function clearRecentTypeFilter(): WorkspaceMode[] {
  return []
}

/** Control label: "Type", "Type: Music", or "Type: 2 types". */
export function recentTypeFilterLabel(sel: readonly WorkspaceMode[]): string {
  if (isAllRecentTypes(sel)) return 'Type'
  if (sel.length === 1) return `Type: ${RECENT_KIND_LABEL[sel[0]]}`
  return `Type: ${sel.length} types`
}

/** Counts per studio kind over the given files (defaults missing meta to Video). */
export function countRecentByKind(files: readonly string[], meta: RecentMeta | undefined): Record<WorkspaceMode, number> {
  const out: Record<WorkspaceMode, number> = { video: 0, music: 0, combined: 0 }
  for (const f of files) out[recentKind(meta, f)]++
  return out
}

/** Keeps files whose kind is in `sel`; empty `sel` keeps all. */
export function filterRecentByTypes(files: readonly string[], meta: RecentMeta | undefined, sel: readonly WorkspaceMode[]): string[] {
  if (isAllRecentTypes(sel)) return [...files]
  const want = new Set(sel)
  return files.filter((f) => want.has(recentKind(meta, f)))
}

/** Empty-filter title, e.g. "No Music projects yet". */
export function recentTypeFilterEmptyTitle(sel: readonly WorkspaceMode[]): string {
  if (isAllRecentTypes(sel)) return 'No recent projects yet'
  if (sel.length === 1) return `No ${RECENT_KIND_LABEL[sel[0]]} projects yet`
  if (sel.length === 2) return `No ${RECENT_KIND_LABEL[sel[0]]} or ${RECENT_KIND_LABEL[sel[1]]} projects yet`
  return 'No projects of these types yet'
}
