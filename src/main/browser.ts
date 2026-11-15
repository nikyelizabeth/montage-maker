/**
 * The isolated Browser (D4; design `docs/spec/2026-11-02-d4-browser-design.md`). Each tab is a `WebContentsView`
 * attached to the editor window, in its own session partition, with no preload, sandboxed, with node off. Site
 * permissions (camera, mic, location, notifications, clipboard, MIDI) are denied by default, prompted once, and
 * remembered per origin (revocable in settings). Web pages therefore can never reach `handle()`, the app's preload
 * API, `media://` or any file.
 * The renderer draws the toolbar and sends the rectangle the page should fill; this file owns tabs, navigation
 * checks, popup decisions, bookmarks/preferences storage and the Browser lock. The rules are in `shared/browser.ts`.
 */
import { app, clipboard, dialog, session as electronSession, shell, WebContentsView, type BrowserWindow, type Session, type WebContents } from 'electron'
import {
  applyBrowserSessionIdentity,
  browserPageIdentityScript,
  buildBrowserChromeIdentity
} from './browserIdentity'
import { buildMenu, entryLabel, menuMediaKind, type BrowserMenuEvent, type MenuId } from '../shared/browserMenu'
import { logSecurityEvent } from './security'
import { isGuestRole } from './profileContext'
import { randomUUID } from 'node:crypto'
import { remoteThumb, type ThumbResult } from './pageThumb'
import { fetchAndSealHomeFavicon, readHomeFaviconDataUrl, storeHomeBookmarkImageFromFile } from './homeFavicon'
import { libraryDir } from './library/service'
import {
  addBlocked,
  addBookmark,
  bookmarkMessage,
  bookmarkOutcome,
  addFolder,
  addHistory,
  checkUrl,
  clearHistoryRange,
  decidePopup,
  defaultPrefs,
  emptyData,
  findBookmark,
  fromTyped,
  LOCKED_STATE,
  MAX_HISTORY,
  MAX_TABS,
  mayNavigate,
  moveOnBar,
  normalizeData,
  pruneHistory,
  removeBookmark,
  removeFolder,
  removeHistoryEntry,
  renameFolder,
  searchHistory,
  setSiteAllowed,
  siteOf,
  updateBookmark,
  type BlockedPopup,
  type BrowserData,
  type BrowserPrefs,
  type BrowserSnapshot,
  type BrowserState,
  type SavedBrowserWindow,
  type TabView
} from '../shared/browser'
import {
  activateTab,
  activeOf,
  addTab,
  addWindow,
  initialWindows,
  MAIN_WINDOW,
  mayRememberWindows,
  mergeAll,
  moveTab as moveTabModel,
  newWindowRefusal,
  nextWindowId,
  removeTab,
  restorableWindows,
  tabRefusal,
  windowOf,
  windowRefusal,
  type Windows
} from '../shared/browserWindows'
import {
  deleteLogin,
  editLogin,
  emptyStore,
  fillScript,
  infoOf,
  loginsFor,
  neverFor,
  offerFor,
  parseProbe,
  PROBE_SCRIPT,
  saveLogin,
  savableOrigin,
  type SavePrompt
} from '../shared/passwords'
import {
  addNetwork,
  classifyResponse,
  cleanMediaUrl,
  contentTypeFromHeaders,
  describeMedia,
  itemFromAddress,
  kindOfAddress,
  mergeMedia,
  MAX_THUMBS,
  MAX_THUMB_CHARS,
  parseScan,
  planThumbs,
  scanPosters,
  SCAN_SCRIPT,
  sizeFromHeaders,
  type MediaItem,
  type MediaSelection
} from '../shared/pageMedia'
import { EXTRACT_NOTICE } from '../shared/extract'
import { checkSitePermission } from '../shared/browserPermissionCheck'
import {
  DANGEROUS_DOWNLOAD_EXT,
  PROMPTABLE_PERMISSIONS,
  SAFE_BROWSING_NOTICE,
  clearSitePermission,
  dangerousDownloadName,
  originOfUrl,
  rememberedDecision,
  setSitePermission
} from '../shared/browserPermissions'
import { testHooksOn, testWindowMode } from '../shared/testHooks'
import {
  applyPrefsPatch,
  bookmarkEditFields,
  isAddHomeMenuId,
  isBookmarkMenuId,
  isHistoryClearRange,
  isHomeMenuId,
  isMediaFetchMenuId,
  isNavChromeAction,
  isSignOutSiteHost,
  mediaFetchMode,
  mediaPickMode,
  pwDismissKey,
  resolveTypedOpen
} from './browserComplexityHelpers'
import { guardedHandle, registry, sendTo } from './ipcGuard'
import { readStore, removeStore, storeAvailability, updateStore } from './passwords'
import { readAppJson, writeAppJson } from './storage'
import { browserHostTitle } from '../shared/browserTitle'
import { browserWindowPlace, openBrowserWindow } from './workspaceWindows'
import { clearAllBrowserChromeOverlays, clearBrowserChromeOverlay, runBrowserChromeOverlay } from './browserChromeOverlay'
import {
  BROWSER_OVERLAY_KINDS,
  type OverlayMenuItem,
  type OverlayRequest
} from '../shared/browserOverlay'

export interface BrowserHooks {
  /** The window that shows the main Browser: its pop-out when detached, else the editor. */
  editor: () => BrowserWindow | null
  /** "Remember pop-outs" in the preferences: extra Browser windows come back at the next start only when it is on. */
  rememberWindows: () => boolean
  /** The app is locked (nothing here may run or be read). */
  appLocked: () => boolean
  /** A PIN/password lock exists, so a Browser lock has something to ask for. */
  lockConfigured: () => boolean
  /** Checks the current PIN/password (or master); never changes anything. */
  verify: (auth: string) => Promise<boolean>
  /** Decoy session or privacy settings on: Browser window titles stay neutral. */
  neutralTitles?: () => boolean
}

interface Tab {
  id: number
  view: WebContentsView
  url: string
  title: string
  loading: boolean
  error: string | null
  blocked: BlockedPopup[]
  denied: string[]
  lastGesture: number
  nextBlocked: number
  /** Saved logins offered for the page's origin while a sign-in form shows (user names only). */
  logins: { id: string; username: string }[]
  /** Which origin/store revision/form state `logins` was worked out for. */
  loginKey: string
  probing: boolean
  again: boolean
  /** What was last seen typed into a password field (main memory only), and when Enter or a click last happened. */
  typed: { origin: string; username: string; password: string; at: number } | null
  submitAt: number
  /** A sign-in just made, waiting for the user's answer. Held in main memory only; the password never goes to the renderer. */
  pending: { origin: string; username: string; password: string; existing?: string; at: number } | null
  /** The last answered "Not now", so the same sign-in is not offered again at once. */
  dismissed: string
  /** Media on this page (D6): what the last scan found, what the network showed, and a counter that cancels stale scans. Main memory only. */
  media: { scan: MediaItem[]; net: MediaItem[]; rev: number; gen: number; scanning: boolean; page: number; thumbs: Map<string, ThumbResult>; fetching: Set<string> }
  /** Opened in a Private Browsing window: own in-memory session, never recorded in history, no password saving. */
  private: boolean
  /** Favicon URLs from the page (for Home bookmark tiles); cleared on navigation. */
  faviconUrls: string[]
}

let hooks: BrowserHooks | null = null
let data: BrowserData | null = null
let loading: Promise<BrowserData> | null = null
let locked = false
let started = false
let nextId = 1
const tabs = new Map<number, Tab>()
/** Which tabs sit in which Browser window (G7; rules in `shared/browserWindows.ts`). Window 1 is the main Browser. */
let wins: Windows = initialWindows()
let winCounter = 1
/** The extra Browser windows (Browser-only renderers); the main one is whatever `hooks.editor()` says. */
const extraHosts = new Map<number, BrowserWindow>()
/** Where each window's page goes and whether it is on screen (reported by that window's renderer). */
const geometry = new Map<number, { rect: { x: number; y: number; width: number; height: number }; shown: boolean }>()
interface Held {
  urls: string[]
  active: number
  extra: SavedBrowserWindow[]
}
/** Addresses kept (in memory only) while the Browser lock is on, so unlocking can reopen them. */
let held: Held | null = null
/** The extra windows as they were when the app began to lock or quit (their windows are destroyed before the file is written). */
let frozen: { list: SavedBrowserWindow[]; at: number } | null = null
/** A freeze counts for a few seconds only (a closing that was cancelled must not leave a stale list behind). */
const FREEZE_MS = 15_000
const frozenWindows = (): SavedBrowserWindow[] | null => (frozen && Date.now() - frozen.at < FREEZE_MS ? frozen.list : null)
let dirty = false
let saveTimer: NodeJS.Timeout | null = null
const hardened = new WeakSet<Session>()
/** Extraction (D7) vets requests that have no page behind them (its own downloads and their redirects). */
let requestGuard: ((url: string) => Promise<boolean>) | null = null
export function setRequestGuard(fn: (url: string) => Promise<boolean>): void {
  requestGuard = fn
}

/** The in-memory partition of every Private Browsing window (no `persist:` prefix: nothing reaches the disk). */
export const PRIVATE_PARTITION = 'browser-private'
/** Browser windows in Private Browsing mode. A tab's mode is its window's mode and cannot change. */
const privateWins = new Set<number>()
const isPrivateWin = (winId: number): boolean => privateWins.has(winId)

/** Drops everything the private partition holds (cookies, storage, cache, sign-ins). Called when no private window is left. */
async function wipePrivate(): Promise<void> {
  const ses = electronSession.fromPartition(PRIVATE_PARTITION)
  await ses.clearStorageData().catch(() => {})
  await ses.clearCache().catch(() => {})
  await ses.clearAuthCache().catch(() => {})
  await ses.clearHostResolverCache().catch(() => {})
}

const GESTURE_QUIET = Number.POSITIVE_INFINITY
const WEB_SCHEMES = new Set(['http:', 'https:', 'ws:', 'wss:', 'data:', 'blob:'])

// --- Storage ---------------------------------------------------------------------------------------------------------

async function load(): Promise<BrowserData> {
  loading ??= readAppJson<unknown>('browser')
    .then((raw) => {
      const loaded = normalizeData(raw)
      loaded.history = pruneHistory(loaded.history, loaded.prefs.historyDays, Date.now())
      return (data = loaded)
    })
    .catch(() => (data = emptyData()))
  return loading
}

function touch(): void {
  dirty = true
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => void flushBrowser(), 500)
}

/** Writes pending changes now (also called just before the app locks, while the key is still held). */
export function flushBrowser(force = false): Promise<void> {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  // A locked Browser has no tabs to describe: writing now would wipe the saved session and windows (lockBrowser wrote them before closing).
  if (locked) {
    dirty = false
    return Promise.resolve()
  }
  if (force && data) dirty = true
  if (!dirty || !data) return Promise.resolve()
  dirty = false
  const snapshot = { ...data, session: openUrls(), windows: mayRememberWindows({ guest: isGuestRole() }) ? (frozenWindows() ?? extraWindows(true)) : [] }
  return writeAppJson('browser', snapshot).catch(() => {
    dirty = true
  })
}

/** The app is about to lock or quit and will destroy the windows first: remember the extra ones as they are now. */
export function freezeBrowserWindows(): void {
  if (locked || !started || !data) return
  // The first freeze of a quit wins: a later one (after the windows were already destroyed) would only see nothing.
  if (frozenWindows()) return
  frozen = { list: extraWindows(true), at: Date.now() }
  dirty = true
}

const tabsOf = (winId: number): Tab[] => (wins.find((w) => w.id === winId)?.tabs ?? []).flatMap((id) => tabs.get(id) ?? [])
const openUrls = (): string[] => tabsOf(MAIN_WINDOW).map((t) => t.url).filter((u) => !!u && mayNavigate(u))

/** The extra windows for the file (`persist`: web addresses only) or for the lock (every tab, blank ones too). */
function extraWindows(persist: boolean): SavedBrowserWindow[] {
  const out: SavedBrowserWindow[] = []
  for (const w of wins) {
    // A private window is never remembered, not even for the lock: it is wiped when it closes.
    if (w.id === MAIN_WINDOW || isPrivateWin(w.id)) continue
    const list = tabsOf(w.id).filter((t) => !persist || (!!t.url && mayNavigate(t.url)))
    const host = extraHosts.get(w.id)
    const place = host ? browserWindowPlace(host) : null
    out.push({ urls: list.map((t) => t.url), active: Math.max(0, list.findIndex((t) => t.id === activeOf(wins, w.id))), bounds: place?.bounds ?? null, maximized: place?.maximized ?? false })
  }
  return out
}

/** What is open now, in the shape the lock and the session switch use to bring it back. */
function captureHeld(): Held {
  const list = tabsOf(MAIN_WINDOW)
  return { urls: list.map((t) => t.url), active: Math.max(0, list.findIndex((t) => t.id === activeOf(wins, MAIN_WINDOW))), extra: extraWindows(false) }
}

// --- Sessions --------------------------------------------------------------------------------------------------------

const PERMISSION_LABELS: Record<string, string> = {
  media: 'camera and microphone',
  geolocation: 'location',
  notifications: 'notifications',
  'clipboard-read': 'clipboard (read)',
  'clipboard-sanitized-write': 'clipboard (write)',
  midi: 'MIDI devices',
  midiSysex: 'MIDI system-exclusive access'
}

/** Deny by default; use remembered decision; otherwise prompt once and store allow/deny for this origin. */
async function decideSitePermission(wc: WebContents, permission: string): Promise<boolean> {
  if (!PROMPTABLE_PERMISSIONS.has(permission)) return false
  // Private Browsing never remembers and never grants sticky device access.
  const tab = tabOf(wc.id)
  const url = tab?.url || wc.getURL?.() || ''
  const origin = originOfUrl(url)
  if (!origin || locked || !data) return false
  if (tab && isPrivateWin(winIdOf(tab.id))) return false
  const map = data.prefs.sitePermissions ?? {}
  const remembered = rememberedDecision(map, origin, permission)
  if (remembered === 'allow') return true
  if (remembered === 'deny') return false
  const label = PERMISSION_LABELS[permission] ?? permission
  const parent = tab ? hostOf(winIdOf(tab.id)) : null
  const opts: Electron.MessageBoxOptions = {
    type: 'question',
    buttons: ['Block', 'Allow'],
    defaultId: 0,
    cancelId: 0,
    title: 'Website permission',
    message: `Allow ${origin} to use ${label}?`,
    detail: 'Denied by default. Your choice is remembered for this site and can be changed in Settings → Privacy & security → Browser.'
  }
  // Modal to the Browser's own window (stays inside its work area); falls back to an unparented box if it is gone.
  const res = parent ? await dialog.showMessageBox(parent, opts) : await dialog.showMessageBox(opts)
  const allow = res.response === 1
  data.prefs.sitePermissions = setSitePermission(map, origin, permission, allow ? 'allow' : 'deny')
  touch()
  push()
  return allow
}

/** One-time Safe Browsing notice (no phishing/malware lists in the in-app Browser). */
export async function maybeSafeBrowsingNotice(): Promise<void> {
  if (!data || data.prefs.safeBrowsingNotice) return
  const opts: Electron.MessageBoxOptions = {
    type: 'info',
    buttons: ['Got it'],
    defaultId: 0,
    title: 'Browser safety',
    message: SAFE_BROWSING_NOTICE
  }
  const parent = hostOf(MAIN_WINDOW)
  if (parent) await dialog.showMessageBox(parent, opts)
  else await dialog.showMessageBox(opts)
  data.prefs.safeBrowsingNotice = true
  touch()
}

/** The session tabs use: a persistent partition inside the data folder, or a temporary one that lives in memory. */
function browserSession(priv = false): Session {
  const prefs = data?.prefs ?? defaultPrefs()
  // A guest's pages always live in memory; the guest's folder is wiped at the end anyway.
  // Private Browsing has its own partition without `persist:`: it lives in memory only and is wiped when its last window closes.
  const ses = electronSession.fromPartition(priv ? PRIVATE_PARTITION : prefs.rememberSignIns && !isGuestRole() ? 'persist:browser' : 'browser-temp')
  if (!hardened.has(ses)) {
    hardened.add(ses)
    // Permissions: deny by default; prompt once per origin+permission; remember allow/deny (revocable in settings).
    ses.setPermissionRequestHandler((wc, permission, cb) => {
      void decideSitePermission(wc, permission).then((allow) => {
        if (!allow) {
          const tab = tabOf(wc.id)
          if (tab && !tab.denied.includes(permission)) {
            tab.denied = [...tab.denied, permission].slice(-8)
            push()
          }
        }
        cb(allow)
      }).catch(() => cb(false)) // deny by default: a failed decision never grants
    })
    ses.setPermissionCheckHandler((_wc, permission, requestingOrigin) => {
      return checkSitePermission({ locked: locked || !data, priv, permission, requestingOrigin, map: data?.prefs.sitePermissions })
    })
    ses.setDevicePermissionHandler(() => false)
    ses.setDisplayMediaRequestHandler((_req, cb) => cb({}))
    // Ordinary page downloads are cancelled; dangerous types get an explicit warning. Media save uses extraction (D7).
    ses.on('will-download', (e, item) => {
      e.preventDefault()
      const name = item.getFilename?.() ?? item.getURL?.() ?? ''
      if (dangerousDownloadName(name) || [...DANGEROUS_DOWNLOAD_EXT].some((ext) => name.toLowerCase().includes(`.${ext}`))) {
        const opts: Electron.MessageBoxOptions = {
          type: 'warning',
          title: 'Program or script download blocked',
          message: 'This file looks like a program or script. The in-app Browser will not save it.',
          detail: `${name}\n\n${SAFE_BROWSING_NOTICE}`,
          buttons: ['OK']
        }
        const parent = hostOf(MAIN_WINDOW)
        void (parent ? dialog.showMessageBox(parent, opts) : dialog.showMessageBox(opts))
      }
    })
    // Nothing but web schemes leaves this session: no file:, media: or other app/OS scheme, in any frame or sub-request.
    ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, cb) => {
      let ok = false
      try {
        ok = WEB_SCHEMES.has(new URL(details.url).protocol)
      } catch {
        ok = false
      }
      // Requests the main process makes for extraction (no page behind them) and each of their redirects must also pass the guard.
      if (ok && !details.webContentsId && requestGuard && /^https?:/i.test(details.url)) {
        void requestGuard(details.url).then((good) => cb({ cancel: !good }))
        return
      }
      cb({ cancel: !ok })
    })
    // Media the page loads is noted by address, type and size only (D6); nothing is fetched and no header is kept.
    ses.webRequest.onResponseStarted({ urls: ['<all_urls>'] }, (details) => {
      if (locked || !details.webContentsId) return
      const tab = tabOf(details.webContentsId)
      if (!tab) return
      const headers = (details.responseHeaders ?? {}) as Record<string, string[] | string | undefined>
      const item = classifyResponse({ url: details.url, resourceType: details.resourceType, contentType: contentTypeFromHeaders(headers), contentLength: sizeFromHeaders(headers), status: details.statusCode })
      if (!item) return
      tab.media.net = addNetwork(tab.media.net, item)
      mediaChanged(tab)
    })
    // Normal desktop Chrome identity for this session only (app windows keep Electron's UA).
    applyBrowserSessionIdentity(
      ses,
      buildBrowserChromeIdentity({
        chromeVersion: process.versions.chrome,
        languages: app.getPreferredSystemLanguages()
      })
    )
  }
  return ses
}

// --- Tabs ------------------------------------------------------------------------------------------------------------

const tabOf = (webContentsId: number): Tab | undefined => [...tabs.values()].find((t) => t.view.webContents.id === webContentsId)

function describeError(code: number, text: string): string {
  if (code === -105 || code === -137) return "That website's name could not be found. Check the address."
  if (code === -106 || code === -109 || code === -118) return 'There is no internet connection, or the site did not answer.'
  if (code === -102) return 'The website refused the connection.'
  if (code <= -200 && code >= -299) return "The website's security certificate is not trusted, so it was not opened."
  if (code === -3) return ''
  return text ? `The page could not be loaded (${text.replace(/^net::/, '').replace(/_/g, ' ').toLowerCase()}).` : 'The page could not be loaded.'
}

function viewOf(t: Tab): TabView {
  const wc = t.view.webContents
  const nav = wc.navigationHistory
  return {
    id: t.id,
    title: t.title,
    url: t.url,
    loading: t.loading,
    canBack: !wc.isDestroyed() && nav.canGoBack(),
    canForward: !wc.isDestroyed() && nav.canGoForward(),
    error: t.error,
    blocked: t.blocked,
    denied: t.denied,
    logins: t.logins,
    media: { count: mergeMedia(t.media.scan, t.media.net).length, rev: t.media.rev, scanning: t.media.scanning },
    savePrompt: t.pending ? ({ site: t.pending.origin, username: t.pending.username, update: !!t.pending.existing } satisfies SavePrompt) : null
  }
}

/** The window that shows a Browser window (the main one is the editor or its pop-out). */
const hostOf = (winId: number): BrowserWindow | null => {
  const w = winId === MAIN_WINDOW ? hooks?.editor() : extraHosts.get(winId)
  return w && !w.isDestroyed() ? w : null
}
const winIdOf = (tabId: number): number => windowOf(wins, tabId)?.id ?? MAIN_WINDOW
/** Which Browser window a message came from: the main host, an extra window, or none (the editor while the Browser is popped out). */
function windowOfSender(senderId: number): number | null {
  const main = hostOf(MAIN_WINDOW)
  if (main && main.webContents.id === senderId) return MAIN_WINDOW
  for (const [id, w] of extraHosts) if (!w.isDestroyed() && w.webContents.id === senderId) return id
  return null
}
const isActiveTab = (tabId: number): boolean => activeOf(wins, winIdOf(tabId)) === tabId

function snapshot(winId: number): BrowserSnapshot {
  const can = !!hooks?.lockConfigured()
  if (locked || !data) return { state: LOCKED_STATE(can), data: null }
  const { session: _s, history, windows: _w, ...rest } = data
  const list = tabsOf(winId)
  const windows = wins.map((w, i) => {
    const t = tabs.get(activeOf(wins, w.id) ?? -1)
    const shown = (t?.title || (t?.url ? siteOf(t.url) : '') || '').slice(0, 32)
    const priv = isPrivateWin(w.id)
    return { id: w.id, label: `Window ${i + 1}${w.id === MAIN_WINDOW ? ' (main)' : ''}${priv ? ' (Private)' : ''}${shown && !priv ? `: ${shown}` : ''}`, tabs: w.tabs.length, private: priv }
  })
  return { state: { locked: false, canProtect: can, tabs: list.map(viewOf), active: activeOf(wins, winId), windowId: winId, windows, private: isPrivateWin(winId) }, data: { ...rest, historyCount: history.length } }
}

/** Taskbar / Alt+Tab titles of the extra Browser windows: neutral while the app or Browser is locked, in a decoy session, or with privacy on. */
function retitle(): void {
  const concealed = locked || !!hooks?.appLocked()
  for (const w of wins) {
    if (w.id === MAIN_WINDOW) continue
    const host = hostOf(w.id)
    if (!host || host.isDestroyed()) continue
    const t = tabs.get(activeOf(wins, w.id) ?? -1)
    host.setTitle(browserHostTitle({ pageTitle: t?.title ?? '', concealed, neutral: !!hooks?.neutralTitles?.(), private: isPrivateWin(w.id) }))
  }
}

function push(): void {
  if (hooks?.appLocked()) {
    retitle()
    return
  }
  // A locked Browser reveals nothing, not even that tabs exist. Each window gets its own tabs.
  for (const w of wins) {
    const host = hostOf(w.id)
    if (!host) continue
    sendTo(host.webContents.id, 'browser:state', snapshot(w.id))
  }
  retitle()
}

/** Host window ids that already received a one-shot drag-region refresh after a live page attach. */
const dragRegionRefreshed = new Set<number>()

/** Places each window's active page over the area that window's renderer reported; every other tab and a locked Browser are hidden. */
function layout(): void {
  for (const t of tabs.values()) {
    const winId = winIdOf(t.id)
    const win = hostOf(winId)
    const g = geometry.get(winId)
    const zoom = win ? win.webContents.getZoomFactor() : 1
    const live = !!win && !!g?.shown && !locked && isActiveTab(t.id) && !!t.url && t.error === null
    if (live && g) t.view.setBounds({ x: Math.round(g.rect.x * zoom), y: Math.round(g.rect.y * zoom), width: Math.max(0, Math.round(g.rect.width * zoom)), height: Math.max(0, Math.round(g.rect.height * zoom)) })
    t.view.setVisible(live)
    if (!live) {
      if (dragRegionRefreshed.delete(winId) && win && !win.isDestroyed() && typeof win.setTitleBarOverlay === 'function') {
        try {
          win.setTitleBarOverlay({ color: '#00000000', symbolColor: '#ffffff', height: 28 })
        } catch {
          /* ignore */
        }
      }
    }
    // WebContentsView can leave a stale -webkit-app-region drag map that swallows real clicks on the
    // integrated title bar (CDP clicks still work). One nudge per live attach republishes regions.
    if (live && win && !win.isDestroyed() && !dragRegionRefreshed.has(winId)) {
      dragRegionRefreshed.add(winId)
      try {
        // Nudge bounds + re-apply titleBarOverlay so Chromium rebuilds the caption/drag hit map after WebContentsView attach.
        const b = win.getBounds()
        win.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height + 1 })
        win.setBounds(b)
        if (typeof win.setTitleBarOverlay === 'function') {
          // Drop overlay height to 0 while a page view is live: with WebContentsView, the overlay's
          // full-width caption hit-test plus any drag region swallows real clicks on the chrome.
          // Caption buttons return when the page is hidden (layout clears dragRegionRefreshed).
          win.setTitleBarOverlay({ color: '#00000000', symbolColor: '#ffffff', height: 0 })
        }
      } catch {
        /* ignore */
      }
    }
  }
}

function openTab(url: string, activate = true, winId = MAIN_WINDOW): Tab | null {
  const win = hostOf(winId)
  if (!win || locked || tabRefusal(wins, winId)) return null
  const view = new WebContentsView({
    webPreferences: {
      // No preload and no node: a web page gets none of the app's API (D3 plan §1). The session is not the app's default
      // one, so `media://` is not even registered for it.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: false,
      session: browserSession(isPrivateWin(winId))
    }
  })
  const tab: Tab = { private: isPrivateWin(winId), id: nextId++, view, url: '', title: '', loading: false, error: null, blocked: [], denied: [], lastGesture: -GESTURE_QUIET, nextBlocked: 1, logins: [], loginKey: '', probing: false, again: false, typed: null, submitAt: 0, pending: null, dismissed: '', media: { scan: [], net: [], rev: 0, gen: 0, scanning: false, page: 0, thumbs: new Map(), fetching: new Set() }, faviconUrls: [] }
  tabs.set(tab.id, tab)
  wins = addTab(wins, winId, tab.id, activate)
  win.contentView.addChildView(view)
  view.setVisible(false)
  wire(tab)
  if (url) navigate(tab, url)
  layout()
  touch()
  push()
  return tab
}

function wire(tab: Tab): void {
  const wc = tab.view.webContents
  const sync = (): void => {
    if (wc.isDestroyed()) return
    const cur = wc.getURL()
    if (cur && mayNavigate(cur)) tab.url = cur
    tab.title = wc.getTitle() || tab.title
    push()
  }
  // Keep navigator.webdriver / userAgentData aligned with the session Chrome identity (Browser tabs only).
  const paintIdentity = (): void => {
    if (wc.isDestroyed()) return
    const identity = buildBrowserChromeIdentity({
      chromeVersion: process.versions.chrome,
      languages: app.getPreferredSystemLanguages()
    })
    void wc.executeJavaScript(browserPageIdentityScript(identity), true).catch(() => {})
  }
  wc.on('dom-ready', paintIdentity)
  wc.on('did-start-loading', () => {
    tab.loading = true
    tab.error = null
    push()
  })
  wc.on('did-stop-loading', () => {
    tab.loading = false
    sync()
    if (mediaWins.has(winIdOf(tab.id)) && isActiveTab(tab.id)) void scanMedia(tab)
  })
  wc.on('did-navigate', () => {
    tab.logins = []
    tab.loginKey = ''
    sync()
    layout()
    // Private Browsing never records a visit.
    if (!tab.private && data?.prefs.saveHistory && tab.url) {
      const now = Date.now()
      data.history = pruneHistory(addHistory(data.history, { url: tab.url, title: tab.title, at: now }), data.prefs.historyDays, now)
      touch()
    }
  })
  wc.on('did-navigate-in-page', sync)
  // A sign-in form usually submits by navigating: read what was typed before the old page goes away.
  wc.on('did-start-navigation', (e) => {
    if (e.isMainFrame && !e.isSameDocument) {
      clearMedia(tab)
      tab.faviconUrls = []
      navigatingAway(tab)
      void probe(tab)
    }
  })
  wc.on('page-favicon-updated', (_e, favicons) => {
    tab.faviconUrls = (Array.isArray(favicons) ? favicons : []).filter((u) => typeof u === 'string' && /^https?:/i.test(u)).slice(0, 4)
  })
  wc.on('page-title-updated', (_e, title) => {
    tab.title = title.slice(0, 200)
    // The visit was recorded when the page committed, before its title was known: fill it in.
    const last = data && !tab.private ? data.history[data.history.length - 1] : undefined
    if (data && last && last.url === tab.url && last.title !== tab.title) {
      data.history[data.history.length - 1] = { ...last, title: tab.title }
      touch()
    }
    push()
  })
  wc.on('did-fail-load', (_e, code, text, _url, isMainFrame) => {
    if (!isMainFrame) return
    const msg = describeError(code, text)
    if (!msg) return
    tab.loading = false
    tab.error = msg
    layout()
    push()
  })
  wc.on('render-process-gone', () => {
    tab.loading = false
    tab.error = 'This page stopped working. Reload it to try again.'
    layout()
    push()
  })
  // Pages may only be taken to web addresses, by link, script or redirect.
  const guard = (e: { preventDefault(): void }, url: string): void => {
    if (!mayNavigate(url)) e.preventDefault()
  }
  wc.on('will-navigate', guard)
  wc.on('will-redirect', guard)
  wc.on('will-frame-navigate', (e) => {
    if (!mayNavigate(e.url)) e.preventDefault()
  })
  wc.on('devtools-opened', () => wc.closeDevTools())
  // The right-click menu exists for the Browser's pages only (this handler is on their web contents, nothing else's).
  wc.on('context-menu', (_e, params) => showMenu(tab, params))
  // What counts as the user asking for a window: a mouse button or key pressed in this page just now.
  wc.on('before-input-event', (e, input) => {
    // Ctrl+N inside a page opens a new Browser window (the editor's Ctrl+N is "New project", which a page never reaches).
    if (input.type === 'keyDown' && input.control && !input.alt && !input.shift && !input.meta && input.key.toLowerCase() === 'n') {
      e.preventDefault()
      newWindow('')
      return
    }
    if (input.type === 'keyDown' && input.control && !input.alt && input.shift && !input.meta && input.key.toLowerCase() === 'n') {
      e.preventDefault()
      newWindow(data?.prefs.homepage ?? '', { private: true })
      return
    }
    if (input.type === 'keyDown' || input.type === 'mouseDown') tab.lastGesture = Date.now()
    // Enter or a click may submit a sign-in form: read what is typed before the page can navigate away.
    if ((input.type === 'keyDown' && input.key === 'Enter') || input.type === 'mouseDown') {
      tab.submitAt = Date.now()
      void probe(tab)
    }
  })
  wc.on('input-event' as never, ((_e: unknown, ev: { type?: string }) => {
    if (ev?.type === 'mouseDown' || ev?.type === 'mouseUp' || ev?.type === 'rawKeyDown') tab.lastGesture = Date.now()
    // Input that does not pass through before-input-event (for example Enter on a focused field) still counts as a submit.
    if (ev?.type === 'mouseDown' || ev?.type === 'rawKeyDown') {
      tab.submitAt = Date.now()
      void probe(tab)
    }
  }) as never)
  wc.setWindowOpenHandler((d) => {
    const opener = tab.url || wc.getURL()
    const decision = decidePopup({
      blockPopups: data?.prefs.blockPopups !== false,
      allowedSites: data?.prefs.allowedSites ?? [],
      opener,
      target: d.url,
      sinceGestureMs: Date.now() - tab.lastGesture
    })
    if (decision === 'open') openTab(d.url, true, winIdOf(tab.id))
    else if (mayNavigate(d.url)) {
      tab.blocked = addBlocked(tab.blocked, d.url, siteOf(opener) ?? '', tab.nextBlocked++)
      push()
    }
    return { action: 'deny' }
  })
}

function navigate(tab: Tab, url: string): void {
  const ok = checkUrl(url)
  if (!ok.ok) {
    tab.error = ok.error
    return
  }
  tab.url = ok.url
  tab.error = null
  tab.view.webContents.loadURL(ok.url).catch(() => {
    // did-fail-load reports the reason; an aborted load (a newer navigation) needs nothing.
  })
}

function closeTab(id: number): void {
  const tab = tabs.get(id)
  if (!tab) return
  const winId = winIdOf(id)
  tabs.delete(id)
  const gone = removeTab(wins, id)
  wins = gone.windows
  try {
    hostOf(winId)?.contentView.removeChildView(tab.view)
  } catch {
    // already detached
  }
  if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close({ waitForBeforeUnload: false })
  // A window whose last tab went closes with it (the main Browser stays and shows its empty state).
  for (const c of gone.closed) dropWindow(c)
  layout()
  // (Closing everything at once — lock, quit — must not mark the now-empty Browser as the state to save.)
  if (!bulkClose) touch()
  push()
}
let bulkClose = false

/** Moves a page from one window's view tree to another's; the page itself (history, state, id) is untouched. */
function reparent(tab: Tab, fromId: number, toId: number): void {
  if (fromId === toId) return
  try {
    hostOf(fromId)?.contentView.removeChildView(tab.view)
  } catch {
    // already detached
  }
  hostOf(toId)?.contentView.addChildView(tab.view)
  tab.view.setVisible(false)
}

/** Makes an extra window's host and bookkeeping, or says why not. `near` is where a torn-off tab was dropped. */
function createWindow(place?: { bounds?: SavedBrowserWindow['bounds']; maximized?: boolean; near?: { x: number; y: number } | null; private?: boolean }): { id: number } | { error: string } {
  const why = windowRefusal(wins)
  if (why) return { error: why }
  if (locked || hooks?.appLocked()) return { error: 'The Browser is locked.' }
  const id = nextWindowId(wins, winCounter)
  winCounter = id + 1
  const { private: priv, ...rest } = place ?? {}
  const host = openBrowserWindow({ ...rest, onChanged: touch, onClosed: () => windowClosed(id) })
  if (!host) return { error: 'The new window could not be opened.' }
  extraHosts.set(id, host)
  if (priv) privateWins.add(id)
  geometry.set(id, { rect: { x: 0, y: 0, width: 0, height: 0 }, shown: false })
  wins = addWindow(wins, id)
  touch()
  return { id }
}

/** Takes an extra window out of the books and destroys it (its tabs have already left it, or are closed by the caller). */
function dropWindow(id: number): void {
  const host = extraHosts.get(id)
  extraHosts.delete(id)
  geometry.delete(id)
  mediaWins.delete(id)
  wins = wins.filter((w) => w.id !== id)
  if (host && !host.isDestroyed()) host.destroy()
  forgetPrivate(id)
}

/** A private window is gone; with the last one the private partition is wiped. */
function forgetPrivate(id: number): void {
  if (!privateWins.delete(id)) return
  if (privateWins.size === 0) void wipePrivate()
}

/** The user (or the lock) closed an extra window: the pages in it close with it, like any browser. */
function windowClosed(id: number): void {
  if (!extraHosts.has(id) && !wins.some((w) => w.id === id)) return
  const host = extraHosts.get(id)
  if (host && !host.isDestroyed()) clearBrowserChromeOverlay(host.id)
  extraHosts.delete(id)
  for (const t of tabsOf(id)) closeTab(t.id)
  geometry.delete(id)
  mediaWins.delete(id)
  wins = wins.filter((w) => w.id !== id)
  forgetPrivate(id)
  touch()
  push()
}

/** Opens an extra window with a tab (an address, or blank). Reports why it could not. */
function newWindow(url: string, spec?: { near?: { x: number; y: number } | null; private?: boolean }): { ok: boolean; error?: string } {
  const why = newWindowRefusal(wins)
  if (why) return { ok: false, error: why }
  const made = createWindow({ ...(spec?.near ? { near: spec.near } : {}), ...(spec?.private ? { private: true } : {}) })
  if ('error' in made) return { ok: false, error: made.error }
  if (!openTab(url, true, made.id)) {
    dropWindow(made.id)
    return { ok: false, error: 'The new window could not be opened.' }
  }
  return { ok: true }
}

/**
 * Moves a tab to another window or to a new one. The page keeps its id and its history (it is the same page, attached to
 * the other window). The tab becomes the active one of the window it lands in.
 */
function moveTabTo(tabId: number, to: number | 'new', near?: { x: number; y: number } | null): { ok: boolean; error?: string } {
  const tab = tabs.get(tabId)
  if (!tab || locked) return { ok: false, error: 'That tab is not open.' }
  const from = windowOf(wins, tabId)
  if (!from) return { ok: false, error: 'That tab is not open.' }
  let target: number
  // A page keeps the session it was opened in: a private tab never joins a normal window, nor the other way round.
  if (to !== 'new' && isPrivateWin(to) !== tab.private) return { ok: false, error: tab.private ? 'A private tab can only move to a private window.' : 'A tab from a normal window cannot move into a private window.' }
  if (to === 'new') {
    if (from.tabs.length === 1 && from.id !== MAIN_WINDOW) return { ok: true } // already alone in a window of its own
    const made = createWindow({ ...(near ? { near } : {}), ...(tab.private ? { private: true } : {}) })
    if ('error' in made) return { ok: false, error: made.error }
    target = made.id
  } else target = to
  if (!hostOf(target)) {
    if (to === 'new') dropWindow(target)
    return { ok: false, error: 'That Browser window is not available.' }
  }
  const moved = moveTabModel(wins, tabId, target, target)
  if (!moved.ok) {
    if (to === 'new') dropWindow(target)
    return { ok: false, error: moved.error }
  }
  wins = moved.windows
  reparent(tab, from.id, moved.to)
  for (const c of moved.closed) dropWindow(c)
  layout()
  touch()
  push()
  if (mediaWins.has(moved.to)) void scanMedia(tab)
  return { ok: true }
}

/** Brings every other window's tabs into one window; emptied windows close. */
function mergeInto(winId: number): { ok: boolean; error?: string } {
  if (locked) return { ok: false, error: 'The Browser is locked.' }
  if (!hostOf(winId)) return { ok: false, error: 'That Browser window is not available.' }
  // Only windows of the same kind merge: private and normal pages never share a window.
  const kind = isPrivateWin(winId)
  const same = wins.filter((w) => isPrivateWin(w.id) === kind)
  const m = mergeAll(same, winId)
  const before = wins
  const merged = new Map(m.windows.map((w) => [w.id, w]))
  wins = wins.flatMap((w) => (isPrivateWin(w.id) !== kind ? [w] : merged.has(w.id) ? [merged.get(w.id)!] : []))
  for (const id of m.moved) {
    const tab = tabs.get(id)
    const was = windowOf(before, id)
    if (tab && was) reparent(tab, was.id, winId)
  }
  for (const c of m.closed) dropWindow(c)
  layout()
  touch()
  push()
  return m.left > 0 ? { ok: false, error: `${m.left} tab${m.left === 1 ? '' : 's'} did not fit: up to ${MAX_TABS} tabs fit in one window. They stay in their own windows.` } : { ok: true }
}

/**
 * The Browser moved between the editor and its pop-out window (or back): the main window's pages are closed and reopened
 * in the new host by reloading their addresses (a page cannot move between windows of different kinds). Extra windows
 * are not affected.
 */
export function rehostBrowser(): void {
  if (locked || !started) return
  const h = captureHeld()
  for (const t of tabsOf(MAIN_WINDOW)) closeTab(t.id)
  held = { urls: h.urls, active: h.active, extra: [] }
  reopen = true
}
let reopen = false

/** Destroys every page now (lock, shutdown): nothing keeps playing, loading or holding page memory. */
export function closeBrowserViews(): void {
  clearAllBrowserChromeOverlays()
  mediaWins.clear()
  bulkClose = true
  try {
    for (const id of [...tabs.keys()]) closeTab(id)
  } finally {
    bulkClose = false
  }
}

// --- Saved passwords (D5) --------------------------------------------------------------------------------------------

/** An isolated world: the page's own scripts cannot see or change what runs in it. */
const WORLD = 2051
const PENDING_MS = 120_000
/** Raised whenever the saved logins change, so each tab works out its suggestions again. */
let storeRev = 0
let pollTimer: NodeJS.Timeout | null = null
let clipTimer: NodeJS.Timeout | null = null
let clipValue = ''

/**
 * Asks the page (top frame, isolated world) whether a sign-in form shows and what was typed into one. The origin
 * always comes from the address the browser itself reports, never from the page. Nothing is injected on other schemes.
 */
async function probe(tab: Tab): Promise<void> {
  const wc = tab.view.webContents
  if (locked || wc.isDestroyed() || hooks?.appLocked() || !data) return
  if (tab.probing) {
    tab.again = true
    return
  }
  const origin = savableOrigin(wc.getURL())
  if (!origin) {
    tab.typed = null
    if (tab.logins.length) {
      tab.logins = []
      tab.loginKey = ''
      push()
    }
    return
  }
  tab.probing = true
  try {
    // A page that is being replaced may never answer: give up after a moment rather than block the next look.
    const raw: unknown = await Promise.race([
      wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: PROBE_SCRIPT }]) as Promise<unknown>,
      new Promise<unknown>((_r, rej) => setTimeout(() => rej(new Error('timeout')), 2000))
    ])
    if (wc.isDestroyed() || locked) return
    const res = parseProbe(raw)
    const same = savableOrigin(wc.getURL()) === origin
    // What is typed now is remembered briefly: a sign-in that navigates away is saved from this, since the page may be
    // gone before it can be asked again.
    if (same && res.typed) tab.typed = { origin, ...res.typed, at: Date.now() }
    if (same && res.cap) await consider(tab, origin, res.cap.username, res.cap.password)
    const lk = `${origin}|${storeRev}|${res.form}`
    if (same && lk !== tab.loginKey) {
      tab.loginKey = lk
      const cur = res.form ? await readStore() : null
      tab.logins = cur && cur.state === 'ok' ? loginsFor(cur.store, origin).map((l) => ({ id: l.id, username: l.username })) : []
      push()
    }
  } catch {
    // The page went away or is not scriptable; nothing to offer.
  } finally {
    tab.probing = false
    if (tab.again) {
      tab.again = false
      void probe(tab)
    }
  }
}

/** Turns a sign-in the user just made into a "Save password?" prompt (unless refused, unchanged or already asked). */
async function consider(tab: Tab, origin: string, username: string, password: string): Promise<void> {
  // Private Browsing never offers to save a password (saved ones are still listed, and filled only when the user picks one).
  if (tab.private || !data?.prefs.offerPasswords || tab.pending || !storeAvailability().ok) return
  const key = `${origin}
${username}
${password}`
  if (key === tab.dismissed) return
  const cur = await readStore()
  if (cur.state !== 'ok' && cur.state !== 'none') return
  const o = offerFor(cur.state === 'ok' ? cur.store : emptyStore(), origin, username, password)
  if (o.offer === 'none' || tab.pending || locked) return
  tab.pending = { origin, username, password, ...(o.existing ? { existing: o.existing } : {}), at: Date.now() }
  push()
}

/** The page is navigating away right after a click or Enter: offer to save what was typed (the sign-in most likely went through). */
function navigatingAway(tab: Tab): void {
  const t = tab.typed
  tab.typed = null
  if (t && Date.now() - t.at < 8000 && Date.now() - tab.submitAt < 3000) void consider(tab, t.origin, t.username, t.password)
}

function pollProbes(): void {
  if (locked || hooks?.appLocked()) return
  for (const t of tabs.values()) {
    if (t.pending && Date.now() - t.pending.at > PENDING_MS) {
      t.pending = null
      push()
    }
  }
  for (const w of wins) {
    const t = tabs.get(activeOf(wins, w.id) ?? -1)
    if (t && !t.loading && !t.error && t.url) void probe(t)
  }
}

function stopPolling(): void {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = null
}

/** Puts a password on the clipboard for 30 seconds (cleared only if it is still there). */
function copySecret(text: string): void {
  clearClipboard()
  clipboard.writeText(text)
  clipValue = text
  clipTimer = setTimeout(clearClipboard, 30_000)
}

export function clearClipboard(): void {
  if (clipTimer) clearTimeout(clipTimer)
  clipTimer = null
  const mine = clipValue
  clipValue = ''
  if (!mine) return
  try {
    void Promise.resolve(clipboard.readText())
      .then((now) => (now === mine ? clipboard.clear() : undefined))
      .catch(() => {})
  } catch {
    // clipboard unavailable
  }
}

// --- Media on this page (D6) -----------------------------------------------------------------------------------------
// Detection only: the page is read in the isolated world (the one the password probe uses; it cannot see the page's
// variables and nothing is sent to the page), and the session notes the media responses it sees. Nothing is
// downloaded. The lists live in main memory per tab and go with the tab (close, navigation) or the Browser lock.

/** The windows whose "Media on this page" sidebar is open: only their active pages are scanned. */
const mediaWins = new Set<number>()
let mediaTimer: NodeJS.Timeout | null = null
const SCAN_MS = 4000

function mediaChanged(tab: Tab): void {
  tab.media.rev++
  if (mediaTimer) return
  mediaTimer = setTimeout(() => {
    mediaTimer = null
    push()
  }, 300)
}

/** A new page in the tab: its old list, and any scan still running for the old page, are discarded. */
function clearMedia(tab: Tab): void {
  tab.media.gen++
  tab.media.page++
  tab.media.thumbs.clear()
  tab.media.fetching.clear()
  tab.media.scan = []
  tab.media.net = []
  tab.media.scanning = false
  mediaChanged(tab)
}

// --- Thumbnails the page could not draw itself ---------------------------------------------------------------------------
// A page script cannot read the pixels of a cross-origin picture (the canvas is tainted), of a lazy picture that has not loaded,
// or of a video poster. Those are fetched by the main process through the tab's own session (so a private tab's picture loads
// in the private session, with that session's request guard), decoded in a sandboxed helper (PNG/JPEG/WebP/AVIF/GIF/BMP/SVG),
// shrunk to 96 px and kept as a small JPEG in main memory with the rest of the list. Nothing is written to disk.
// Videos without a poster keep the neutral list placeholder (no network fetch of the video for a preview).

const THUMB_PARALLEL = 3

/** An item with a fetched result applied: its picture + signature format, or the reason it has none. */
const withThumb = (x: MediaItem, r: ThumbResult): MediaItem => {
  if (!('thumb' in r)) return { ...x, noThumb: r.why }
  // Video list label stays the container (MP4/…), never the poster’s picture type (PNG/JPEG/…).
  if (x.kind === 'video' || x.kind === 'stream') return { ...x, thumb: r.thumb, noThumb: undefined }
  return { ...x, thumb: r.thumb, format: r.format, noThumb: undefined }
}

/**
 * Gives the picture-less items of a scan a thumbnail, biggest first, a few at a time. Results are kept per page (`media.thumbs`),
 * so a rescan of the same page (the page loading more, the sidebar opening, "Scan again") neither drops a fetch in progress
 * nor fetches again; only a new page or a lock makes the work stale. (Before, every rescan bumped the scan counter the fetches
 * checked, so on a busy page that keeps loading most fetches were thrown away and the items stayed without a preview.)
 */
async function fillThumbs(tab: Tab, wanted: MediaItem[], posters: Record<string, string>, page: number): Promise<void> {
  const queue = wanted.filter((m) => !tab.media.fetching.has(m.id) && !tab.media.thumbs.has(m.id))
  if (!queue.length) return
  for (const m of queue) tab.media.fetching.add(m.id)
  const ses = browserSession(tab.private)
  const stale = (): boolean => tab.media.page !== page || locked || tab.view.webContents.isDestroyed()
  const worker = async (): Promise<void> => {
    for (let m = queue.shift(); m; m = queue.shift()) {
      if (stale()) return
      const r = await remoteThumb(ses, posters[m.id] ?? m.url, tab.url, MAX_THUMB_CHARS)
      if (stale()) return
      const same = m.id
      tab.media.fetching.delete(same)
      tab.media.thumbs.set(same, r)
      tab.media.scan = tab.media.scan.map((x) => (x.id === same ? withThumb(x, r) : x))
      mediaChanged(tab)
    }
  }
  await Promise.all(Array.from({ length: Math.min(THUMB_PARALLEL, queue.length) }, worker))
}

/** Reads the page for media. A newer scan or a navigation makes an older answer stale and it is dropped. */
async function scanMedia(tab: Tab): Promise<void> {
  const wc = tab.view.webContents
  if (locked || wc.isDestroyed() || hooks?.appLocked() || !data || !tab.url || tab.error) return
  const gen = ++tab.media.gen
  const url = wc.getURL()
  if (!mayNavigate(url)) return
  tab.media.scanning = true
  push()
  let found: MediaItem[] = []
  let posters: Record<string, string> = {}
  try {
    const raw: unknown = await Promise.race([
      wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: SCAN_SCRIPT }]) as Promise<unknown>,
      new Promise<unknown>((_r, rej) => setTimeout(() => rej(new Error('timeout')), SCAN_MS))
    ])
    found = parseScan(raw)
    posters = scanPosters(raw)
  } catch {
    found = []
  }
  if (tab.media.gen !== gen || locked || wc.isDestroyed() || wc.getURL() !== url) return
  // A rescan of the same page keeps the pictures already drawn and the fetch results (they are not fetched again).
  const drawn = new Map(tab.media.scan.filter((x) => x.thumb).map((x) => [x.id, x.thumb]))
  found = found.map((x) => {
    if (x.thumb) return x
    if (drawn.has(x.id)) return { ...x, thumb: drawn.get(x.id)! }
    const r = tab.media.thumbs.get(x.id)
    return r ? withThumb(x, r) : x
  })
  // Items whose fetch already failed keep their reason and are not planned again.
  const plan = planThumbs(found.filter((x) => !x.noThumb), posters)
  const planned = new Map(plan.items.map((x) => [x.id, x]))
  tab.media.scan = found.map((x) => planned.get(x.id) ?? x)
  tab.media.scanning = false
  mediaChanged(tab)
  void fillThumbs(tab, plan.wanted, posters, tab.media.page).catch(() => {})
}

/** The merged list for the sidebar (with thumbnails). Empty while locked. */
function mediaList(tab: Tab): MediaItem[] {
  return locked ? [] : mergeMedia(tab.media.scan, tab.media.net)
}

/** Extraction (D7) hears about Browser locks synchronously: 'locked' (Browser only), 'forgot' (the app locked), 'unlocked'. */
type LockEvent = 'locked' | 'forgot' | 'unlocked'
const lockListeners = new Set<(e: LockEvent) => void>()
export function onBrowserLock(fn: (e: LockEvent) => void): void {
  lockListeners.add(fn)
}

/** The session extraction downloads with (the same one the tabs use, so sign-ins apply); null while the Browser or the app is locked. */
export const extractCompatMode = (): 'standard' | 'enhanced' => (data?.prefs.extractCompat === 'enhanced' ? 'enhanced' : 'standard')

export function extractionSession(priv = false): Session | null {
  return locked || hooks?.appLocked() || !data ? null : browserSession(priv)
}

/** D7 registers here to receive what the user picked. Until then picking only keeps the selection in the sidebar. */
let mediaHandler: ((sel: MediaSelection) => Promise<{ ok: boolean; error?: string }>) | null = null
export function setMediaHandler(fn: ((sel: MediaSelection) => Promise<{ ok: boolean; error?: string }>) | null): void {
  mediaHandler = fn
}

/** Resolves picked ids against the tab's own list (the renderer only sends ids, never addresses). */
export function pickedMedia(tabId: number, ids: unknown, mode: 'download' | 'convert', options?: unknown): MediaSelection | null {
  const tab = tabs.get(tabId)
  if (!tab || locked || !Array.isArray(ids)) return null
  const want = new Set(ids.filter((i): i is string => typeof i === 'string'))
  const items = mediaList(tab)
    .filter((m) => want.has(m.id) && m.certainty !== 'unsupported')
    .map(({ thumb: _t, ...rest }) => rest)
  if (!items.length) return null
  return { tabId, pageUrl: tab.url, pageTitle: tab.title, items, mode, options, ...(tab.private ? { private: true } : {}) }
}

// --- Right-click menu (F3) -------------------------------------------------------------------------------------------
// The menu model is `shared/browserMenu.ts`. Everything the click carries (addresses, the clicked media type) comes from
// Electron's own context-menu event for this tab, is checked again when an item is chosen, and the menu never opens (or
// acts) while the Browser or the app is locked. Downloads use the same extraction jobs as the sidebar (D7).

interface MenuClick {
  pageUrl: string
  linkUrl: string
  linkText: string
  srcUrl: string
  mediaType: string
}

/** Tells the window that holds the tab (the answer to a menu choice appears there). */
function sendMenu(tab: Tab, ev: BrowserMenuEvent): void {
  const host = hostOf(winIdOf(tab.id))
  if (host) sendTo(host.webContents.id, 'browser:menu', ev)
}

function showMenu(tab: Tab, params: Electron.ContextMenuParams): void {
  const wc = tab.view.webContents
  const host = hostOf(winIdOf(tab.id))
  if (locked || hooks?.appLocked() || !data || !tabs.has(tab.id) || !host || host.isDestroyed() || wc.isDestroyed() || tab.error) return
  const click: MenuClick = { pageUrl: wc.getURL(), linkUrl: params.linkURL, linkText: params.linkText, srcUrl: params.srcURL, mediaType: params.mediaType }
  const src = cleanMediaUrl(click.srcUrl)
  const known = src ? mediaList(tab).find((m) => m.url === src) : undefined
  const entries = buildMenu({
    locked: false,
    pageUrl: click.pageUrl,
    linkUrl: click.linkUrl,
    srcUrl: click.srcUrl,
    mediaType: click.mediaType,
    media: known ? { certainty: known.certainty, note: known.note } : null,
    canBack: wc.navigationHistory.canGoBack(),
    canForward: wc.navigationHistory.canGoForward(),
    hasSelection: params.editFlags.canCopy,
    editable: params.isEditable,
    canPaste: params.editFlags.canPaste
  })
  if (!entries.length) return
  // Shared `.menu` overlay (same look as app menus); never native OS menu (UX-browser-window-menus-match-app).
  const items: OverlayMenuItem[] = []
  for (const e of entries) {
    if (e.sepBefore) items.push({ id: `sep-${items.length}`, label: '', separator: true })
    items.push({ id: e.id, label: entryLabel(e), enabled: e.enabled })
  }
  const g = geometry.get(winIdOf(tab.id))
  const x = (g?.rect.x ?? 0) + params.x
  const y = (g?.rect.y ?? 0) + params.y
  void runBrowserChromeOverlay(host, { action: 'menu', kind: 'context-menu', x, y, items }).then((r) => {
    if (!r.ok || !('id' in r) || !r.id) return
    void chooseMenu(tab, r.id as MenuId, click)
  })
}

/** The list entry for the clicked media: the page's own, or a new one for the clicked address (null when it cannot be fetched). */
function menuItemFor(tab: Tab, click: MenuClick, link: boolean): MediaItem | null {
  const url = cleanMediaUrl(link ? click.linkUrl : click.srcUrl)
  if (!url || url.startsWith('blob:')) return null
  const found = mediaList(tab).find((m) => m.url === url)
  if (found) return found.certainty === 'unsupported' ? null : found
  const ext = kindOfAddress(url)
  const mt = link ? ext : menuMediaKind(click.mediaType)
  const kind = !mt ? null : mt === 'image' ? (ext === 'gif' ? 'gif' : 'image') : ext === 'stream' ? 'stream' : mt
  const item = kind ? itemFromAddress(url, kind) : null
  if (!item) return null
  tab.media.net = addNetwork(tab.media.net, item)
  mediaChanged(tab)
  return item
}

type ChooseCtx = {
  tab: Tab
  click: MenuClick
  d: BrowserData
  say: (text: string) => void
  opened: (url: string) => void
  link: ReturnType<typeof checkUrl>
  page: ReturnType<typeof checkUrl>
  src: ReturnType<typeof checkUrl>
}

function chooseMenuBookmark(ctx: ChooseCtx, url: string, title: string, onBar: boolean): void {
  const { d, say } = ctx
  const next = addBookmark(d.bookmarks, { id: randomUUID(), title, url, showOnBar: onBar }, d.folders)
  const outcome = bookmarkOutcome(d.bookmarks, next, url)
  d.bookmarks = next
  if (outcome === 'added' || outcome === 'bar-changed') {
    touch()
    push()
  }
  say(bookmarkMessage(outcome, onBar))
}

function chooseMenuFetchMedia(ctx: ChooseCtx, mode: 'download' | 'library' | 'project' | 'convert', fromLink: boolean): void {
  const { tab, click, d, say } = ctx
  const item = menuItemFor(tab, click, fromLink)
  if (!item) return say('That media cannot be fetched by address, so it cannot be downloaded.')
  if (mode === 'download' && d.prefs.extractNotice) {
    const sel = pickedMedia(tab.id, [item.id], 'download')
    if (!sel || !mediaHandler) return say(sel ? 'Extraction is not available.' : 'That media cannot be fetched by address, so it cannot be downloaded.')
    void mediaHandler(sel).then((r) => say(r.ok ? 'Download started. Progress is in the Jobs tab.' : (r.error ?? 'The download could not be started.')))
    return
  }
  sendMenu(tab, {
    type: 'media',
    mode,
    tabId: tab.id,
    ids: [item.id],
    title: item.title,
    needsNotice: !d.prefs.extractNotice,
    kinds: [item.kind],
    size: item.size,
    duration: item.duration,
    detail: describeMedia(item)
  })
}

function chooseMenuChrome(tab: Tab, id: MenuId, wc: WebContents): boolean {
  if (id === 'back') {
    if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack()
    return true
  }
  if (id === 'forward') {
    if (wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward()
    return true
  }
  if (id === 'reload') {
    if (tab.url) wc.reload()
    return true
  }
  if (id === 'copy') {
    wc.copy()
    return true
  }
  if (id === 'paste') {
    wc.paste()
    return true
  }
  if (id === 'selectAll') {
    wc.selectAll()
    return true
  }
  return false
}

function chooseMenuLinkPage(ctx: ChooseCtx, id: MenuId): boolean {
  const { tab, click, d, say, opened, link, page } = ctx
  if (id === 'link:newtab') {
    if (link.ok) opened(link.url)
    return true
  }
  if (id === 'link:newwindow') {
    if (link.ok) {
      const r = newWindow(link.url)
      if (!r.ok && r.error) say(r.error)
    }
    return true
  }
  if (id === 'page:tabwindow') {
    const r = moveTabTo(tab.id, 'new')
    if (!r.ok && r.error) say(r.error)
    return true
  }
  if (id === 'link:copy') {
    if (link.ok) clipboard.writeText(link.url)
    return true
  }
  if (id === 'link:download') {
    if (link.ok) chooseMenuFetchMedia(ctx, 'download', true)
    return true
  }
  if (isHomeMenuId(id)) {
    const r = id === 'link:home' ? link : page
    if (r.ok) {
      d.prefs.homepage = r.url
      touch()
      push()
      say('Home page set.')
    }
    return true
  }
  if (isBookmarkMenuId(id)) {
    if (id === 'link:bm-bar' || id === 'link:bm-list') {
      if (link.ok) chooseMenuBookmark(ctx, link.url, click.linkText || link.url, id === 'link:bm-bar')
    } else if (page.ok) {
      chooseMenuBookmark(ctx, page.url, tab.title || page.url, id === 'page:bm-bar')
    }
    return true
  }
  return false
}

async function chooseMenuAddHome(ctx: ChooseCtx, id: 'link:add-home' | 'page:add-home'): Promise<void> {
  const { tab, click, d, say, link, page } = ctx
  const r = id === 'link:add-home' ? link : page
  if (!r.ok) return
  const title = id === 'link:add-home' ? click.linkText || r.url : tab.title || r.url
  const existing = findBookmark(d.bookmarks, r.url)
  let bmId = existing?.id
  if (!existing) {
    bmId = randomUUID()
    d.bookmarks = addBookmark(d.bookmarks, { id: bmId, title, url: r.url, showOnBar: false }, d.folders)
    touch()
    push()
  }
  const favicons = id === 'page:add-home' ? tab.faviconUrls : []
  const faviconKey = (await fetchAndSealHomeFavicon(browserSession(tab.private), r.url, favicons)) ?? undefined
  sendMenu(tab, { type: 'add-home', tile: { id: bmId!, url: r.url, title: existing?.title || title, faviconKey } })
  say('Added to Home.')
}

function chooseMenuMediaItems(ctx: ChooseCtx, id: MenuId): boolean {
  const { opened, src } = ctx
  if (id === 'media:newtab') {
    if (src.ok) opened(src.url)
    return true
  }
  if (id === 'media:copy') {
    if (src.ok) clipboard.writeText(src.url)
    return true
  }
  if (isMediaFetchMenuId(id)) {
    chooseMenuFetchMedia(ctx, mediaFetchMode(id), false)
    return true
  }
  return false
}

async function chooseMenu(tab: Tab, id: MenuId, click: MenuClick): Promise<void> {
  const wc = tab.view.webContents
  if (locked || hooks?.appLocked() || !data || !tabs.has(tab.id) || wc.isDestroyed()) return
  if (chooseMenuChrome(tab, id, wc)) return
  const here = winIdOf(tab.id)
  const say = (text: string): void => sendMenu(tab, { type: 'message', text })
  const ctx: ChooseCtx = {
    tab,
    click,
    d: data,
    say,
    opened: (url: string): void => {
      if (!openTab(url, true, here)) say(tabRefusal(wins, here) ?? 'The page could not be opened.')
    },
    link: checkUrl(click.linkUrl),
    page: checkUrl(click.pageUrl),
    src: checkUrl(click.srcUrl)
  }
  if (chooseMenuLinkPage(ctx, id)) return
  if (isAddHomeMenuId(id)) {
    await chooseMenuAddHome(ctx, id)
    return
  }
  chooseMenuMediaItems(ctx, id)
}

// --- Start, lock, unlock ---------------------------------------------------------------------------------------------

async function start(): Promise<void> {
  const d = await load()
  if (started) return
  started = true
  pollTimer ??= setInterval(pollProbes, 1000)
  const extra = restorableWindows(d.windows, { remember: !!hooks?.rememberWindows(), guest: isGuestRole(), locked: false })
  if (d.prefs.protect && hooks?.lockConfigured()) {
    locked = true
    held = { urls: initialUrls(d), active: 0, extra }
    return
  }
  openInitial(initialUrls(d))
  openExtra(extra)
  void maybeSafeBrowsingNotice()
}

/** Opens remembered or held extra windows (each with its tabs, or one blank tab). */
function openExtra(list: readonly SavedBrowserWindow[]): void {
  for (const s of list) {
    const made = createWindow({ bounds: s.bounds, maximized: s.maximized })
    if ('error' in made) return
    const opened = (s.urls.length ? s.urls : ['']).map((u, i) => openTab(u, i === s.active, made.id))
    if (opened.every((t) => !t)) dropWindow(made.id)
  }
}

/**
 * Brings back the extra windows remembered from the last run when the app starts, even if the Browser tab was not opened
 * yet (otherwise they would only appear once the user visited the Browser).
 */
export function wakeBrowser(): void {
  if (started || locked || hooks?.appLocked() || isGuestRole()) return
  void load().then((d) => {
    if (!started && d.windows.length && hooks?.rememberWindows() && !hooks.appLocked()) void start()
  })
}

function initialUrls(d: BrowserData): string[] {
  if (d.prefs.startup === 'blank') return ['']
  if (d.prefs.startup === 'restore' && d.session.length) return d.session
  return [d.prefs.homepage]
}

function openInitial(urls: string[], activeIndex = 0): void {
  const made = urls.map((u, i) => openTab(u, i === activeIndex))
  if (made.every((t) => !t) && tabs.size === 0) openTab('')
}

/** Locks only the Browser: pages are destroyed, addresses stay in memory (never shown) so unlocking can reopen them. */
export function lockBrowser(): boolean {
  if (!hooks?.lockConfigured()) return false
  if (locked) return true
  const h = captureHeld()
  void flushBrowser()
  // Every Browser window closes (their pages first); the main one shows the lock. Unlocking brings them back.
  closeBrowserViews()
  clearClipboard()
  held = h
  locked = true
  push()
  for (const fn of lockListeners) fn('locked')
  return true
}

/** The app itself locked: forget everything about the Browser (settings reload from disk after the next unlock). */
export function forgetBrowser(): void {
  for (const fn of lockListeners) fn('forgot')
  closeBrowserViews()
  clearClipboard()
  stopPolling()
  mediaWins.clear()
  held = null
  frozen = null
  wins = initialWindows()
  winCounter = 1
  data = null
  loading = null
  started = false
  locked = false
  dirty = false
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
}

let failures = 0
let blockedUntil = 0

/** Checks the PIN/password with a growing wait after repeated failures; null when it is right (or no lock exists). */
async function checkAuth(auth: unknown): Promise<string | null> {
  if (!hooks?.lockConfigured()) return null
  const now = Date.now()
  if (now < blockedUntil) return `Wait ${Math.ceil((blockedUntil - now) / 1000)} seconds before trying again.`
  if (typeof auth !== 'string' || !auth || !(await hooks.verify(auth))) {
    failures++
    if (failures >= 3) blockedUntil = now + Math.min(60_000, 2 ** (failures - 3) * 2000)
    return 'That PIN or password is not right.'
  }
  failures = 0
  return null
}

async function unlockBrowser(auth: unknown): Promise<{ ok: boolean; error?: string }> {
  if (!locked) return { ok: true }
  const err = await checkAuth(auth)
  if (err) return { ok: false, error: err }
  locked = false
  const h = held
  held = null
  if (h) {
    openInitial(h.urls, h.active)
    openExtra(h.extra)
  } else if (tabs.size === 0) openInitial(initialUrls(await load()))
  push()
  for (const fn of lockListeners) fn('unlocked')
  return { ok: true }
}

/** Saves the open addresses and closes every page (clean exit). A temporary session is wiped. */
export async function shutBrowser(): Promise<void> {
  await flushBrowser(started && !locked) // not forced when locked or never opened: there are no tabs to describe then
  closeBrowserViews()
  clearClipboard()
  stopPolling()
  if (data && !data.prefs.rememberSignIns) await electronSession.fromPartition('browser-temp').clearStorageData().catch(() => {})
}

// --- IPC -------------------------------------------------------------------------------------------------------------

const tabFor = (id: unknown): Tab | undefined => (typeof id === 'number' ? tabs.get(id) : undefined)

/**
 * Actions on saved Browser data only (Settings > Security > Browser): privacy and lock preferences, saved passwords,
 * signed-in sites, clearing. They need no page, so they do not start the Browser's tabs. Every one is still refused while the
 * Browser is locked (`act` checks `locked` first; only 'unlock' and 'lock' pass).
 */
const DATA_ACTIONS: ReadonlySet<string> = new Set([
  'prefsGet',
  'prefs',
  'sitePermissionClear',
  'safeBrowsingAck',
  'pwState',
  'pwReveal',
  'pwReset',
  'pwCopy',
  'pwDelete',
  'pwEdit',
  'pwNeverRemove',
  'pwDeleteAll',
  'signins',
  'signOutSite',
  'clearHistory',
  'clearSiteData'
])
const str = (v: unknown, max = 2048): string => String(v ?? '').slice(0, max)

/** `win` is the Browser window the request came from (the main one for the editor's "New Browser window" menu item). */
/** History list and open (per profile; private visits are never in it). Delete/clear stay in `act`, next to their private-window refusal. */
function actHistory(action: string, p: Record<string, unknown>, win: number, d: BrowserData): unknown {
  if (action === 'historyOpen') {
    // Opens an entry in the window that asked (a private window opens it privately; nothing is recorded there).
    const r = checkUrl(str(p['url']))
    if (!r.ok) return r
    const tab = openTab(r.url, true, win)
    return tab ? { ok: true } : { ok: false, error: tabRefusal(wins, win) ?? 'The tab could not be opened.' }
  }
  if (action === 'historyList') {
    // A private window shows no history at all (it keeps none, and does not open the normal profile's list).
    if (isPrivateWin(win)) return { ok: true, entries: [], keep: false, private: true }
    d.history = pruneHistory(d.history, d.prefs.historyDays, Date.now())
    return { ok: true, entries: searchHistory(d.history, str(p['query'], 200)).slice(0, MAX_HISTORY), keep: d.prefs.saveHistory }
  }
  return { ok: false, error: 'Unknown history action.' }
}

/** `to`: a window id, 'new' (with `x`/`y` where a dragged tab was let go), or 'here' (a tab dropped on this window's strip). */
function actMoveTab(p: Record<string, unknown>, win: number): unknown {
  const id = p['id']
  if (typeof id !== 'number') return { ok: false, error: 'That tab is not open.' }
  const to = p['to']
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)
  const x = num(p['x'])
  const y = num(p['y'])
  if (to === 'new') return moveTabTo(id, 'new', x !== null && y !== null ? { x, y } : null)
  const dest = to === 'here' ? win : typeof to === 'number' ? to : null
  if (dest === null || !wins.some((w) => w.id === dest)) return { ok: false, error: 'That Browser window is not open.' }
  return moveTabTo(id, dest)
}

// Still of the active tab for the DOM overlay path (menus/dialogs hide the WebContentsView).
async function captureActiveStill(win: number): Promise<unknown> {
  const id = activeOf(wins, win)
  const tab = id != null ? tabs.get(id) : undefined
  if (!tab || !tab.url || tab.error || tab.view.webContents.isDestroyed()) {
    return { ok: false, error: 'No live page to capture.' }
  }
  try {
    const img = await tab.view.webContents.capturePage()
    const png = img.toPNG()
    if (!png.length) return { ok: false, error: 'Empty page capture.' }
    return { ok: true, dataUrl: `data:image/png;base64,${png.toString('base64')}` }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Page capture failed.' }
  }
}

async function actTestMenu(p: Record<string, unknown>, win: number): Promise<unknown> {
  if (!testHooksOn(process.env, app.isPackaged)) return { ok: false, error: 'Not available.' }
  const tab = tabFor(p['tabId']) ?? tabs.get(activeOf(wins, win) ?? -1)
  if (!tab) return { ok: false, error: 'No tab.' }
  const click: MenuClick = {
    pageUrl: str(p['pageUrl'] ?? tab.view.webContents.getURL()),
    linkUrl: str(p['linkUrl']),
    linkText: str(p['linkText'], 200),
    srcUrl: str(p['srcUrl']),
    mediaType: str(p['mediaType'], 20)
  }
  await chooseMenu(tab, str(p['id'], 40) as MenuId, click)
  return { ok: true }
}

async function actWindows(action: string, p: Record<string, unknown>, win: number, d: BrowserData): Promise<unknown> {
  if (action === 'open') {
    const r = resolveTypedOpen(str(p['text']), d.prefs)
    if (!r.ok) return r
    const tab = openTab(r.url, true, win)
    return tab ? { ok: true } : { ok: false, error: tabRefusal(wins, win) ?? 'The tab could not be opened.' }
  }
  if (action === 'newWindow') {
    const r = resolveTypedOpen(str(p['text']), d.prefs)
    if (!r.ok) return r
    return newWindow(r.url)
  }
  if (action === 'newPrivateWindow') {
    const r = resolveTypedOpen(str(p['text']), d.prefs)
    if (!r.ok) return r
    return newWindow(r.url, { private: true })
  }
  if (action === 'togglePrivate') {
    if (!isPrivateWin(win)) return newWindow(d.prefs.homepage, { private: true })
    for (const t of tabsOf(win)) closeTab(t.id)
    const main = hostOf(MAIN_WINDOW)
    if (main && !main.isDestroyed() && testWindowMode(process.env, app.isPackaged) !== 'hidden') main.focus()
    return { ok: true }
  }
  return null
}

function actHistoryMutate(action: string, p: Record<string, unknown>, win: number, d: BrowserData): unknown {
  if (action === 'historyDelete') {
    if (isPrivateWin(win)) return { ok: false, error: 'Not available in a private window.' }
    d.history = removeHistoryEntry(d.history, str(p['url']), typeof p['at'] === 'number' ? p['at'] : -1)
    touch()
    push()
    return { ok: true }
  }
  if (action === 'historyClear') {
    if (isPrivateWin(win)) return { ok: false, error: 'Not available in a private window.' }
    if (!isHistoryClearRange(p['range'])) return { ok: false, error: 'Choose what to clear.' }
    d.history = clearHistoryRange(d.history, p['range'], Date.now())
    touch()
    push()
    return { ok: true }
  }
  return null
}

async function actTabNav(action: string, p: Record<string, unknown>, win: number, d: BrowserData): Promise<unknown> {
  if (action === 'moveTab') return actMoveTab(p, win)
  if (action === 'mergeAll') return mergeInto(win)
  if (action === 'activate') {
    if (tabFor(p['id'])) {
      wins = activateTab(wins, p['id'] as number)
      layout()
      push()
      if (mediaWins.has(winIdOf(p['id'] as number))) void scanMedia(tabs.get(p['id'] as number)!)
    }
    return { ok: true }
  }
  if (action === 'close') {
    closeTab(p['id'] as number)
    return { ok: true }
  }
  if (action === 'go') {
    const tab = tabFor(p['id'])
    if (!tab) return { ok: false, error: 'No such tab.' }
    const r = fromTyped(str(p['text']), d.prefs)
    if (!r.ok) {
      tab.error = r.error
      layout()
      push()
      return r
    }
    navigate(tab, r.url)
    layout()
    push()
    return { ok: true }
  }
  if (action === 'home') {
    const tab = tabFor(p['id'])
    if (tab) {
      if (d.prefs.homepage) navigate(tab, d.prefs.homepage)
      else if (!tab.view.webContents.isDestroyed()) {
        tab.url = ''
        tab.title = ''
        tab.error = null
        tab.view.webContents.loadURL('about:blank').catch(() => {})
      }
      layout()
      push()
    }
    return { ok: true }
  }
  if (isNavChromeAction(action)) {
    const tab = tabFor(p['id'])
    if (!tab || tab.view.webContents.isDestroyed()) return { ok: false }
    const wc = tab.view.webContents
    if (action === 'back' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack()
    else if (action === 'forward' && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward()
    else if (action === 'reload') {
      if (!tab.url) return { ok: true }
      tab.error = null
      wc.reload()
      layout()
    } else if (action === 'stop') wc.stop()
    return { ok: true }
  }
  if (action === 'external') {
    const tab = tabFor(p['id'])
    const r = tab ? checkUrl(tab.url) : { ok: false as const, error: '' }
    if (r.ok) await shell.openExternal(r.url)
    return { ok: r.ok }
  }
  if (action === 'popup') {
    const tab = tabFor(p['id'])
    const b = tab?.blocked.find((x) => x.id === p['popupId'])
    if (!tab || !b) return { ok: false }
    const mode = p['mode']
    tab.blocked = tab.blocked.filter((x) => x.id !== b.id)
    if (mode === 'always' && b.site) {
      d.prefs.allowedSites = setSiteAllowed(d.prefs.allowedSites, b.site, true)
      touch()
    }
    if (mode === 'once' || mode === 'always') openTab(b.url, true, winIdOf(tab.id))
    push()
    return { ok: true }
  }
  return null
}

async function actPrefsActions(action: string, p: Record<string, unknown>, d: BrowserData): Promise<unknown> {
  if (action === 'prefsGet') {
    return {
      ok: true,
      prefs: d.prefs,
      historyCount: d.history.length,
      canProtect: !!hooks?.lockConfigured(),
      sitePermissions: d.prefs.sitePermissions ?? {}
    }
  }
  if (action === 'sitePermissionClear') {
    const origin = String(p['origin'] ?? '')
    const permission = typeof p['permission'] === 'string' ? p['permission'] : undefined
    if (!origin) return { ok: false, error: 'Missing site.' }
    d.prefs.sitePermissions = clearSitePermission(d.prefs.sitePermissions ?? {}, origin, permission)
    touch()
    push()
    return { ok: true, sitePermissions: d.prefs.sitePermissions }
  }
  if (action === 'safeBrowsingAck') {
    d.prefs.safeBrowsingNotice = true
    touch()
    return { ok: true }
  }
  if (action === 'prefs') {
    const before = d.prefs
    const patch = (p['prefs'] ?? {}) as Record<string, unknown>
    const applied = applyPrefsPatch(before, patch, !!hooks?.lockConfigured())
    if (!applied.ok) return applied
    const next = applied.prefs
    // Preserve permission map unless the patch explicitly replaces it.
    if (!('sitePermissions' in patch)) next.sitePermissions = before.sitePermissions ?? {}
    if (!('safeBrowsingNotice' in patch)) next.safeBrowsingNotice = before.safeBrowsingNotice
    d.prefs = next
    d.history = pruneHistory(d.history, next.historyDays, Date.now())
    if (before.rememberSignIns !== next.rememberSignIns && started) {
      const h = captureHeld()
      closeBrowserViews()
      if (before.rememberSignIns === false) await electronSession.fromPartition('browser-temp').clearStorageData().catch(() => {})
      if (next.saveHistory === false) d.history = []
      openInitial(h.urls.length ? h.urls : [''], h.active)
      openExtra(h.extra)
    } else if (before.rememberSignIns === false && next.rememberSignIns) await electronSession.fromPartition('browser-temp').clearStorageData().catch(() => {})
    if (!next.saveHistory) d.history = []
    touch()
    push()
    return { ok: true }
  }
  if (action === 'useCurrent') {
    const tab = tabFor(p['id'])
    if (tab && checkUrl(tab.url).ok) {
      d.prefs.homepage = tab.url
      touch()
      push()
    }
    return { ok: true }
  }
  return null
}

async function actBookmarkActions(action: string, p: Record<string, unknown>, d: BrowserData): Promise<unknown> {
  if (action === 'bookmark') {
    const tab = tabFor(p['id'])
    if (!tab || !checkUrl(tab.url).ok) return { ok: false }
    const existing = findBookmark(d.bookmarks, tab.url)
    d.bookmarks = existing ? removeBookmark(d.bookmarks, existing.id) : addBookmark(d.bookmarks, { id: randomUUID(), title: tab.title, url: tab.url, showOnBar: true }, d.folders)
    touch()
    push()
    return { ok: true }
  }
  if (action === 'bookmarkAdd') {
    d.bookmarks = addBookmark(d.bookmarks, { id: randomUUID(), title: str(p['title'], 200), url: str(p['url']), folder: p['folder'] == null ? null : str(p['folder'], 64), ...(typeof p['showOnBar'] === 'boolean' ? { showOnBar: p['showOnBar'] } : {}) }, d.folders)
    touch()
    push()
    return { ok: true }
  }
  if (action === 'bookmarkEdit') {
    const patch = (p['patch'] ?? {}) as Record<string, unknown>
    d.bookmarks = updateBookmark(d.bookmarks, str(p['id'], 64), bookmarkEditFields(patch), d.folders)
    touch()
    push()
    return { ok: true }
  }
  if (action === 'bookmarkImagePick') {
    const id = str(p['id'], 64)
    const bm = d.bookmarks.find((b) => b.id === id)
    if (!bm) return { ok: false, error: 'That bookmark was not found.' }
    const fromLibrary = p['source'] === 'library'
    const host = hooks?.editor() ?? null
    if (!host) return { ok: false, error: 'No window to choose a picture.' }
    const res = await dialog.showOpenDialog(host, {
      title: fromLibrary ? 'Choose a bookmark image from the library folder' : 'Choose a bookmark image',
      defaultPath: fromLibrary ? libraryDir() : undefined,
      properties: ['openFile'],
      filters: [{ name: 'Pictures', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    })
    if (res.canceled || !res.filePaths[0]) return { ok: false }
    const stored = await storeHomeBookmarkImageFromFile(res.filePaths[0])
    if ('error' in stored) return { ok: false, error: stored.error }
    d.bookmarks = updateBookmark(d.bookmarks, id, { customImageKey: stored.cacheKey }, d.folders)
    touch()
    push()
    return { ok: true, customImageKey: stored.cacheKey }
  }
  if (action === 'bookmarkImageReset') {
    const id = str(p['id'], 64)
    if (!d.bookmarks.some((b) => b.id === id)) return { ok: false, error: 'That bookmark was not found.' }
    d.bookmarks = updateBookmark(d.bookmarks, id, { customImageKey: null }, d.folders)
    touch()
    push()
    return { ok: true }
  }
  if (action === 'bookmarkMove') {
    d.bookmarks = moveOnBar(d.bookmarks, str(p['id'], 64), p['before'] == null ? null : str(p['before'], 64))
    touch()
    push()
    return { ok: true }
  }
  if (action === 'bookmarkRemove') {
    d.bookmarks = removeBookmark(d.bookmarks, str(p['id'], 64))
    touch()
    push()
    return { ok: true }
  }
  if (action === 'folderAdd') {
    d.folders = addFolder(d.folders, randomUUID(), str(p['name'], 200))
    touch()
    push()
    return { ok: true }
  }
  if (action === 'folderRename') {
    d.folders = renameFolder(d.folders, str(p['id'], 64), str(p['name'], 200))
    touch()
    push()
    return { ok: true }
  }
  if (action === 'folderRemove') {
    const r = removeFolder(d.folders, d.bookmarks, str(p['id'], 64))
    d.folders = r.folders
    d.bookmarks = r.bookmarks
    touch()
    push()
    return { ok: true }
  }
  if (action === 'clearBookmarks') {
    d.bookmarks = []
    d.folders = []
    touch()
    push()
    return { ok: true }
  }
  if (action === 'bookmarkList') return { ok: true, bookmarks: d.bookmarks, folders: d.folders }
  if (action === 'addToHome') {
    const id = str(p['id'], 64)
    const bm = d.bookmarks.find((b) => b.id === id)
    if (!bm) return { ok: false, error: 'That bookmark was not found.' }
    const tab = [...tabs.values()].find((t) => t.url === bm.url)
    const faviconKey =
      (await fetchAndSealHomeFavicon(browserSession(tab?.private ?? false), bm.url, tab?.faviconUrls ?? [])) ?? undefined
    return {
      ok: true,
      tile: {
        id: bm.id,
        url: bm.url,
        title: bm.title || bm.url,
        faviconKey,
        ...(bm.customImageKey ? { customImageKey: bm.customImageKey } : {})
      }
    }
  }
  if (action === 'homeFaviconRead') {
    const key = str(p['key'], 64)
    if (!key) return { ok: false, dataUrl: null }
    const dataUrl = await readHomeFaviconDataUrl(key)
    return { ok: !!dataUrl, dataUrl }
  }
  return null
}

async function actPasswordActions(action: string, p: Record<string, unknown>): Promise<unknown> {
  if (action === 'pwSave' || action === 'pwNever' || action === 'pwDismiss') {
    const tab = tabFor(p['id'])
    const pend = tab?.pending
    if (!tab || !pend) return { ok: false }
    tab.pending = null
    try {
      if (action === 'pwSave') await updateStore((st) => saveLogin(st, { id: randomUUID(), origin: pend.origin, username: pend.username, password: pend.password, now: Date.now() }))
      else if (action === 'pwNever') await updateStore((st) => neverFor(st, pend.origin))
      else tab.dismissed = pwDismissKey(pend.origin, pend.username, pend.password)
    } catch (e) {
      push()
      return { ok: false, error: e instanceof Error ? e.message : 'Could not save.' }
    }
    storeRev++
    tab.loginKey = ''
    push()
    return { ok: true }
  }
  if (action === 'pwFill') {
    const tab = tabFor(p['id'])
    if (!tab) return { ok: false }
    const wc = tab.view.webContents
    const origin = wc.isDestroyed() || wc.isLoading() ? null : savableOrigin(wc.getURL())
    const cur = await readStore()
    const login = origin && cur.state === 'ok' ? cur.store.logins.find((l) => l.id === str(p['loginId'], 64) && l.origin === origin) : undefined
    if (!login) return { ok: false, error: 'That saved password is for a different website.' }
    const r: unknown = await (wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: fillScript(login.origin, login.username, login.password) }]) as Promise<unknown>).catch(() => 'error')
    return r === 'ok' ? { ok: true } : { ok: false, error: 'No sign-in form was found to fill on this page.' }
  }
  if (action === 'pwState') {
    const avail = storeAvailability()
    const cur = await readStore()
    return {
      ok: true,
      available: avail.ok,
      reason: avail.ok ? '' : avail.reason,
      unreadable: cur.state === 'unreadable',
      needsAuth: !!hooks?.lockConfigured(),
      logins: cur.state === 'ok' ? cur.store.logins.map(infoOf) : [],
      never: cur.state === 'ok' ? cur.store.never : []
    }
  }
  if (action === 'pwReveal' || action === 'pwCopy') {
    const err = await checkAuth(p['auth'])
    if (!err) logSecurityEvent('reveal', undefined, action === 'pwCopy' ? 'copy' : 'reveal')
    if (err) return { ok: false, error: err }
    const cur = await readStore()
    const login = cur.state === 'ok' ? cur.store.logins.find((l) => l.id === str(p['loginId'], 64)) : undefined
    if (!login) return { ok: false, error: 'That saved password was not found.' }
    if (action === 'pwCopy') {
      copySecret(login.password)
      return { ok: true }
    }
    return { ok: true, password: login.password }
  }
  if (action === 'pwEdit' || action === 'pwDelete' || action === 'pwNeverRemove') {
    try {
      const id = str(p['loginId'], 64)
      await updateStore((st) =>
        action === 'pwDelete'
          ? deleteLogin(st, id)
          : action === 'pwNeverRemove'
            ? { ...st, never: st.never.filter((o) => o !== str(p['origin'])) }
            : editLogin(st, id, { ...(typeof p['username'] === 'string' ? { username: p['username'] } : {}), ...(typeof p['password'] === 'string' ? { password: p['password'] } : {}) }, Date.now())
      )
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'Could not change that.' }
    }
    storeRev++
    push()
    return { ok: true }
  }
  if (action === 'pwDeleteAll' || action === 'pwReset') {
    await removeStore()
    storeRev++
    for (const t of tabs.values()) {
      t.logins = []
      t.pending = null
      t.loginKey = ''
    }
    push()
    return { ok: true }
  }
  return null
}

async function actSessionMedia(action: string, p: Record<string, unknown>, win: number, d: BrowserData): Promise<unknown> {
  if (action === 'clearHistory') {
    d.history = []
    touch()
    push()
    return { ok: true }
  }
  if (action === 'clearSiteData') {
    const ses = browserSession()
    await ses.clearStorageData()
    await ses.clearCache()
    await ses.clearAuthCache()
    return { ok: true }
  }
  if (action === 'resetSites') {
    d.prefs.allowedSites = []
    touch()
    push()
    return { ok: true }
  }
  if (action === 'signins') {
    const counts = new Map()
    for (const c of await browserSession().cookies.get({})) {
      const host = (c.domain ?? '').replace(/^\./, '').toLowerCase()
      if (host) counts.set(host, (counts.get(host) ?? 0) + 1)
    }
    return { ok: true, sites: [...counts].map(([site, count]) => ({ site, count })).sort((a, b) => a.site.localeCompare(b.site)).slice(0, 500) }
  }
  if (action === 'signOutSite') {
    const site = str(p['site'], 253).toLowerCase()
    if (!isSignOutSiteHost(site)) return { ok: false }
    const ses = browserSession()
    for (const c of await ses.cookies.get({})) {
      const host = (c.domain ?? '').replace(/^\./, '').toLowerCase()
      if (host === site) await ses.cookies.remove(`${c.secure ? 'https' : 'http'}://${host}${c.path ?? '/'}`, c.name).catch(() => {})
    }
    for (const scheme of ['https', 'http']) await ses.clearStorageData({ origin: `${scheme}://${site}` }).catch(() => {})
    return { ok: true }
  }
  if (action === 'mediaOpen') {
    if (p['open'] === true) mediaWins.add(win)
    else mediaWins.delete(win)
    const tab = tabs.get(activeOf(wins, win) ?? -1)
    if (mediaWins.has(win) && tab && !tab.loading) void scanMedia(tab)
    return { ok: true }
  }
  if (action === 'mediaScan') {
    const tab = tabFor(p['id'])
    if (!tab) return { ok: false, error: 'No such tab.' }
    await scanMedia(tab)
    return { ok: true }
  }
  if (action === 'mediaList') {
    const tab = tabFor(p['id'])
    return { ok: true, items: tab ? mediaList(tab) : [], rev: tab?.media.rev ?? 0 }
  }
  if (action === 'mediaPick') {
    const mode = mediaPickMode(p['mode'])
    const sel = pickedMedia(typeof p['id'] === 'number' ? p['id'] : -1, p['ids'], mode, p['options'])
    if (!sel) return { ok: false, error: 'Pick at least one item that can be fetched by address.' }
    if (!d.prefs.extractNotice) return { ok: false, notice: true, error: EXTRACT_NOTICE }
    if (!mediaHandler) return { ok: false, error: 'Extraction is not available.' }
    return mediaHandler(sel)
  }
  return null
}

async function act(action: string, p: Record<string, unknown>, win: number): Promise<unknown> {
  if (action === 'unlock') return unlockBrowser(p['auth'])
  if (action === 'lock') return lockBrowser()
  if (locked) return { ok: false, error: 'The Browser is locked.' }
  const d = await load()
  if (action === 'captureStill') return captureActiveStill(win)
  if (action === 'testMenu') return actTestMenu(p, win)
  if (action === 'historyList' || action === 'historyOpen') return actHistory(action, p, win, d)
  const hist = actHistoryMutate(action, p, win, d)
  if (hist !== null) return hist
  const windows = await actWindows(action, p, win, d)
  if (windows !== null) return windows
  const nav = await actTabNav(action, p, win, d)
  if (nav !== null) return nav
  const prefs = await actPrefsActions(action, p, d)
  if (prefs !== null) return prefs
  const bookmarks = await actBookmarkActions(action, p, d)
  if (bookmarks !== null) return bookmarks
  const passwords = await actPasswordActions(action, p)
  if (passwords !== null) return passwords
  const session = await actSessionMedia(action, p, win, d)
  if (session !== null) return session
  return { ok: false, error: 'Unknown Browser action.' }
}


export function initBrowser(h: BrowserHooks): void {
  hooks = h
  // Only a window that hosts the Browser (the editor or its pop-out for the main one, or one of the extra Browser windows) may
  // drive it, and each acts on its own tabs. The one thing the editor may do while the Browser is popped out is open a new
  // Browser window from its File menu.
  const resolve = (e: { sender: { id: number } }, action?: string): number => {
    if (h.appLocked()) throw new Error('Montage Maker is locked.')
    const w = windowOfSender(e.sender.id)
    if (w !== null) return w
    // The editor's Settings > Security > Browser works on saved data even while the Browser is popped out.
    if ((action === 'newWindow' || (action !== undefined && DATA_ACTIONS.has(action))) && registry.roleOf(e.sender.id) === 'editor') return MAIN_WINDOW
    throw new Error('This window does not host the Browser.')
  }
  // Editor-only: the registry's view and monitor windows can't invoke these (windows.ts), web pages can't invoke anything.
  guardedHandle('browser:get', async (e) => {
    const w = resolve(e)
    await start()
    if (reopen && !locked && held && w === MAIN_WINDOW) {
      reopen = false
      const h2 = held
      held = null
      openInitial(h2.urls, h2.active)
    }
    return snapshot(w)
  })
  guardedHandle('browser:do', async (e, action: unknown, payload: unknown) => {
    const name = str(action, 40)
    const w = resolve(e, name)
    if (DATA_ACTIONS.has(name) && !started) {
      // Settings > Security > Browser reads and changes saved Browser data without opening any page. A protected Browser
      // still starts first (locked, nothing loads), so nothing is readable or changeable before it is unlocked.
      const d = await load()
      if (d.prefs.protect && hooks?.lockConfigured()) await start()
    } else await start()
    return act(name, (payload ?? {}) as Record<string, unknown>, w)
  })
  // Where the page goes, and whether it is on screen (hidden while app menus/dialogs park a still via captureStill).
  guardedHandle('browser:bounds', (e, r: unknown, visible: unknown) => {
    const w = resolve(e)
    const o = (r ?? {}) as Record<string, unknown>
    const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(20000, v)) : 0)
    geometry.set(w, { rect: { x: n(o['x']), y: n(o['y']), width: n(o['width']), height: n(o['height']) }, shown: visible === true })
    layout()
  })
  // Chrome overlays for in-page context menus + tooltip bubbles; app chrome menus use DOM + park instead.
  guardedHandle('browser:overlay', async (e, payload: unknown) => {
    const w = resolve(e)
    const host = hostOf(w)
    if (!host || host.isDestroyed()) return { ok: false, error: 'The Browser window is not available.' }
    const req = parseOverlayRequest(payload)
    if (!req) return { ok: false, error: 'Invalid Browser overlay request.' }
    return runBrowserChromeOverlay(host, req)
  })
}

function parseOverlayMenuItems(raw: unknown, depth = 0): OverlayMenuItem[] | null {
  if (!Array.isArray(raw) || depth > 4) return null
  const out: OverlayMenuItem[] = []
  for (const row of raw.slice(0, 80)) {
    if (!row || typeof row !== 'object') return null
    const o = row as Record<string, unknown>
    const id = typeof o['id'] === 'string' ? o['id'].slice(0, 80) : ''
    if (!id) return null
    if (o['separator'] === true) {
      out.push({ id, label: '', separator: true })
      continue
    }
    const label = typeof o['label'] === 'string' ? o['label'].slice(0, 200) : ''
    if (!label) return null
    const nested = o['items'] !== undefined ? parseOverlayMenuItems(o['items'], depth + 1) : undefined
    if (o['items'] !== undefined && !nested) return null
    out.push({
      id,
      label,
      enabled: o['enabled'] !== false,
      ...(typeof o['shortcut'] === 'string' ? { shortcut: o['shortcut'].slice(0, 40) } : {}),
      ...(typeof o['checked'] === 'boolean' ? { checked: o['checked'] } : {}),
      ...(o['radio'] === true ? { radio: true } : {}),
      ...(nested ? { items: nested } : {})
    })
  }
  return out
}

function parseOverlayRequest(raw: unknown): OverlayRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const action = o['action']
  if (action === 'hide') return { action: 'hide' }
  const kind = o['kind']
  if (typeof kind !== 'string' || !(BROWSER_OVERLAY_KINDS as readonly string[]).includes(kind)) return null
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-10000, Math.min(40000, v)) : null)
  if (action === 'menu' && (kind === 'context-menu' || kind === 'bookmarks-panel')) {
    const x = num(o['x'])
    const y = num(o['y'])
    const items = parseOverlayMenuItems(o['items'])
    if (x === null || y === null || !items) return null
    return { action: 'menu', kind, x, y, items }
  }
  if (action === 'bubble' && (kind === 'tooltip' || kind === 'hover-card')) {
    const x = num(o['x'])
    const y = num(o['y'])
    const text = typeof o['text'] === 'string' ? o['text'].slice(0, 4000) : ''
    if (x === null || y === null || !text) return null
    const width = num(o['width']) ?? undefined
    const height = num(o['height']) ?? undefined
    return {
      action: 'bubble',
      kind,
      x,
      y,
      text,
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
      ...(o['html'] === true ? { html: true } : {})
    }
  }
  if (action === 'confirm' && kind === 'confirm-dialog') {
    const title = typeof o['title'] === 'string' ? o['title'].slice(0, 200) : ''
    const body = typeof o['body'] === 'string' ? o['body'].slice(0, 2000) : ''
    if (!title || !body) return null
    return {
      action: 'confirm',
      kind,
      title,
      body,
      ...(typeof o['confirmLabel'] === 'string' ? { confirmLabel: o['confirmLabel'].slice(0, 80) } : {}),
      ...(typeof o['cancelLabel'] === 'string' ? { cancelLabel: o['cancelLabel'].slice(0, 80) } : {})
    }
  }
  return null
}
