/**
 * Per-recent-project card details (UX-home-recent-meta-and-kind): the studio a project was last saved or opened in and when.
 * Lives in the UI preferences next to `recent`, never in the project file. Old settings have none: the kind is then Video.
 */
import { parseWorkspaceMode, type WorkspaceMode } from './workspaceMode'

export interface RecentMetaEntry {
  kind: WorkspaceMode
  /** Epoch ms of the last save or open. */
  at: number
}
export type RecentMeta = Record<string, RecentMetaEntry>

export const RECENT_KIND_LABEL: Record<WorkspaceMode, string> = { video: 'Video', music: 'Music', combined: 'Music Video' }

/** Reads saved meta; anything unreadable is dropped. Only files still in `recent` are kept. */
export function normalizeRecentMeta(raw: unknown, recent: readonly string[]): RecentMeta | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const out: RecentMeta = {}
  for (const f of recent) {
    const e = (raw as Record<string, unknown>)[f]
    if (!e || typeof e !== 'object') continue
    const at = (e as { at?: unknown }).at
    out[f] = { kind: parseWorkspaceMode((e as { kind?: unknown }).kind), at: typeof at === 'number' && Number.isFinite(at) ? at : 0 }
  }
  return Object.keys(out).length ? out : undefined
}

/** The meta after `file` was saved or opened in `kind`; entries for files that left the recent list are dropped. */
export function touchRecentMeta(meta: RecentMeta | undefined, recent: readonly string[], file: string, kind: WorkspaceMode, now: number): RecentMeta {
  const out: RecentMeta = {}
  for (const f of recent) if (meta?.[f]) out[f] = meta[f]
  out[file] = { kind, at: now }
  return out
}

/** Old entries without meta are Video projects. */
export function recentKind(meta: RecentMeta | undefined, file: string): WorkspaceMode {
  return meta?.[file]?.kind ?? 'video'
}

/** "Just now", "5 min ago", "2 h ago", "Yesterday", "3 days ago", else a short date. Empty when the time is unknown. */
export function agoLabel(at: number | undefined, now: number): string {
  if (!at || at <= 0) return ''
  const min = Math.floor((now - at) / 60000)
  if (min < 1) return 'Just now'
  if (min < 60) return `${min} min ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.floor(h / 24)
  if (d === 1) return 'Yesterday'
  if (d < 7) return `${d} days ago`
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/** "<Kind> · <time ago>" (just the kind when the time is unknown). */
export function recentMetaLine(meta: RecentMeta | undefined, file: string, now: number): string {
  const ago = agoLabel(meta?.[file]?.at, now)
  const kind = RECENT_KIND_LABEL[recentKind(meta, file)]
  return ago ? `${kind} · ${ago}` : kind
}
