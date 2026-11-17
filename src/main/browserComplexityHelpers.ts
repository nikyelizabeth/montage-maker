/**
 * Pure helpers extracted from main/browser.ts (ARCH-complexity-main-browser-ts).
 * No Electron, sessions, or IPC — covering tests load this module alone.
 */
import {
  HISTORY_RANGES,
  checkHomepage,
  checkSearchTemplate,
  fromTyped,
  normalizePrefs,
  type BrowserPrefs,
  type UrlResult
} from '../shared/browser'

/** Open / new-window typed address: empty text → homepage; else fromTyped. */
export function resolveTypedOpen(text: string, prefs: Pick<BrowserPrefs, 'homepage' | 'searchEngine' | 'searchCustom'>): UrlResult {
  const typed = String(text ?? '')
  if (!typed) return { ok: true, url: prefs.homepage }
  return fromTyped(typed, prefs)
}

/** True when `range` is a known history clear range id. */
export function isHistoryClearRange(range: unknown): range is (typeof HISTORY_RANGES)[number] {
  return HISTORY_RANGES.some((r) => r === range)
}

/** Transport chrome actions that share one act() branch. */
export type NavChromeAction = 'back' | 'forward' | 'reload' | 'stop'

export function isNavChromeAction(action: string): action is NavChromeAction {
  return action === 'back' || action === 'forward' || action === 'reload' || action === 'stop'
}

/** mediaPick mode: only `convert` is special; everything else is download. */
export function mediaPickMode(mode: unknown): 'download' | 'convert' {
  return mode === 'convert' ? 'convert' : 'download'
}

/** Host string safe for sign-out-by-site (lowercase DNS-like). */
export function isSignOutSiteHost(site: string): boolean {
  return /^[a-z0-9.-]+$/.test(site)
}

/** Dismiss-key for a pending password prompt (same join as act pwDismiss). */
export function pwDismissKey(origin: string, username: string, password: string): string {
  return `${origin}\n${username}\n${password}`
}

/**
 * Apply a prefs IPC patch onto `before` (same rules as act `prefs`).
 * Returns a UrlResult-shaped error or the next prefs object.
 */
export function applyPrefsPatch(
  before: BrowserPrefs,
  patch: Record<string, unknown>,
  lockConfigured: boolean
): { ok: true; prefs: BrowserPrefs } | { ok: false; error: string } {
  const next = normalizePrefs({ ...before, ...patch })
  if (patch['homepageBlank'] === true) next.homepage = ''
  else if ('homepage' in patch) {
    const h = checkHomepage(String(patch['homepage'] ?? '').slice(0, 2048))
    if (!h.ok) return h
    next.homepage = h.url
  }
  if ('searchCustom' in patch || patch['searchEngine'] === 'custom') {
    const c = checkSearchTemplate(String(patch['searchCustom'] ?? before.searchCustom).slice(0, 2048))
    if (!c.ok) return c
    next.searchCustom = c.template
  }
  if (next.protect && !lockConfigured) {
    return { ok: false, error: 'Turn on a PIN or password lock in Security first; the Browser lock uses it.' }
  }
  return { ok: true, prefs: next }
}

/** Sanitize bookmarkEdit patch fields (title/url/folder/showOnBar/customImageKey). */
export function bookmarkEditFields(patch: Record<string, unknown>): {
  title?: string
  url?: string
  folder?: string | null
  showOnBar?: boolean
  customImageKey?: string | null
} {
  const out: {
    title?: string
    url?: string
    folder?: string | null
    showOnBar?: boolean
    customImageKey?: string | null
  } = {}
  if ('title' in patch) out.title = String(patch['title'] ?? '').slice(0, 200)
  if ('url' in patch) out.url = String(patch['url'] ?? '').slice(0, 2048)
  if ('folder' in patch) out.folder = patch['folder'] == null ? null : String(patch['folder']).slice(0, 64)
  if (typeof patch['showOnBar'] === 'boolean') out.showOnBar = patch['showOnBar']
  if ('customImageKey' in patch) {
    out.customImageKey = patch['customImageKey'] == null ? null : String(patch['customImageKey']).slice(0, 64)
  }
  return out
}

/** Choose-menu ids that set the homepage from a link or the page. */
export function isHomeMenuId(id: string): id is 'link:home' | 'page:home' {
  return id === 'link:home' || id === 'page:home'
}

/** Choose-menu ids that bookmark a link or the page (bar vs list). */
export function isBookmarkMenuId(id: string): id is 'link:bm-bar' | 'link:bm-list' | 'page:bm-bar' | 'page:bm-list' {
  return id === 'link:bm-bar' || id === 'link:bm-list' || id === 'page:bm-bar' || id === 'page:bm-list'
}

/** Choose-menu ids that add a link or the page to Home. */
export function isAddHomeMenuId(id: string): id is 'link:add-home' | 'page:add-home' {
  return id === 'link:add-home' || id === 'page:add-home'
}

/** Media choose-menu download modes. */
export function isMediaFetchMenuId(id: string): id is 'media:download' | 'media:library' | 'media:project' | 'media:convert' {
  return id === 'media:download' || id === 'media:library' || id === 'media:project' || id === 'media:convert'
}

export function mediaFetchMode(
  id: 'media:download' | 'media:library' | 'media:project' | 'media:convert'
): 'download' | 'library' | 'project' | 'convert' {
  if (id === 'media:library') return 'library'
  if (id === 'media:project') return 'project'
  if (id === 'media:convert') return 'convert'
  return 'download'
}
