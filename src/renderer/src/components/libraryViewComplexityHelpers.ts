/** Pure helpers extracted from LibraryView.tsx (ARCH-complexity-renderer-src-components-LibraryView-tsx). */
import {
  groupAssets,
  groupByMonth,
  type AssetView,
  type Folder,
  type LibraryGroupBy,
  type LibraryPlace,
  type LibrarySort,
  type LibrarySnapshot
} from '../../../shared/library'

export type SideExtra = null | { type: 'project'; path: string } | { type: 'captures' }
export type DateChip = 'all' | 'week' | 'month'
export type ResChip = 'all' | 'hd' | 'uhd'

export type BrowserEntry =
  | { type: 'head'; id: string; label: string; count: number }
  | { type: 'asset'; id: string; a: AssetView }

/** Captures from Private Browsing / download origin. */
export function isBrowserCapture(a: Pick<AssetView, 'origin' | 'source'>): boolean {
  return a.origin === 'download' || !!a.source
}

/** True when `iso` parses and is within `days` of `nowMs` (defaults to Date.now()). */
export function withinDays(iso: string | undefined, days: number, nowMs: number = Date.now()): boolean {
  if (!iso) return false
  const t = Date.parse(iso)
  return Number.isFinite(t) && nowMs - t <= days * 86400000
}

/** Resolution chip match: uhd ≥3840×2160; hd ≥1280×720; all → true. */
export function matchesRes(a: Pick<AssetView, 'width' | 'height'>, res: ResChip): boolean {
  if (res === 'all') return true
  const w = a.width ?? 0
  const h = a.height ?? 0
  if (res === 'uhd') return w >= 3840 || h >= 2160
  return w >= 1280 || h >= 720
}

/** Smart-collection id from place, or null. */
export function smartIdOf(place: LibraryPlace): string | null {
  return place.type === 'smart' ? place.id : null
}

/** Stable key for a Library place (sidebar selection). */
export function placeKey(p: LibraryPlace): string {
  if (p.type === 'folder') return `folder:${p.id}`
  if (p.type === 'collection') return `collection:${p.id}`
  if (p.type === 'smart') return `smart:${p.id}`
  return p.type
}

/** Same filter chain as Browser `exact` memo (after queryAssets). */
export function filterExactAssets(opts: {
  found: AssetView[]
  smartId: string | null
  smartIds: Set<string> | null | undefined
  sideExtra: SideExtra
  projectAssetIds: string[]
  dateChip: DateChip
  resChip: ResChip
  pickerAccept?: (a: AssetView) => boolean
  nowMs?: number
}): AssetView[] {
  let found = opts.found
  if (opts.smartId) found = found.filter((a) => opts.smartIds?.has(a.id))
  if (opts.sideExtra?.type === 'project') {
    const ids = new Set(opts.projectAssetIds)
    found = found.filter((a) => ids.has(a.id))
  } else if (opts.sideExtra?.type === 'captures') {
    found = found.filter(isBrowserCapture)
  }
  const now = opts.nowMs ?? Date.now()
  if (opts.dateChip === 'week') {
    found = found.filter((a) => withinDays(a.importedAt, 7, now) || withinDays(a.captureDate, 7, now))
  } else if (opts.dateChip === 'month') {
    found = found.filter((a) => withinDays(a.importedAt, 31, now) || withinDays(a.captureDate, 31, now))
  }
  if (opts.resChip !== 'all') found = found.filter((a) => matchesRes(a, opts.resChip))
  return opts.pickerAccept ? found.filter(opts.pickerAccept) : found
}

/** Meaning-search rows ranked by id order, excluding exact hits. */
export function rankSimilarAssets(opts: {
  meaningIds: string[]
  exactIds: Set<string>
  candidates: AssetView[]
  pickerAccept?: (a: AssetView) => boolean
}): AssetView[] {
  if (!opts.meaningIds.length) return []
  const rank = new Map(opts.meaningIds.map((id, i) => [id, i]))
  const found = opts.candidates.filter((a) => rank.has(a.id) && !opts.exactIds.has(a.id))
  const ok = opts.pickerAccept ? found.filter(opts.pickerAccept) : found
  return ok.sort((x, y) => rank.get(x.id)! - rank.get(y.id)!)
}

/** Grid/list entries including optional grouping and a trailing Similar head. */
export function buildBrowserEntries(opts: {
  exact: AssetView[]
  similar: AssetView[]
  groupBy: LibraryGroupBy
  sort: LibrarySort
  placeType: LibraryPlace['type']
  folders: Folder[]
}): BrowserEntry[] {
  const dateSort = opts.sort === 'imported' || opts.sort === 'captured' || opts.sort === 'modified'
  const by = opts.groupBy
  let main: BrowserEntry[]
  if (by === 'none' || (by === 'month' && !dateSort) || opts.placeType === 'recent') {
    main = opts.exact.map((a) => ({ type: 'asset', id: a.id, a }))
  } else {
    const groups = by === 'month' ? groupByMonth(opts.exact, opts.sort) : groupAssets(opts.exact, by, opts.folders)
    main = groups.flatMap((g) => [
      { type: 'head' as const, id: `head:${g.label}`, label: g.label, count: g.items.length },
      ...g.items.map((a) => ({ type: 'asset' as const, id: a.id, a }))
    ])
  }
  if (!opts.similar.length) return main
  return [
    ...main,
    { type: 'head' as const, id: 'head:similar', label: 'Similar items', count: opts.similar.length },
    ...opts.similar.map((a) => ({ type: 'asset' as const, id: a.id, a }))
  ]
}

/** Whether any search/filter chip is active (empty-state “filtered”). */
export function browserFiltered(opts: {
  words: string
  kindsLen: number
  status: string
  protection: string
  tag: string | null | undefined
  favorites: boolean
  ratingMin?: number
  flag?: string
  colorLabel?: string | null
  sideExtra: SideExtra
  dateChip: DateChip
  resChip: ResChip
}): boolean {
  return (
    !!opts.words ||
    opts.kindsLen > 0 ||
    opts.status !== 'all' ||
    opts.protection !== 'all' ||
    !!opts.tag ||
    opts.favorites ||
    (opts.ratingMin ?? 0) > 0 ||
    (!!opts.flag && opts.flag !== 'all') ||
    !!opts.colorLabel ||
    !!opts.sideExtra ||
    opts.dateChip !== 'all' ||
    opts.resChip !== 'all'
  )
}

/** Main heading for Captures / project overlay / place title. */
export function browserHeadTitle(opts: {
  sideExtra: SideExtra
  projectName: string | undefined
  placeTitle: string
}): string {
  if (opts.sideExtra?.type === 'captures') return 'Captures (Browser)'
  if (opts.sideExtra?.type === 'project') return opts.projectName ?? 'Project'
  return opts.placeTitle
}

/** Area id for a folder (null = unencrypted / shared-mode default). */
export function areaOfFolder(opts: {
  folderId: string | null
  folders: Folder[]
  mode: LibrarySnapshot['mode']
  sharedId: string | null
}): string | null {
  if (opts.folderId) return opts.folders.find((f) => f.id === opts.folderId)?.domain ?? null
  return opts.mode === 'encrypted' ? opts.sharedId : null
}

/** Move into a differently protected folder needs TransferDialog. */
export function moveNeedsTransfer(opts: {
  assets: Pick<AssetView, 'id' | 'domain'>[]
  ids: string[]
  targetDomain: string | null
}): boolean {
  return opts.assets.some((a) => opts.ids.includes(a.id) && a.domain !== opts.targetDomain)
}

/** Unprotected collection + any protected asset → confirm dialog. */
export function collectionAddNeedsConfirm(opts: {
  collectionDomain: string | null | undefined
  assets: Pick<AssetView, 'id' | 'domain'>[]
  assetIds: string[]
}): boolean {
  return opts.collectionDomain === null && opts.assets.some((a) => opts.assetIds.includes(a.id) && a.domain)
}

/** Prep prioritize: queued ids in the first `limit` of the visible list. */
export function prioritizePrepIds(list: Pick<AssetView, 'id' | 'prep'>[], limit = 80): string[] {
  return list.slice(0, limit).flatMap((a) => (a.prep === 'queued' ? [a.id] : []))
}
