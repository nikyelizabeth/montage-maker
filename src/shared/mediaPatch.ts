import type { MediaItem } from './types'

/** The per-item fields the Library card used to edit on its face (UI-3); same store fields, now edited from the menu and Inspector. */
export type MediaItemPatch = Partial<Pick<MediaItem, 'filter' | 'durationOverride'>>

/** Applies `patch` to the items whose id is in `ids` (a batch of one is the single-item case). Other items are untouched. */
export function patchMedia(list: MediaItem[], ids: ReadonlySet<string>, patch: MediaItemPatch): MediaItem[] {
  return list.map((m) => (ids.has(m.id) ? { ...m, ...patch } : m))
}

/** The shared value of `key` over `items`, or `'mixed'` when they differ (and `undefined` for no items). */
export function commonValue<K extends 'filter' | 'durationOverride'>(items: readonly MediaItem[], key: K): MediaItem[K] | 'mixed' | undefined {
  if (!items.length) return undefined
  const first = items[0][key]
  return items.every((m) => m[key] === first) ? first : 'mixed'
}

/** The card sizes of the Library views (UI-3). `width` is the card's minimum width in px. */
export type MediaView = 'compact' | 'comfortable' | 'detailed' | 'list'
export const MEDIA_VIEWS: readonly MediaView[] = ['comfortable', 'compact', 'detailed', 'list']
export const VIEW_DEFAULT_SIZE: Readonly<Record<MediaView, number>> = { comfortable: 160, compact: 110, detailed: 200, list: 160 }
export const SIZE_MIN = 100
export const SIZE_MAX = 280

export interface MediaViewPrefs {
  view: MediaView
  size: number
}
export const DEFAULT_VIEW_PREFS: MediaViewPrefs = { view: 'comfortable', size: VIEW_DEFAULT_SIZE.comfortable }

/** Reads saved view prefs (any junk gives the defaults). */
export function normalizeViewPrefs(v: unknown): MediaViewPrefs {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const view = MEDIA_VIEWS.includes(o.view as MediaView) ? (o.view as MediaView) : DEFAULT_VIEW_PREFS.view
  const raw = typeof o.size === 'number' && Number.isFinite(o.size) ? o.size : VIEW_DEFAULT_SIZE[view]
  return { view, size: Math.min(SIZE_MAX, Math.max(SIZE_MIN, Math.round(raw))) }
}

/** Thumbnail height, card height and the minimum card width the grid uses. */
export function viewMetrics(p: MediaViewPrefs, showUsage: boolean): { minWidth: number; thumbH: number; cardH: number } {
  if (p.view === 'list') return { minWidth: 100000, thumbH: 44, cardH: 52 }
  const thumbH = Math.round(p.size * 0.6)
  const body = p.view === 'compact' ? 28 : p.view === 'detailed' ? 90 : 36
  return { minWidth: p.size, thumbH, cardH: thumbH + body + 2 + (showUsage ? 20 : 0) }
}
