/**
 * The isolated Browser (D4, design `docs/spec/2026-11-02-d4-browser-design.md`). Pure rules, no Electron: URL
 * checking, popup decisions, preferences, bookmarks and the saved file's shape, so they are unit-tested.
 * `main/browser.ts` connects them to web contents; nothing here is ever sent to a web page.
 */

import type { TabMedia } from './pageMedia'
import type { SavePrompt } from './passwords'
import { normalizeSitePermissions, type SitePermissionMap } from './browserPermissions'

export const DEFAULT_HOMEPAGE = 'https://www.google.com/'
/** The homepage before 1.6.2; a profile that still has it (and no search engine saved yet) never changed it and moves to Google. */
export const OLD_DEFAULT_HOMEPAGE = 'https://duckduckgo.com/'

export type SearchEngine = 'google' | 'bing' | 'duckduckgo' | 'brave' | 'custom'
export const SEARCH_ENGINES: readonly SearchEngine[] = ['google', 'bing', 'duckduckgo', 'brave', 'custom']
export const SEARCH_ENGINE_LABELS: Record<SearchEngine, string> = { google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', brave: 'Brave Search', custom: 'Custom' }
/** `%s` is replaced by the encoded search text. */
export const SEARCH_TEMPLATES: Record<Exclude<SearchEngine, 'custom'>, string> = {
  google: 'https://www.google.com/search?q=%s',
  bing: 'https://www.bing.com/search?q=%s',
  duckduckgo: 'https://duckduckgo.com/?q=%s',
  brave: 'https://search.brave.com/search?q=%s'
}
export const DEFAULT_SEARCH_ENGINE: SearchEngine = 'google'
export const MAX_URL = 2048
export const MAX_TABS = 12
export const MAX_BOOKMARKS = 5000
export const MAX_FOLDERS = 200
export const MAX_HISTORY = 1000
export const MAX_SITES = 500
/** A popup opened this soon after a click or key press counts as asked for by the user. */
export const GESTURE_MS = 1200

export type Startup = 'homepage' | 'blank' | 'restore'

export interface BrowserPrefs {
  /** The Home button / new-tab address; empty means a blank page. */
  homepage: string
  startup: Startup
  /** What the address bar searches with when the text is not an address. */
  searchEngine: SearchEngine
  /** The template used when `searchEngine` is 'custom' (https, contains %s). */
  searchCustom: string
  /** Popup blocking is on unless the user turns it off. */
  blockPopups: boolean
  /** Sites (host names) whose popups are always allowed. */
  allowedSites: string[]
  /** Keep the history list between runs. */
  saveHistory: boolean
  /** Keep website sign-ins (cookies and site data) between runs; off uses a temporary session. */
  rememberSignIns: boolean
  /** The Browser tab starts locked and asks for the PIN/password to open (needs an app lock). */
  protect: boolean
  /** Offer to save passwords typed into sign-in forms (always asks first; the saved ones stay available when off). */
  offerPasswords: boolean
  /** The first-use notice about saving only media you have the right to save was accepted. */
  extractNotice: boolean
  /** Media extraction: 'enhanced' reads stubborn streams and files more patiently and tolerantly; the safety guards never change. */
  extractCompat: 'standard' | 'enhanced'
  /** View > "Show bookmarks bar" (Ctrl+Shift+B). The bar is also hidden while there are no bookmarks at all. */
  showBar: boolean
  /** How many days a history entry is kept (0: until cleared). Applies only while `saveHistory` is on. */
  historyDays: number
  /**
   * Per-site permission decisions (camera/mic, location, notifications, clipboard, MIDI).
   * Deny by default when absent; revocable in Browser / Security › Browser settings.
   */
  sitePermissions?: SitePermissionMap
  /** One-time notice that the in-app Browser has no Safe Browsing phishing/malware protection was accepted. */
  safeBrowsingNotice?: boolean
}

/** The retention choices offered for history (days; 0 = keep until cleared). */
export const HISTORY_RETENTION: readonly number[] = [7, 30, 90, 365, 0]
export const DEFAULT_HISTORY_DAYS = 90

export const defaultPrefs = (): BrowserPrefs => ({
  homepage: DEFAULT_HOMEPAGE,
  startup: 'homepage',
  searchEngine: DEFAULT_SEARCH_ENGINE,
  searchCustom: '',
  blockPopups: true,
  allowedSites: [],
  saveHistory: true,
  rememberSignIns: true,
  protect: false,
  offerPasswords: true,
  extractNotice: false,
  extractCompat: 'standard',
  showBar: true,
  historyDays: DEFAULT_HISTORY_DAYS,
  sitePermissions: {},
  safeBrowsingNotice: false
})

export interface Bookmark {
  id: string
  title: string
  url: string
  /** Folder id, or null for the top level. */
  folder: string | null
  /** Shown on the bookmarks bar under the address bar (in list order); false: only in the bookmarks list. */
  showOnBar: boolean
  /**
   * Optional sealed custom image under thumbs (`home-fav-*` / bookmark image keys).
   * Absent on older bookmarks; never required to load the list.
   */
  customImageKey?: string
}

/**
 * Whether bookmark/Home tile previews (favicons, thumbnails, custom images) may be shown.
 * Locked/hidden profiles never show previews. While the Browser is locked, previews stay hidden
 * unless the user opted in via Preferences → Browser.
 */
export function showBookmarkPreviews(opts: {
  browserLocked: boolean
  allowWhileLocked: boolean
  /** Profile lock / decoy / hidden: always hide. */
  profileLocked?: boolean
}): boolean {
  if (opts.profileLocked) return false
  if (opts.browserLocked && !opts.allowWhileLocked) return false
  return true
}

export interface BookmarkFolder {
  id: string
  name: string
}

export interface HistoryEntry {
  url: string
  title: string
  at: number
}

/** What `browser.json` holds. Never passwords, cookies or page content. */
export interface BrowserData {
  version: 1
  prefs: BrowserPrefs
  bookmarks: Bookmark[]
  folders: BookmarkFolder[]
  history: HistoryEntry[]
  /** Addresses of the tabs open when the app last closed cleanly (used when startup is "restore"). */
  session: string[]
  /** The extra Browser windows open when the app last closed cleanly (addresses and placement only; never page content). */
  windows: SavedBrowserWindow[]
}

/** One extra Browser window as remembered between runs. The main window's tabs are `BrowserData.session`. */
export interface SavedBrowserWindow {
  urls: string[]
  active: number
  bounds: { x: number; y: number; width: number; height: number } | null
  maximized: boolean
}

/** How many Browser windows can be open at once (the main one included), and how many tabs in all of them. */
export const MAX_WINDOWS = 8
export const MAX_TABS_ALL = 40

export const emptyData = (): BrowserData => ({ version: 1, prefs: defaultPrefs(), bookmarks: [], folders: [], history: [], session: [], windows: [] })

/** Reads the remembered extra windows; anything unexpected is dropped. */
export function normalizeSavedWindows(raw: unknown): SavedBrowserWindow[] {
  if (!Array.isArray(raw)) return []
  const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  const out: SavedBrowserWindow[] = []
  for (const w of raw) {
    if (!w || typeof w !== 'object' || out.length >= MAX_WINDOWS - 1) continue
    const o = w as Record<string, unknown>
    const urls = Array.isArray(o['urls']) ? o['urls'].flatMap((s) => (typeof s === 'string' && checkUrl(s).ok ? [s] : [])).slice(0, MAX_TABS) : []
    const b = o['bounds'] as Record<string, unknown> | null | undefined
    const bounds = b && num(b['x']) && num(b['y']) && num(b['width']) && num(b['height']) && b['width'] > 0 && b['height'] > 0 ? { x: b['x'], y: b['y'], width: b['width'], height: b['height'] } : null
    out.push({ urls, active: num(o['active']) ? Math.max(0, Math.min(Math.max(0, urls.length - 1), Math.floor(o['active']))) : 0, bounds, maximized: o['maximized'] === true })
  }
  return out
}

// --- URLs ------------------------------------------------------------------------------------------------------------

export type UrlResult = { ok: true; url: string } | { ok: false; error: string }

/** Only web addresses are ever loaded: no file:, media:, javascript:, data:, blob: or app schemes. */
export function checkUrl(raw: string): UrlResult {
  const text = raw.trim()
  if (!text || text.length > MAX_URL) return { ok: false, error: 'That address is empty or too long.' }
  let u: URL
  try {
    u = new URL(text)
  } catch {
    return { ok: false, error: 'That is not a valid address.' }
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { ok: false, error: 'Only http and https addresses can be opened here.' }
  if (u.username || u.password) return { ok: false, error: 'Addresses with a user name or password in them are not opened.' }
  if (!u.hostname) return { ok: false, error: 'That address has no website name.' }
  return { ok: true, url: u.toString() }
}

/** "scheme:" but not "host:port". */
const SCHEME = /^[a-z][a-z0-9+.-]*:(?!\d+([/?#]|$))/i
const HOSTLIKE = /^(localhost|(\d{1,3}\.){3}\d{1,3}|([a-z0-9-]+\.)+[a-z]{2,})(:\d+)?([/?#].*)?$/i

/** What the address bar does with typed text: an address, a host name (https), or a search. */
export function fromTyped(input: string, engine?: { searchEngine: SearchEngine; searchCustom: string }): UrlResult {
  const text = input.trim()
  if (!text) return { ok: false, error: 'Type an address or something to search for.' }
  if (SCHEME.test(text)) return checkUrl(text)
  if (!/\s/.test(text) && HOSTLIKE.test(text)) return checkUrl(`https://${text}`)
  return checkUrl(searchUrl(text, engine))
}

/** A custom search template: https only, with exactly one-or-more `%s`, and a valid address once filled in. */
export function checkSearchTemplate(input: string): { ok: true; template: string } | { ok: false; error: string } {
  const t = input.trim()
  if (!t.includes('%s')) return { ok: false, error: 'The search address must contain %s where the search text goes.' }
  if (!/^https:\/\//i.test(t)) return { ok: false, error: 'The search address must start with https://.' }
  const r = checkUrl(t.replace(/%s/g, 'test'))
  return r.ok ? { ok: true, template: t } : { ok: false, error: r.error }
}

/** The address a search for `text` opens (Google when the engine is unknown or its custom template is not usable). */
export function searchUrl(text: string, engine?: { searchEngine: SearchEngine; searchCustom: string }): string {
  const e = engine?.searchEngine ?? DEFAULT_SEARCH_ENGINE
  let template = SEARCH_TEMPLATES.google
  if (e === 'custom') {
    const c = checkSearchTemplate(engine?.searchCustom ?? '')
    if (c.ok) template = c.template
  } else if (e in SEARCH_TEMPLATES) template = SEARCH_TEMPLATES[e]
  const enc = encodeURIComponent(text)
  return template.replace(/%s/g, () => enc)
}

/** A web address a page may be navigated to (used for redirects and link clicks). */
export const mayNavigate = (url: string): boolean => checkUrl(url).ok

/** The host name popups and exceptions are keyed by ("www." is not part of the key). */
export function siteOf(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null
    return u.hostname.toLowerCase().replace(/^www\./, '') || null
  } catch {
    return null
  }
}

// --- Popups ----------------------------------------------------------------------------------------------------------

export type PopupDecision = 'open' | 'block'

/**
 * Whether a page's request for a new window or tab is carried out. `sinceGestureMs` is the time since the user last
 * pressed a mouse button or key in that page (Infinity if never); `once` lets one blocked popup through ("allow once").
 */
export function decidePopup(p: { blockPopups: boolean; allowedSites: readonly string[]; opener: string; target: string; sinceGestureMs: number; once?: boolean }): PopupDecision {
  if (!mayNavigate(p.target)) return 'block'
  if (!p.blockPopups || p.once) return 'open'
  const site = siteOf(p.opener)
  if (site && p.allowedSites.includes(site)) return 'open'
  return p.sinceGestureMs <= GESTURE_MS ? 'open' : 'block'
}

export interface BlockedPopup {
  id: number
  /** Where the page tried to open (shown so the user can inspect it before allowing). */
  url: string
  site: string
}

/** The blocked popups of one tab (newest last; capped, and the same address is listed once). */
export function addBlocked(list: readonly BlockedPopup[], url: string, site: string, nextId: number): BlockedPopup[] {
  const rest = list.filter((b) => b.url !== url)
  return [...rest, { id: nextId, url: url.slice(0, MAX_URL), site }].slice(-20)
}

// --- Preferences -----------------------------------------------------------------------------------------------------

export function normalizePrefs(raw: unknown): BrowserPrefs {
  const d = defaultPrefs()
  const o = (raw ?? {}) as Record<string, unknown>
  const home = typeof o['homepage'] === 'string' ? checkUrl(o['homepage']) : null
  // A profile saved before 1.6.2 has no search engine yet: a homepage still on the old default was never changed.
  const legacy = o['searchEngine'] === undefined
  const engine = SEARCH_ENGINES.find((s) => s === o['searchEngine']) ?? DEFAULT_SEARCH_ENGINE
  const custom = typeof o['searchCustom'] === 'string' && checkSearchTemplate(o['searchCustom']).ok ? o['searchCustom'].trim() : ''
  const blank = o['homepage'] === '' && !legacy
  const sites = Array.isArray(o['allowedSites'])
    ? [...new Set(o['allowedSites'].filter((s): s is string => typeof s === 'string' && /^[a-z0-9.-]{1,253}$/.test(s)))].slice(0, MAX_SITES)
    : []
  return {
    homepage: blank ? '' : home && home.ok ? (legacy && home.url === OLD_DEFAULT_HOMEPAGE ? d.homepage : home.url) : d.homepage,
    startup: o['startup'] === 'blank' || o['startup'] === 'restore' ? o['startup'] : 'homepage',
    searchEngine: engine === 'custom' && !custom ? DEFAULT_SEARCH_ENGINE : engine,
    searchCustom: custom,
    blockPopups: o['blockPopups'] !== false,
    allowedSites: sites,
    saveHistory: o['saveHistory'] !== false,
    rememberSignIns: o['rememberSignIns'] !== false,
    protect: o['protect'] === true,
    offerPasswords: o['offerPasswords'] !== false,
    extractNotice: o['extractNotice'] === true,
    extractCompat: o['extractCompat'] === 'enhanced' ? 'enhanced' : 'standard',
    showBar: o['showBar'] !== false,
    historyDays: HISTORY_RETENTION.includes(o['historyDays'] as number) ? (o['historyDays'] as number) : DEFAULT_HISTORY_DAYS,
    sitePermissions: normalizeSitePermissions(o['sitePermissions']),
    safeBrowsingNotice: o['safeBrowsingNotice'] === true
  }
}

/** A homepage the user typed: the address (with https added to a bare host name), empty meaning the default, or an error. */
export function checkHomepage(input: string): UrlResult {
  const text = input.trim()
  if (!text) return { ok: true, url: DEFAULT_HOMEPAGE }
  if (SCHEME.test(text)) return checkUrl(text)
  return HOSTLIKE.test(text) ? checkUrl(`https://${text}`) : { ok: false, error: 'Type a web address for the homepage.' }
}

/** Adds or removes a site from the always-allow list. */
export function setSiteAllowed(sites: readonly string[], site: string, allowed: boolean): string[] {
  const rest = sites.filter((s) => s !== site)
  return (allowed ? [...rest, site] : rest).slice(0, MAX_SITES)
}

// --- Bookmarks -------------------------------------------------------------------------------------------------------

const cleanTitle = (t: unknown, fallback: string): string => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 200)
  return s || fallback.slice(0, 200)
}

export function findBookmark(list: readonly Bookmark[], url: string): Bookmark | undefined {
  return list.find((b) => b.url === url)
}

/**
 * Adds a bookmark. New bookmarks go on the bar by default (Chrome/Edge-like); pass `showOnBar: false` for list-only.
 * An address that is already bookmarked only has its bar setting changed when `showOnBar` is provided.
 */
export function addBookmark(
  list: readonly Bookmark[],
  b: { id: string; title: string; url: string; folder?: string | null; showOnBar?: boolean; customImageKey?: string },
  folders: readonly BookmarkFolder[]
): Bookmark[] {
  const u = checkUrl(b.url)
  if (!u.ok) return [...list]
  const dup = list.find((x) => x.url === u.url)
  if (dup) return b.showOnBar === undefined ? [...list] : setOnBar(list, dup.id, b.showOnBar)
  if (list.length >= MAX_BOOKMARKS) return [...list]
  const folder = b.folder && folders.some((f) => f.id === b.folder) ? b.folder : null
  const customImageKey =
    typeof b.customImageKey === 'string' && /^[a-zA-Z0-9_-]+$/.test(b.customImageKey) ? b.customImageKey : undefined
  return [
    ...list,
    {
      id: b.id,
      title: cleanTitle(b.title, u.url),
      url: u.url,
      folder,
      // Owner 2026-11-10: default ON the bar so chips appear; explicit false stays list-only.
      showOnBar: b.showOnBar !== false,
      ...(customImageKey ? { customImageKey } : {})
    }
  ]
}

/** What `addBookmark` really did, from the list before and after. */
export type BookmarkOutcome = 'added' | 'bar-changed' | 'already' | 'limit' | 'invalid'

export function bookmarkOutcome(before: readonly Bookmark[], after: readonly Bookmark[], url: string): BookmarkOutcome {
  const u = checkUrl(url)
  if (!u.ok) return 'invalid'
  if (after.length > before.length) return 'added'
  const was = before.find((b) => b.url === u.url)
  if (!was) return 'limit'
  return after.find((b) => b.url === u.url)?.showOnBar !== was.showOnBar ? 'bar-changed' : 'already'
}

/** The sentence shown after "Bookmark this" (page, link or image menu entries). */
export function bookmarkMessage(outcome: BookmarkOutcome, onBar: boolean): string {
  switch (outcome) {
    case 'added':
    case 'bar-changed':
      return onBar ? 'Bookmarked on the bookmarks bar.' : 'Bookmarked in the bookmarks list.'
    case 'already':
      return 'Already bookmarked.'
    case 'limit':
      return 'Bookmark limit reached. Remove some bookmarks to add more.'
    case 'invalid':
      return 'That address cannot be bookmarked.'
  }
}

/** The bookmarks shown on the bar, in bar order (their order in the list). */
export const barBookmarks = (list: readonly Bookmark[]): Bookmark[] => list.filter((b) => b.showOnBar)

/**
 * When every bookmark is list-only, put them all on the bar so chips appear (owner 2026-11-10).
 * Mixed lists are left alone so "Move to bookmarks list only" still hides intentional list-only items.
 */
export function ensureBarChips(list: readonly Bookmark[]): Bookmark[] {
  if (list.length === 0 || list.some((b) => b.showOnBar)) return [...list]
  return list.map((b) => ({ ...b, showOnBar: true }))
}

/** Shows a bookmark on the bar (at its end) or moves it to the list only. */
export function setOnBar(list: readonly Bookmark[], id: string, on: boolean): Bookmark[] {
  const b = list.find((x) => x.id === id)
  if (!b || b.showOnBar === on) return [...list]
  const next = { ...b, showOnBar: on }
  return on ? [...list.filter((x) => x.id !== id), next] : list.map((x) => (x.id === id ? next : x))
}

/** Drag to reorder on the bar: puts `id` just before `beforeId` (or last on the bar when null). Only bar bookmarks move. */
export function moveOnBar(list: readonly Bookmark[], id: string, beforeId: string | null): Bookmark[] {
  const moving = list.find((x) => x.id === id)
  if (!moving || !moving.showOnBar || id === beforeId) return [...list]
  const rest = list.filter((x) => x.id !== id)
  if (beforeId === null) {
    const lastBar = rest.reduce((n, x, i) => (x.showOnBar ? i : n), -1)
    return [...rest.slice(0, lastBar + 1), moving, ...rest.slice(lastBar + 1)]
  }
  const at = rest.findIndex((x) => x.id === beforeId && x.showOnBar)
  return at < 0 ? [...list] : [...rest.slice(0, at), moving, ...rest.slice(at)]
}

/**
 * How many bar bookmarks fit: `widths` are the button widths in bar order, `room` the bar's width, `chevron` the width of
 * the "more" button, which is only needed (and reserved) when something does not fit. Returns the count shown in the
 * bar; the rest go in the overflow menu.
 */
export function barFit(widths: readonly number[], room: number, chevron: number, gap = 4): number {
  const total = widths.reduce((s, w) => s + w + gap, 0)
  if (total <= room) return widths.length
  let used = chevron + gap
  let n = 0
  for (const w of widths) {
    if (used + w + gap > room) break
    used += w + gap
    n++
  }
  return n
}

/**
 * Whether the bar shows at all: switched on ("Show bookmarks bar", Ctrl+Shift+B) and there is at least one bookmark. A bar
 * with no bookmark set to show on it still shows, with its "All bookmarks" menu (owner 2026-11-08). Before, the bar also needed
 * a bookmark set to show on it; the star and older/imported bookmarks are list-only, so it vanished for most people.
 */
export const barVisible = (showBar: boolean, list: readonly Bookmark[]): boolean => showBar && list.length > 0

/** Bookmarks that are not on the bar (they are reached from the bar's "All bookmarks" menu). */
export const listOnlyBookmarks = (list: readonly Bookmark[]): Bookmark[] => list.filter((b) => !b.showOnBar)

/** Changes the title, address, folder, bar setting and/or custom image; an invalid address or unknown folder keeps the old value. */
export function updateBookmark(
  list: readonly Bookmark[],
  id: string,
  patch: { title?: string; url?: string; folder?: string | null; showOnBar?: boolean; customImageKey?: string | null },
  folders: readonly BookmarkFolder[]
): Bookmark[] {
  if (patch.showOnBar !== undefined) list = setOnBar(list, id, patch.showOnBar)
  return list.map((b) => {
    if (b.id !== id) return b
    const u = patch.url !== undefined ? checkUrl(patch.url) : null
    const folder = patch.folder === undefined ? b.folder : patch.folder === null ? null : folders.some((f) => f.id === patch.folder) ? patch.folder : b.folder
    const next: Bookmark = {
      ...b,
      title: patch.title !== undefined ? cleanTitle(patch.title, b.url) : b.title,
      url: u && u.ok ? u.url : b.url,
      folder
    }
    if (patch.customImageKey === null) delete next.customImageKey
    else if (typeof patch.customImageKey === 'string' && /^[a-zA-Z0-9_-]+$/.test(patch.customImageKey)) {
      next.customImageKey = patch.customImageKey
    }
    return next
  })
}

export const removeBookmark = (list: readonly Bookmark[], id: string): Bookmark[] => list.filter((b) => b.id !== id)

export function addFolder(folders: readonly BookmarkFolder[], id: string, name: string): BookmarkFolder[] {
  const n = cleanTitle(name, '')
  if (!n || folders.length >= MAX_FOLDERS || folders.some((f) => f.name.toLowerCase() === n.toLowerCase())) return [...folders]
  return [...folders, { id, name: n }]
}

export function renameFolder(folders: readonly BookmarkFolder[], id: string, name: string): BookmarkFolder[] {
  const n = cleanTitle(name, '')
  if (!n || folders.some((f) => f.id !== id && f.name.toLowerCase() === n.toLowerCase())) return [...folders]
  return folders.map((f) => (f.id === id ? { ...f, name: n } : f))
}

/** Deleting a folder keeps its bookmarks (they move to the top level). */
export function removeFolder(folders: readonly BookmarkFolder[], list: readonly Bookmark[], id: string): { folders: BookmarkFolder[]; bookmarks: Bookmark[] } {
  return { folders: folders.filter((f) => f.id !== id), bookmarks: list.map((b) => (b.folder === id ? { ...b, folder: null } : b)) }
}

/** Case-insensitive match on title, address or folder name. */
export function searchBookmarks(list: readonly Bookmark[], folders: readonly BookmarkFolder[], query: string): Bookmark[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...list]
  const name = (id: string | null): string => folders.find((f) => f.id === id)?.name.toLowerCase() ?? ''
  return list.filter((b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q) || name(b.folder).includes(q))
}

// --- History ---------------------------------------------------------------------------------------------------------

/** Newest last; the same address twice in a row is one entry; capped. */
export function addHistory(list: readonly HistoryEntry[], e: HistoryEntry): HistoryEntry[] {
  if (!mayNavigate(e.url)) return [...list]
  const last = list[list.length - 1]
  const entry = { url: e.url.slice(0, MAX_URL), title: e.title.slice(0, 200), at: e.at }
  const next = last && last.url === entry.url ? [...list.slice(0, -1), entry] : [...list, entry]
  return next.slice(-MAX_HISTORY)
}

/** Entries older than the retention (0 = no limit) are dropped. */
export function pruneHistory(list: readonly HistoryEntry[], days: number, now: number): HistoryEntry[] {
  if (!days || days <= 0) return [...list]
  const cut = now - days * 86_400_000
  return list.filter((h) => h.at >= cut)
}

/** Case-insensitive match on title or address; newest first. */
export function searchHistory(list: readonly HistoryEntry[], query: string): HistoryEntry[] {
  const q = query.trim().toLowerCase()
  const hits = q ? list.filter((h) => h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) : [...list]
  return hits.sort((a, b) => b.at - a.at)
}

/** One entry removed (an entry is its address and time). */
export function removeHistoryEntry(list: readonly HistoryEntry[], url: string, at: number): HistoryEntry[] {
  return list.filter((h) => !(h.url === url && h.at === at))
}

export type HistoryRange = 'hour' | 'day' | 'week' | 'all'
export const HISTORY_RANGES: readonly HistoryRange[] = ['hour', 'day', 'week', 'all']
const RANGE_MS: Record<Exclude<HistoryRange, 'all'>, number> = { hour: 3_600_000, day: 86_400_000, week: 7 * 86_400_000 }

/** Removes the entries of the last hour / day / week, or all of them. */
export function clearHistoryRange(list: readonly HistoryEntry[], range: HistoryRange, now: number): HistoryEntry[] {
  if (range === 'all') return []
  const cut = now - RANGE_MS[range]
  return list.filter((h) => h.at < cut)
}

/** Groups newest-first entries by local calendar day: "Today", "Yesterday", then the date. */
export function groupHistoryByDay(list: readonly HistoryEntry[], now: number): { day: string; entries: HistoryEntry[] }[] {
  const start = (t: number): number => {
    const d = new Date(t)
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  }
  const today = start(now)
  const out: { day: string; entries: HistoryEntry[] }[] = []
  for (const h of list) {
    const s = start(h.at)
    const day = s === today ? 'Today' : s === start(today - 1) ? 'Yesterday' : new Date(s).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
    const last = out[out.length - 1]
    if (last && last.day === day) last.entries.push(h)
    else out.push({ day, entries: [h] })
  }
  return out
}

// --- File ------------------------------------------------------------------------------------------------------------

/** Reads `browser.json`; anything unexpected is dropped (known fields, valid addresses, real folder references). */
export function normalizeData(raw: unknown): BrowserData {
  const o = (raw ?? {}) as Record<string, unknown>
  const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : [])
  const seen = new Set<string>()
  const folders: BookmarkFolder[] = []
  for (const f of arr(o['folders'])) {
    const id = typeof f['id'] === 'string' ? f['id'].slice(0, 64) : ''
    const name = cleanTitle(f['name'], '')
    if (id && name && !seen.has(id) && folders.length < MAX_FOLDERS) {
      seen.add(id)
      folders.push({ id, name })
    }
  }
  const ids = new Set<string>()
  const bookmarks: Bookmark[] = []
  for (const b of arr(o['bookmarks'])) {
    const id = typeof b['id'] === 'string' ? b['id'].slice(0, 64) : ''
    const u = typeof b['url'] === 'string' ? checkUrl(b['url']) : null
    if (!id || ids.has(id) || !u || !u.ok || bookmarks.length >= MAX_BOOKMARKS) continue
    ids.add(id)
    // Older files have no bar flag (treated as false below); ensureBarChips promotes an all-list-only set.
    // customImageKey is optional (absent on older bookmarks).
    const customImageKey =
      typeof b['customImageKey'] === 'string' && /^[a-zA-Z0-9_-]+$/.test(b['customImageKey']) ? b['customImageKey'] : undefined
    bookmarks.push({
      id,
      title: cleanTitle(b['title'], u.url),
      url: u.url,
      folder: typeof b['folder'] === 'string' && seen.has(b['folder']) ? b['folder'] : null,
      showOnBar: b['showOnBar'] === true,
      ...(customImageKey ? { customImageKey } : {})
    })
  }
  const history: HistoryEntry[] = []
  for (const h of arr(o['history'])) {
    const u = typeof h['url'] === 'string' ? checkUrl(h['url']) : null
    if (u && u.ok && Number.isFinite(h['at'])) history.push({ url: u.url, title: cleanTitle(h['title'], ''), at: Number(h['at']) })
  }
  const session = Array.isArray(o['session'])
    ? o['session'].flatMap((s) => (typeof s === 'string' && checkUrl(s).ok ? [s] : [])).slice(0, MAX_TABS)
    : []
  return {
    version: 1,
    prefs: normalizePrefs(o['prefs']),
    bookmarks: ensureBarChips(bookmarks),
    folders,
    history: history.slice(-MAX_HISTORY),
    session,
    windows: normalizeSavedWindows(o['windows'])
  }
}

// --- What the renderer sees ------------------------------------------------------------------------------------------

export interface TabView {
  id: number
  title: string
  url: string
  loading: boolean
  canBack: boolean
  canForward: boolean
  /** Shown instead of the page when it failed to load. */
  error: string | null
  blocked: BlockedPopup[]
  /** Permissions the page asked for and was refused (listed so the user knows why a feature did nothing). */
  denied: string[]
  /** Saved logins for this page's exact origin when a sign-in form is showing (user names only; filling needs a click). */
  logins: { id: string; username: string }[]
  /** How much media was found on this page (the list itself is fetched when the sidebar is open). */
  media: TabMedia
  /** A sign-in the user just made, waiting for "Save password?" (the password itself never leaves the main process). */
  savePrompt: SavePrompt | null
}

export interface BrowserState {
  /** True while the Browser tab is locked: nothing below is filled in. */
  locked: boolean
  /** The Browser tab is protected and an app lock exists to protect it with. */
  canProtect: boolean
  /** The tabs of the window that receives this state, and its active tab. */
  tabs: TabView[]
  active: number | null
  /** Which Browser window this is (1 = the main one, docked or popped out) and every open window, for "Move to window". */
  windowId: number
  windows: BrowserWindowInfo[]
  /** This window is a Private Browsing window (its own in-memory session; no history, nothing kept). */
  private: boolean
}

/** One open Browser window as the tab menu lists it. */
export interface BrowserWindowInfo {
  id: number
  label: string
  tabs: number
  private?: boolean
}

/**
 * What the Browser shows when main refuses to answer (a decoy session): one blank tab, no bookmarks, no history.
 * Built in the renderer so the decoy channel list stays closed.
 */
export function blankBrowserSnapshot(): BrowserSnapshot {
  const { session: _s, history: _h, windows: _w, ...data } = normalizeData({})
  const tab: TabView = { id: 1, title: '', url: '', loading: false, canBack: false, canForward: false, error: null, blocked: [], denied: [], logins: [], media: { count: 0, rev: 0, scanning: false }, savePrompt: null }
  return {
    state: { locked: false, canProtect: false, tabs: [tab], active: 1, windowId: 1, windows: [{ id: 1, label: 'Browser', tabs: 1 }], private: false },
    data: { ...data, historyCount: 0 }
  }
}

export const LOCKED_STATE =(canProtect: boolean): BrowserState => ({ locked: true, canProtect, tabs: [], active: null, windowId: 1, windows: [], private: false })

/** What the renderer gets with every state push: the tabs, and (unless locked) the stored data without history entries. */
export interface BrowserSnapshot {
  state: BrowserState
  data: (Omit<BrowserData, 'session' | 'history' | 'windows'> & { historyCount: number }) | null
}
