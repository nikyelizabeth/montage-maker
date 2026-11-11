/** Home customize mode: sections, boxes, background. Per-profile UI preference (not in the project file). */

export type HomeSectionId = 'continue' | 'create' | 'recent' | 'tools' | 'bookmarks'

export const HOME_SECTIONS: readonly HomeSectionId[] = ['continue', 'create', 'recent', 'tools', 'bookmarks']

export const HOME_SECTION_LABEL: Record<HomeSectionId, string> = {
  continue: 'Continue',
  create: 'Create',
  recent: 'Recent projects',
  tools: 'Tools',
  bookmarks: 'Bookmarks'
}

/** Fixed Create tiles (order defaults). */
export const HOME_CREATE_BOXES = ['new-music', 'new-combined', 'new-video', 'open'] as const
/** Fixed Tools tiles (order defaults; matches hubTiles tools group). */
export const HOME_TOOLS_BOXES = ['library', 'browser', 'convert', 'split', 'player', 'jobs'] as const
/** Sidebar cards (hideable boxes; not section-ordered). */
export const HOME_SIDE_BOXES = ['side:jobs', 'side:whatsnew', 'side:library', 'side:storage'] as const

export type HomeCreateBoxId = (typeof HOME_CREATE_BOXES)[number]
export type HomeToolsBoxId = (typeof HOME_TOOLS_BOXES)[number]
export type HomeSideBoxId = (typeof HOME_SIDE_BOXES)[number]

export const HOME_BOX_LABEL: Record<string, string> = {
  'new-music': 'Music',
  'new-combined': 'Music Video',
  'new-video': 'Video',
  open: 'Open project…',
  library: 'Library',
  browser: 'Browser',
  convert: 'Convert',
  split: 'Split / Trim',
  player: 'Media Player',
  jobs: 'Jobs',
  'side:jobs': 'Jobs (sidebar)',
  'side:whatsnew': "What's new (sidebar)",
  'side:library': 'Library (sidebar)',
  'side:storage': 'Storage (sidebar)',
  continue: 'Continue card',
  today: 'Today card',
  week: 'This week summary'
}

export type HomeBgFit = 'fill' | 'fit' | 'center'
export type HomeBgSource = 'default' | 'computer' | 'library'

/** Custom Home background (bytes live in sealed thumbs cache; this is metadata only). */
export interface HomeBackground {
  source: HomeBgSource
  /** Opaque cache key under thumbs (`home-bg-<key>.jpg` / `.enc`). Absent when source is default. */
  cacheKey?: string
  /** Library media id when source is library (display only; bytes still cached under cacheKey). */
  libraryId?: string
  fit: HomeBgFit
  /** 0–100: dark overlay so text stays readable. */
  dim: number
  /** 0–40: CSS blur radius in px. */
  blur: number
}

export const DEFAULT_HOME_BACKGROUND = (): HomeBackground => ({
  source: 'default',
  fit: 'fill',
  dim: 40,
  blur: 0
})

/** A bookmark pinned as a Home tile (never deletes the browser bookmark). */
export interface HomeBookmarkTile {
  /** Browser bookmark id. */
  id: string
  url: string
  title: string
  /** Optional custom tile name. */
  name?: string
  /** Sealed favicon under thumbs (`home-fav-*`); letter chip when missing. */
  faviconKey?: string
  /** Optional sealed custom image (same thumbs cache); overrides favicon when set. */
  customImageKey?: string
}

export interface HomeLayout {
  order: HomeSectionId[]
  hidden: HomeSectionId[]
  /** Create-section tile order. */
  createOrder: string[]
  /** Tools-section tile order. */
  toolsOrder: string[]
  /** Hidden individual boxes (create/tools/side/continue); sections use `hidden`. */
  hiddenBoxes: string[]
  background: HomeBackground
  /** Bookmarks section tiles (id order = display order). */
  bookmarks: HomeBookmarkTile[]
}

export const HOME_PRESETS = {
  default: {
    label: 'Default',
    layout: {
      order: ['continue', 'create', 'recent', 'tools', 'bookmarks'],
      hidden: ['bookmarks']
    }
  },
  recentFirst: {
    label: 'Recent first',
    layout: {
      order: ['continue', 'recent', 'create', 'tools', 'bookmarks'],
      hidden: ['bookmarks']
    }
  },
  focused: {
    label: 'Focused',
    layout: {
      order: ['continue', 'create', 'recent', 'tools', 'bookmarks'],
      hidden: ['tools', 'bookmarks']
    }
  }
} as const satisfies Record<string, { label: string; layout: Pick<HomeLayout, 'order' | 'hidden'> }>

export type HomePresetId = keyof typeof HOME_PRESETS

export const defaultHomeLayout = (): HomeLayout => ({
  order: [...HOME_SECTIONS],
  hidden: ['bookmarks'],
  createOrder: [...HOME_CREATE_BOXES],
  toolsOrder: [...HOME_TOOLS_BOXES],
  hiddenBoxes: [],
  background: DEFAULT_HOME_BACKGROUND(),
  bookmarks: []
})

const isSection = (x: unknown): x is HomeSectionId => typeof x === 'string' && (HOME_SECTIONS as readonly string[]).includes(x)

const isCreate = (x: string): boolean => (HOME_CREATE_BOXES as readonly string[]).includes(x)
const isTools = (x: string): boolean => (HOME_TOOLS_BOXES as readonly string[]).includes(x)

function repairOrderList(raw: unknown, catalogue: readonly string[]): string[] {
  const out: string[] = []
  for (const x of Array.isArray(raw) ? raw : []) {
    if (typeof x === 'string' && catalogue.includes(x) && !out.includes(x)) out.push(x)
  }
  for (const id of catalogue) if (!out.includes(id)) out.push(id)
  return out
}

function repairBackground(v: unknown): HomeBackground {
  const d = DEFAULT_HOME_BACKGROUND()
  if (!v || typeof v !== 'object') return d
  const o = v as Record<string, unknown>
  const source: HomeBgSource =
    o.source === 'computer' || o.source === 'library' || o.source === 'default' ? o.source : 'default'
  const fit: HomeBgFit = o.fit === 'fit' || o.fit === 'center' || o.fit === 'fill' ? o.fit : 'fill'
  const dim = typeof o.dim === 'number' && Number.isFinite(o.dim) ? Math.max(0, Math.min(100, Math.round(o.dim))) : d.dim
  const blur = typeof o.blur === 'number' && Number.isFinite(o.blur) ? Math.max(0, Math.min(40, Math.round(o.blur))) : d.blur
  const cacheKey = typeof o.cacheKey === 'string' && o.cacheKey.length > 0 ? o.cacheKey : undefined
  const libraryId = typeof o.libraryId === 'string' && o.libraryId.length > 0 ? o.libraryId : undefined
  if (source === 'default') return { source: 'default', fit, dim, blur }
  if (!cacheKey) return { source: 'default', fit, dim, blur }
  return { source, cacheKey, libraryId, fit, dim, blur }
}

function repairBookmarks(v: unknown): HomeBookmarkTile[] {
  if (!Array.isArray(v)) return []
  const out: HomeBookmarkTile[] = []
  const seen = new Set<string>()
  for (const x of v) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    const id = typeof o.id === 'string' ? o.id : ''
    const url = typeof o.url === 'string' ? o.url : ''
    const title = typeof o.title === 'string' ? o.title : ''
    if (!id || !url || seen.has(id)) continue
    seen.add(id)
    const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim() : undefined
    const faviconKey =
      typeof o.faviconKey === 'string' && /^[a-zA-Z0-9_-]+$/.test(o.faviconKey) ? o.faviconKey : undefined
    const customImageKey =
      typeof o.customImageKey === 'string' && /^[a-zA-Z0-9_-]+$/.test(o.customImageKey) ? o.customImageKey : undefined
    out.push({ id, url, title: title || url, name, faviconKey, customImageKey })
  }
  return out
}

/** Repairs any layout: unknown/duplicate ids dropped, missing sections appended, and at least one section stays visible. */
export function repairHomeLayout(v: unknown): HomeLayout {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const order: HomeSectionId[] = []
  for (const x of Array.isArray(o.order) ? o.order : []) if (isSection(x) && !order.includes(x)) order.push(x)
  for (const s of HOME_SECTIONS) if (!order.includes(s)) order.push(s)
  let hidden = [...new Set((Array.isArray(o.hidden) ? o.hidden : []).filter(isSection))]
  // Legacy layouts had no bookmarks section — keep it hidden until the user shows it.
  if (!Array.isArray(o.order) || !(o.order as unknown[]).includes('bookmarks')) {
    if (!hidden.includes('bookmarks')) hidden.push('bookmarks')
  }
  if (hidden.length >= HOME_SECTIONS.length) hidden = ['bookmarks']
  const createOrder = repairOrderList(o.createOrder, HOME_CREATE_BOXES)
  const toolsOrder = repairOrderList(o.toolsOrder, HOME_TOOLS_BOXES)
  const knownBoxes = new Set<string>([
    ...HOME_CREATE_BOXES,
    ...HOME_TOOLS_BOXES,
    ...HOME_SIDE_BOXES,
    'continue',
    'today',
    'week'
  ])
  const hiddenBoxes = [
    ...new Set(
      (Array.isArray(o.hiddenBoxes) ? o.hiddenBoxes : [])
        .filter((x): x is string => typeof x === 'string' && (knownBoxes.has(x) || x.startsWith('bm:')))
    )
  ]
  return {
    order,
    hidden,
    createOrder,
    toolsOrder,
    hiddenBoxes,
    background: repairBackground(o.background),
    bookmarks: repairBookmarks(o.bookmarks)
  }
}

/** Reads a stored layout string; bad JSON gives the default layout. */
export function parseHomeLayout(raw: string | null): HomeLayout {
  if (!raw) return defaultHomeLayout()
  try {
    return repairHomeLayout(JSON.parse(raw))
  } catch {
    return defaultHomeLayout()
  }
}

/**
 * CSS `order` for the Today card. Sections use `index * 2`; Today takes the odd slot directly after
 * Recent projects, so it follows Recent in any saved layout (default: Continue, Create, Recent, Today, Tools).
 */
export function homeTodayOrder(l: { readonly order: readonly string[] }): number {
  const i = l.order.indexOf('recent')
  return i < 0 ? l.order.length * 2 : i * 2 + 1
}

/** Moves a section one place up (-1) or down (+1); at an edge nothing changes. */
export function moveSection(l: HomeLayout, id: HomeSectionId, dir: -1 | 1): HomeLayout {
  const i = l.order.indexOf(id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= l.order.length) return l
  const order = [...l.order]
  ;[order[i], order[j]] = [order[j], order[i]]
  return { ...l, order }
}

/** Reorders a section to `toIndex` (clamped). */
export function reorderSection(l: HomeLayout, id: HomeSectionId, toIndex: number): HomeLayout {
  const from = l.order.indexOf(id)
  if (from < 0) return l
  const order = [...l.order]
  order.splice(from, 1)
  const j = Math.max(0, Math.min(order.length, toIndex))
  order.splice(j, 0, id)
  return { ...l, order }
}

/** Shows or hides a section; the last visible section cannot be hidden. */
export function toggleSectionHidden(l: HomeLayout, id: HomeSectionId): HomeLayout {
  if (l.hidden.includes(id)) return { ...l, hidden: l.hidden.filter((h) => h !== id) }
  if (HOME_SECTIONS.length - l.hidden.length <= 1) return l
  return { ...l, hidden: [...l.hidden, id] }
}

export const visibleSections = (l: HomeLayout): HomeSectionId[] => l.order.filter((s) => !l.hidden.includes(s))

function reorderIn(list: readonly string[], id: string, toIndex: number): string[] | null {
  const from = list.indexOf(id)
  if (from < 0) return null
  const next = [...list]
  next.splice(from, 1)
  const j = Math.max(0, Math.min(next.length, toIndex))
  next.splice(j, 0, id)
  return next
}

/** Reorders a Create or Tools box within its section. */
export function reorderBox(l: HomeLayout, section: 'create' | 'tools', id: string, toIndex: number): HomeLayout {
  if (section === 'create') {
    if (!isCreate(id)) return l
    const createOrder = reorderIn(l.createOrder, id, toIndex)
    return createOrder ? { ...l, createOrder } : l
  }
  if (!isTools(id)) return l
  const toolsOrder = reorderIn(l.toolsOrder, id, toIndex)
  return toolsOrder ? { ...l, toolsOrder } : l
}

/** Moves a box one step (−1 / +1) inside its section. */
export function moveBox(l: HomeLayout, section: 'create' | 'tools', id: string, dir: -1 | 1): HomeLayout {
  const list = section === 'create' ? l.createOrder : l.toolsOrder
  const i = list.indexOf(id)
  if (i < 0) return l
  return reorderBox(l, section, id, i + dir)
}

/** Reorders a bookmark tile within the Bookmarks section. */
export function reorderBookmark(l: HomeLayout, id: string, toIndex: number): HomeLayout {
  const from = l.bookmarks.findIndex((b) => b.id === id)
  if (from < 0) return l
  const bookmarks = [...l.bookmarks]
  const [tile] = bookmarks.splice(from, 1)
  const j = Math.max(0, Math.min(bookmarks.length, toIndex))
  bookmarks.splice(j, 0, tile)
  return { ...l, bookmarks }
}

export function moveBookmark(l: HomeLayout, id: string, dir: -1 | 1): HomeLayout {
  const i = l.bookmarks.findIndex((b) => b.id === id)
  if (i < 0) return l
  return reorderBookmark(l, id, i + dir)
}

/** Hide / show an individual box. Nothing is deleted. */
export function hideBox(l: HomeLayout, id: string): HomeLayout {
  if (!id || l.hiddenBoxes.includes(id)) return l
  return { ...l, hiddenBoxes: [...l.hiddenBoxes, id] }
}

export function showBox(l: HomeLayout, id: string): HomeLayout {
  return { ...l, hiddenBoxes: l.hiddenBoxes.filter((h) => h !== id) }
}

export function toggleBoxHidden(l: HomeLayout, id: string): HomeLayout {
  return l.hiddenBoxes.includes(id) ? showBox(l, id) : hideBox(l, id)
}

export const isBoxHidden = (l: HomeLayout, id: string): boolean => l.hiddenBoxes.includes(id)

/** Visible Create tiles in stored order. */
export function visibleCreateBoxes(l: HomeLayout): string[] {
  return l.createOrder.filter((id) => !l.hiddenBoxes.includes(id))
}

/** Visible Tools tiles in stored order. */
export function visibleToolsBoxes(l: HomeLayout): string[] {
  return l.toolsOrder.filter((id) => !l.hiddenBoxes.includes(id))
}

export function visibleSideBoxes(l: HomeLayout): string[] {
  return HOME_SIDE_BOXES.filter((id) => !l.hiddenBoxes.includes(id))
}

/** Add a browser bookmark as a Home tile; shows the Bookmarks section. */
export function addBookmarkToHome(l: HomeLayout, tile: HomeBookmarkTile): HomeLayout {
  if (!tile.id || !tile.url) return l
  const bookmarks = l.bookmarks.some((b) => b.id === tile.id)
    ? l.bookmarks.map((b) =>
        b.id === tile.id
          ? {
              ...b,
              url: tile.url,
              title: tile.title,
              name: tile.name ?? b.name,
              faviconKey: tile.faviconKey ?? b.faviconKey,
              customImageKey: tile.customImageKey ?? b.customImageKey
            }
          : b
      )
    : [
        {
          id: tile.id,
          url: tile.url,
          title: tile.title || tile.url,
          name: tile.name,
          faviconKey: tile.faviconKey,
          customImageKey: tile.customImageKey
        }
      ]
  const hidden = l.hidden.filter((h) => h !== 'bookmarks')
  const hiddenBoxes = l.hiddenBoxes.filter((h) => h !== `bm:${tile.id}`)
  return { ...l, bookmarks, hidden, hiddenBoxes }
}

/** Remove a Home bookmark tile (browser bookmark itself is untouched). */
export function removeBookmarkFromHome(l: HomeLayout, id: string): HomeLayout {
  return {
    ...l,
    bookmarks: l.bookmarks.filter((b) => b.id !== id),
    hiddenBoxes: l.hiddenBoxes.filter((h) => h !== `bm:${id}`)
  }
}

export function renameHomeBookmark(l: HomeLayout, id: string, name: string): HomeLayout {
  const trimmed = name.trim()
  return {
    ...l,
    bookmarks: l.bookmarks.map((b) => (b.id === id ? { ...b, name: trimmed || undefined } : b))
  }
}

/** Sync a browser bookmark title onto a Home tile (clears a custom name so the new title shows). */
export function syncHomeBookmarkTitle(l: HomeLayout, id: string, title: string): HomeLayout {
  const t = title.trim()
  return {
    ...l,
    bookmarks: l.bookmarks.map((b) => (b.id === id ? { ...b, title: t || b.url, name: undefined } : b))
  }
}

/** Set or clear a Home tile custom image key (null clears). */
export function setHomeBookmarkCustomImage(l: HomeLayout, id: string, customImageKey: string | null): HomeLayout {
  return {
    ...l,
    bookmarks: l.bookmarks.map((b) => {
      if (b.id !== id) return b
      if (customImageKey === null) {
        const next = { ...b }
        delete next.customImageKey
        return next
      }
      return /^[a-zA-Z0-9_-]+$/.test(customImageKey) ? { ...b, customImageKey } : b
    })
  }
}

export const homeBookmarkLabel = (b: HomeBookmarkTile): string => b.name?.trim() || b.title || b.url

/** Preview image key for a Home tile: custom image wins over site favicon. */
export const homeBookmarkPreviewKey = (b: HomeBookmarkTile): string | undefined => b.customImageKey || b.faviconKey

/** Apply a preset's section order/hidden; keep boxes, bookmarks and background. */
export function applyHomePreset(l: HomeLayout, preset: HomePresetId): HomeLayout {
  const p = HOME_PRESETS[preset].layout
  return repairHomeLayout({
    ...l,
    order: p.order,
    hidden: p.hidden
  })
}

/** Reset layout to defaults (confirm in UI). Clears custom background metadata; caller deletes cache bytes. */
export function resetHomeLayout(): HomeLayout {
  return defaultHomeLayout()
}

/** Contrast hint: dim below this leaves light themes hard to read on busy photos. */
export const HOME_BG_MIN_DIM_LIGHT = 35
export const HOME_BG_MIN_DIM_DARK = 25

export function autoDimForTheme(themeIsLight: boolean): number {
  return themeIsLight ? 45 : 35
}
