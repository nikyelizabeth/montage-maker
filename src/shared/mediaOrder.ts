/**
 * Pure ordering and grouping of the project's media list (view only: nothing here changes the
 * project or the montage). The caller filters first and passes what is visible; this module sorts,
 * groups (an item can appear under several groups) and flattens to virtual rows.
 */
import type { Arrangement } from './montage/model'
import type { MediaItem } from './types'

export type MediaSortKey = 'name' | 'added' | 'created' | 'duration' | 'size' | 'type' | 'resolution' | 'favorite' | 'recent'
export type MediaGroupKey = 'none' | 'panel' | 'scene' | 'assignment' | 'type' | 'collection' | 'folder' | 'tag' | 'favorite'

export const MEDIA_SORT_KEYS: readonly MediaSortKey[] = ['name', 'added', 'created', 'duration', 'size', 'type', 'resolution', 'favorite', 'recent']
export const MEDIA_GROUP_KEYS: readonly MediaGroupKey[] = ['none', 'panel', 'scene', 'assignment', 'type', 'collection', 'folder', 'tag', 'favorite']

export interface MediaOrderPrefs {
  sort: MediaSortKey
  /** Descending; `added` descending is newest first. */
  desc: boolean
  group: MediaGroupKey
}

/** Direction a sort key starts in when chosen: name/type/project order ascending, the rest (newest, largest, longest, favourites first) descending. */
export function defaultDesc(key: MediaSortKey): boolean {
  return !(key === 'name' || key === 'type' || key === 'added')
}

export const DEFAULT_MEDIA_ORDER: MediaOrderPrefs = { sort: 'added', desc: false, group: 'none' }

/** What the Library knows about an item's asset (looked up by `assetId`; absent for files added from disk). */
export interface LibInfo {
  favorite?: boolean
  tags?: string[]
  folderId?: string | null
  /** Capture date, ms since epoch. */
  createdMs?: number
  /** Ids of the collections holding the asset. */
  collectionIds?: string[]
  /** Last time it was used in a project, ms since epoch. */
  lastUsedMs?: number
}

/** Where each media id is used in the arrangement (derived, never stored). */
export interface MediaUsage {
  /** media id -> ids of the scenes whose clips use it, in montage order. */
  scenes: ReadonlyMap<string, readonly string[]>
  /** media id -> panel indexes whose clips use it, ascending. */
  panels: ReadonlyMap<string, readonly number[]>
  /** media id -> end of its last use in the montage (seconds). */
  lastEnd: ReadonlyMap<string, number>
  /** Scene id -> position in the montage (for ordering and "Scene N" labels). */
  sceneOrder: ReadonlyMap<string, number>
}

export function buildUsage(arr: Arrangement | null | undefined): MediaUsage {
  const scenes = new Map<string, string[]>()
  const panels = new Map<string, Set<number>>()
  const lastEnd = new Map<string, number>()
  const sceneOrder = new Map<string, number>()
  ;(arr?.scenes ?? []).forEach((sc, si) => {
    sceneOrder.set(sc.id, si)
    for (const p of sc.panels) {
      for (const c of p.clips) {
        const id = c.sourceId
        if (!id) continue
        const list = scenes.get(id)
        if (!list) scenes.set(id, [sc.id])
        else if (list[list.length - 1] !== sc.id) list.push(sc.id)
        let ps = panels.get(id)
        if (!ps) panels.set(id, (ps = new Set()))
        ps.add(p.index)
        const end = sc.start + c.start + c.duration
        if (end > (lastEnd.get(id) ?? -1)) lastEnd.set(id, end)
      }
    }
  })
  const panelsSorted = new Map<string, number[]>()
  for (const [k, v] of panels) panelsSorted.set(k, [...v].sort((a, b) => a - b))
  return { scenes, panels: panelsSorted, lastEnd, sceneOrder }
}

export interface MediaOrderInput {
  /** Already filtered; the order given is the "date added" order. */
  items: readonly MediaItem[]
  prefs: MediaOrderPrefs
  usage?: MediaUsage
  lib?: (assetId: string) => LibInfo | undefined
  /** Display names for group headers. */
  folderName?: (id: string) => string
  collectionName?: (id: string) => string
  /** Group keys whose items are folded away (headers stay). */
  collapsed?: ReadonlySet<string>
}

export interface MediaGroup {
  key: string
  label: string
  /** Item ids in sorted order (all of them, collapsed or not). */
  ids: string[]
}

export type MediaRow =
  | { kind: 'header'; key: string; label: string; count: number; collapsed: boolean }
  | { kind: 'item'; id: string; group: string; rowKey: string }

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
const TYPE_ORDER: Record<string, number> = { video: 0, gif: 1, image: 2 }

const itemName = (m: MediaItem): string => m.title || m.name

/** Sort value of an item; undefined means "unknown", which sorts last in either direction. */
function sortValue(m: MediaItem, key: MediaSortKey, lib: LibInfo | undefined, usage: MediaUsage | undefined): number | undefined {
  switch (key) {
    case 'created': return lib?.createdMs ?? m.mtime
    case 'duration': return m.kind === 'image' ? undefined : (m.naturalDuration ?? undefined)
    case 'size': return m.size
    case 'type': return TYPE_ORDER[m.kind] ?? 9
    case 'resolution': return m.width > 0 && m.height > 0 ? m.width * m.height : undefined
    case 'favorite': return lib?.favorite ? 0 : 1
    case 'recent': {
      const a = lib?.lastUsedMs
      const b = usage?.lastEnd.get(m.id)
      // A real timestamp beats an in-montage position; unused items have no value.
      return a ?? (b !== undefined ? b : undefined)
    }
    default: return undefined
  }
}

/** Stable sort of `items` (ties keep the given order, then the name). Returns a new array. */
export function sortMedia(
  items: readonly MediaItem[],
  key: MediaSortKey,
  desc: boolean,
  lib?: (assetId: string) => LibInfo | undefined,
  usage?: MediaUsage
): MediaItem[] {
  if (key === 'added') return desc ? [...items].reverse() : [...items]
  const dec = items.map((m, i) => ({
    m,
    i,
    v: key === 'name' ? undefined : sortValue(m, key, m.assetId ? lib?.(m.assetId) : undefined, usage),
    n: itemName(m)
  }))
  // `favorite` and `type` are rank values (smaller first); 'recent' descending is the useful default order, but
  // the caller chooses the direction like any other key.
  dec.sort((a, b) => {
    if (key === 'name') {
      const c = collator.compare(a.n, b.n)
      return (desc ? -c : c) || a.i - b.i
    }
    if (a.v === undefined || b.v === undefined) {
      if (a.v === b.v) return a.i - b.i
      return a.v === undefined ? 1 : -1
    }
    const d = a.v - b.v
    if (d !== 0) return desc ? -d : d
    const c = key === 'type' || key === 'favorite' ? collator.compare(a.n, b.n) : 0
    return c || a.i - b.i
  })
  return dec.map((d) => d.m)
}

interface Member {
  key: string
  label: string
  /** Sort position of the group among the others. */
  order: number
}

const LAST = 1e9

function memberships(m: MediaItem, group: MediaGroupKey, inp: MediaOrderInput): Member[] {
  const lib = m.assetId ? inp.lib?.(m.assetId) : undefined
  switch (group) {
    case 'panel': {
      const ps = [...new Set(m.panels)].sort((a, b) => a - b)
      return ps.length ? ps.map((p) => ({ key: `panel:${p}`, label: `Panel ${p + 1}`, order: p })) : [{ key: 'panel:none', label: 'Shared (all auto panels)', order: LAST }]
    }
    case 'scene': {
      const ids = inp.usage?.scenes.get(m.id) ?? []
      const order = inp.usage?.sceneOrder
      return ids.length
        ? ids.map((id) => {
            const o = order?.get(id) ?? LAST - 1
            return { key: `scene:${id}`, label: `Scene ${o + 1}`, order: o }
          })
        : [{ key: 'scene:none', label: 'Not used in a scene', order: LAST }]
    }
    case 'assignment': {
      return m.panels.length ? [{ key: 'assign:yes', label: 'Assigned to panels', order: 0 }] : [{ key: 'assign:no', label: 'Unassigned', order: 1 }]
    }
    case 'type': {
      const o = TYPE_ORDER[m.kind] ?? 9
      return [{ key: `type:${m.kind}`, label: m.kind === 'video' ? 'Videos' : m.kind === 'gif' ? 'GIFs' : 'Images', order: o }]
    }
    case 'collection': {
      const ids = lib?.collectionIds ?? []
      return ids.length ? ids.map((id) => ({ key: `col:${id}`, label: inp.collectionName?.(id) ?? id, order: 0 })) : [{ key: 'col:none', label: 'Not in a collection', order: LAST }]
    }
    case 'folder': {
      const f = lib?.folderId
      return f ? [{ key: `folder:${f}`, label: inp.folderName?.(f) ?? f, order: 0 }] : [{ key: m.assetId ? 'folder:root' : 'folder:none', label: m.assetId ? 'Library root' : 'Not in the Library', order: LAST }]
    }
    case 'tag': {
      const tags = [...new Set(lib?.tags ?? [])]
      return tags.length ? tags.map((t) => ({ key: `tag:${t}`, label: t, order: 0 })) : [{ key: 'tag:none', label: 'Untagged', order: LAST }]
    }
    case 'favorite':
      return lib?.favorite ? [{ key: 'fav:yes', label: 'Favorites', order: 0 }] : [{ key: 'fav:no', label: 'Other', order: 1 }]
    default:
      return [{ key: 'all', label: 'All', order: 0 }]
  }
}

/** Sorted groups with sorted members; one group named "All" when not grouping. */
export function groupMedia(inp: MediaOrderInput): MediaGroup[] {
  const sorted = sortMedia(inp.items, inp.prefs.sort, inp.prefs.desc, inp.lib, inp.usage)
  const map = new Map<string, MediaGroup & { order: number }>()
  for (const m of sorted) {
    for (const mem of memberships(m, inp.prefs.group, inp)) {
      let g = map.get(mem.key)
      if (!g) map.set(mem.key, (g = { key: mem.key, label: mem.label, ids: [], order: mem.order }))
      g.ids.push(m.id)
    }
  }
  const out = [...map.values()]
  // Groups: by their order value, then by name; the catch-all groups (LAST) come after the named ones.
  out.sort((a, b) => a.order - b.order || collator.compare(a.label, b.label))
  return out.map(({ key, label, ids }) => ({ key, label, ids }))
}

/** Flat virtual rows: a header per group followed by its items (none when folded). No headers when not grouping. */
export function flattenMedia(inp: MediaOrderInput): MediaRow[] {
  const groups = groupMedia(inp)
  const rows: MediaRow[] = []
  if (inp.prefs.group === 'none') {
    for (const g of groups) for (const id of g.ids) rows.push({ kind: 'item', id, group: g.key, rowKey: `${g.key}/${id}` })
    return rows
  }
  for (const g of groups) {
    const collapsed = !!inp.collapsed?.has(g.key)
    rows.push({ kind: 'header', key: g.key, label: g.label, count: g.ids.length, collapsed })
    if (collapsed) continue
    for (const id of g.ids) rows.push({ kind: 'item', id, group: g.key, rowKey: `${g.key}/${id}` })
  }
  return rows
}

/** Validates stored preferences (settings or view state); anything unknown falls back to the default. */
export function normalizeMediaOrder(v: unknown): MediaOrderPrefs {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<Record<keyof MediaOrderPrefs, unknown>>
  return {
    sort: MEDIA_SORT_KEYS.includes(o.sort as MediaSortKey) ? (o.sort as MediaSortKey) : DEFAULT_MEDIA_ORDER.sort,
    desc: o.desc === true,
    group: MEDIA_GROUP_KEYS.includes(o.group as MediaGroupKey) ? (o.group as MediaGroupKey) : DEFAULT_MEDIA_ORDER.group
  }
}
