/**
 * The isolated Browser (D4; design `docs/spec/2026-11-02-d4-browser-design.md`). Each tab is a `WebContentsView`
 * attached to the editor window, in its own session partition, with no preload, sandboxed, with node off and every
 * permission refused. Web pages therefore can never reach `handle()`, the app's preload API, `media://` or any file.
 * The renderer draws the toolbar and sends the rectangle the page should fill; this file owns tabs, navigation
 * checks, popup decisions, bookmarks/preferences storage and the Browser lock. The rules are in `shared/browser.ts`.
 */
import { app, session as electronSession, shell, WebContentsView, type BrowserWindow, type Session } from 'electron'
import { randomUUID } from 'node:crypto'
import {
  addBlocked,
  addBookmark,
  addFolder,
  addHistory,
  checkHomepage,
  checkUrl,
  decidePopup,
  defaultPrefs,
  emptyData,
  findBookmark,
  fromTyped,
  LOCKED_STATE,
  MAX_TABS,
  mayNavigate,
  normalizeData,
  normalizePrefs,
  removeBookmark,
  removeFolder,
  renameFolder,
  setSiteAllowed,
  siteOf,
  updateBookmark,
  type BlockedPopup,
  type BrowserData,
  type BrowserPrefs,
  type BrowserSnapshot,
  type BrowserState,
  type TabView
} from '../shared/browser'
import { guardedHandle, sendTo } from './ipcGuard'
import { readAppJson, writeAppJson } from './storage'

export interface BrowserHooks {
  /** The window that shows the Browser: its pop-out when detached, else the editor. */
  editor: () => BrowserWindow | null
  /** The app is locked (nothing here may run or be read). */
  appLocked: () => boolean
  /** A PIN/password lock exists, so a Browser lock has something to ask for. */
  lockConfigured: () => boolean
  /** Checks the current PIN/password (or master); never changes anything. */
  verify: (auth: string) => boolean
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
}

let hooks: BrowserHooks | null = null
let data: BrowserData | null = null
let loading: Promise<BrowserData> | null = null
let locked = false
let started = false
let nextId = 1
const tabs = new Map<number, Tab>()
let active: number | null = null
/** Addresses kept (in memory only) while the Browser lock is on, so unlocking can reopen them. */
let held: { urls: string[]; active: number } | null = null
let rect = { x: 0, y: 0, width: 0, height: 0 }
let shown = false
let dirty = false
let saveTimer: NodeJS.Timeout | null = null
const hardened = new WeakSet<Session>()

const GESTURE_QUIET = Number.POSITIVE_INFINITY
const WEB_SCHEMES = new Set(['http:', 'https:', 'ws:', 'wss:', 'data:', 'blob:'])

// --- Storage ---------------------------------------------------------------------------------------------------------

async function load(): Promise<BrowserData> {
  loading ??= readAppJson<unknown>('browser')
    .then((raw) => (data = normalizeData(raw)))
    .catch(() => (data = emptyData()))
  return loading
}

function touch(): void {
  dirty = true
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => void flushBrowser(), 500)
}

/** Writes pending changes now (also called just before the app locks, while the key is still held). */
export function flushBrowser(): Promise<void> {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  if (!dirty || !data) return Promise.resolve()
  dirty = false
  const snapshot = { ...data, session: openUrls() }
  return writeAppJson('browser', snapshot).catch(() => {
    dirty = true
  })
}

const openUrls = (): string[] => [...tabs.values()].map((t) => t.url).filter((u) => !!u && mayNavigate(u))

// --- Sessions --------------------------------------------------------------------------------------------------------

/** The session tabs use: a persistent partition inside the data folder, or a temporary one that lives in memory. */
function browserSession(): Session {
  const prefs = data?.prefs ?? defaultPrefs()
  const ses = electronSession.fromPartition(prefs.rememberSignIns ? 'persist:browser' : 'browser-temp')
  if (!hardened.has(ses)) {
    hardened.add(ses)
    // Every permission request is refused and listed on the tab so the user knows why a feature did nothing.
    ses.setPermissionRequestHandler((wc, permission, cb) => {
      const tab = tabOf(wc.id)
      if (tab && !tab.denied.includes(permission)) {
        tab.denied = [...tab.denied, permission].slice(-8)
        push()
      }
      cb(false)
    })
    ses.setPermissionCheckHandler(() => false)
    ses.setDevicePermissionHandler(() => false)
    ses.setDisplayMediaRequestHandler((_req, cb) => cb({}))
    // Downloads are the extraction stage's job (D7); until then a page cannot write a file to disk.
    ses.on('will-download', (e) => e.preventDefault())
    // Nothing but web schemes leaves this session: no file:, media: or other app/OS scheme, in any frame or sub-request.
    ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, cb) => {
      let ok = false
      try {
        ok = WEB_SCHEMES.has(new URL(details.url).protocol)
      } catch {
        ok = false
      }
      cb({ cancel: !ok })
    })
    // Look like a normal browser: no "Electron" or app token (some sites refuse to sign in to an embedded app).
    ses.setUserAgent(ses.getUserAgent().replace(/\sElectron\/\S+/, '').replace(new RegExp(`\\s${app.getName().replace(/[^\w.-]/g, '')}\\/\\S+`, 'i'), ''))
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
    denied: t.denied
  }
}

function snapshot(): BrowserSnapshot {
  const can = !!hooks?.lockConfigured()
  if (locked || !data) return { state: LOCKED_STATE(can), data: null }
  const { session: _s, history, ...rest } = data
  return { state: { locked: false, canProtect: can, tabs: [...tabs.values()].map(viewOf), active }, data: { ...rest, historyCount: history.length } }
}

function push(): void {
  if (hooks?.appLocked()) return
  const snap = snapshot()
  // A locked Browser reveals nothing, not even that tabs exist.
  const host = hooks?.editor()
  if (host && !host.isDestroyed()) sendTo(host.webContents.id, 'browser:state', snap)
}

/** Places the active page over the area the renderer reported; every other tab and a locked Browser are hidden. */
function layout(): void {
  const win = hooks?.editor()
  const zoom = win && !win.isDestroyed() ? win.webContents.getZoomFactor() : 1
  for (const t of tabs.values()) {
    const live = shown && !locked && t.id === active && !!t.url && t.error === null
    if (live) t.view.setBounds({ x: Math.round(rect.x * zoom), y: Math.round(rect.y * zoom), width: Math.max(0, Math.round(rect.width * zoom)), height: Math.max(0, Math.round(rect.height * zoom)) })
    t.view.setVisible(live)
  }
}

function openTab(url: string, activate = true): Tab | null {
  const win = hooks?.editor()
  if (!win || win.isDestroyed() || locked || tabs.size >= MAX_TABS) return null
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
      session: browserSession()
    }
  })
  const tab: Tab = { id: nextId++, view, url: '', title: '', loading: false, error: null, blocked: [], denied: [], lastGesture: -GESTURE_QUIET, nextBlocked: 1 }
  tabs.set(tab.id, tab)
  win.contentView.addChildView(view)
  view.setVisible(false)
  wire(tab)
  if (activate) active = tab.id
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
  wc.on('did-start-loading', () => {
    tab.loading = true
    tab.error = null
    push()
  })
  wc.on('did-stop-loading', () => {
    tab.loading = false
    sync()
  })
  wc.on('did-navigate', () => {
    sync()
    layout()
    if (data?.prefs.saveHistory && tab.url) {
      data.history = addHistory(data.history, { url: tab.url, title: tab.title, at: Date.now() })
      touch()
    }
  })
  wc.on('did-navigate-in-page', sync)
  wc.on('page-title-updated', (_e, title) => {
    tab.title = title.slice(0, 200)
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
  // What counts as the user asking for a window: a mouse button or key pressed in this page just now.
  wc.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' || input.type === 'mouseDown') tab.lastGesture = Date.now()
  })
  wc.on('input-event' as never, ((_e: unknown, ev: { type?: string }) => {
    if (ev?.type === 'mouseDown' || ev?.type === 'mouseUp' || ev?.type === 'rawKeyDown') tab.lastGesture = Date.now()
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
    if (decision === 'open') openTab(d.url)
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
  tabs.delete(id)
  const win = hooks?.editor()
  try {
    if (win && !win.isDestroyed()) win.contentView.removeChildView(tab.view)
  } catch {
    // already detached
  }
  if (!tab.view.webContents.isDestroyed()) tab.view.webContents.close({ waitForBeforeUnload: false })
  if (active === id) active = [...tabs.keys()].pop() ?? null
  layout()
  touch()
  push()
}

/**
 * The Browser moved between the editor and its pop-out window (or back): pages are closed and reopened in the new host
 * by reloading their addresses (a page cannot move between windows).
 */
export function rehostBrowser(): void {
  if (locked || !started) return
  const urls = [...tabs.values()].map((t) => t.url)
  const idx = Math.max(0, [...tabs.keys()].indexOf(active ?? -1))
  closeBrowserViews()
  held = { urls, active: idx }
  reopen = true
}
let reopen = false

/** Destroys every page now (lock, shutdown): nothing keeps playing, loading or holding page memory. */
export function closeBrowserViews(): void {
  for (const id of [...tabs.keys()]) closeTab(id)
  active = null
}

// --- Start, lock, unlock ---------------------------------------------------------------------------------------------

async function start(): Promise<void> {
  const d = await load()
  if (started) return
  started = true
  if (d.prefs.protect && hooks?.lockConfigured()) {
    locked = true
    held = { urls: initialUrls(d), active: 0 }
    return
  }
  openInitial(initialUrls(d))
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
  const urls = [...tabs.values()].map((t) => t.url)
  const idx = Math.max(0, [...tabs.keys()].indexOf(active ?? -1))
  void flushBrowser()
  closeBrowserViews()
  held = { urls, active: idx }
  locked = true
  push()
  return true
}

/** The app itself locked: forget everything about the Browser (settings reload from disk after the next unlock). */
export function forgetBrowser(): void {
  closeBrowserViews()
  held = null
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

async function unlockBrowser(auth: unknown): Promise<{ ok: boolean; error?: string }> {
  if (!locked) return { ok: true }
  const now = Date.now()
  if (now < blockedUntil) return { ok: false, error: `Wait ${Math.ceil((blockedUntil - now) / 1000)} seconds before trying again.` }
  if (typeof auth !== 'string' || !hooks?.verify(auth)) {
    failures++
    if (failures >= 3) blockedUntil = now + Math.min(60_000, 2 ** (failures - 3) * 2000)
    return { ok: false, error: 'That PIN or password is not right.' }
  }
  failures = 0
  locked = false
  const h = held
  held = null
  if (h) openInitial(h.urls, h.active)
  else if (tabs.size === 0) openInitial(initialUrls(await load()))
  push()
  return { ok: true }
}

/** Saves the open addresses and closes every page (clean exit). A temporary session is wiped. */
export async function shutBrowser(): Promise<void> {
  await flushBrowser()
  closeBrowserViews()
  if (data && !data.prefs.rememberSignIns) await electronSession.fromPartition('browser-temp').clearStorageData().catch(() => {})
}

// --- IPC -------------------------------------------------------------------------------------------------------------

const tabFor = (id: unknown): Tab | undefined => (typeof id === 'number' ? tabs.get(id) : undefined)
const str = (v: unknown, max = 2048): string => String(v ?? '').slice(0, max)

async function act(action: string, p: Record<string, unknown>): Promise<unknown> {
  if (action === 'unlock') return unlockBrowser(p['auth'])
  if (action === 'lock') return lockBrowser()
  if (locked) return { ok: false, error: 'The Browser is locked.' }
  const d = await load()
  switch (action) {
    case 'open': {
      const typed = str(p['text'])
      const r = typed ? fromTyped(typed) : { ok: true as const, url: '' }
      if (!r.ok) return r
      const tab = openTab(r.url)
      return tab ? { ok: true } : { ok: false, error: `Up to ${MAX_TABS} tabs can be open.` }
    }
    case 'activate':
      if (tabFor(p['id'])) {
        active = p['id'] as number
        layout()
        push()
      }
      return { ok: true }
    case 'close':
      closeTab(p['id'] as number)
      return { ok: true }
    case 'go': {
      const tab = tabFor(p['id'])
      if (!tab) return { ok: false, error: 'No such tab.' }
      const r = fromTyped(str(p['text']))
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
    case 'home': {
      const tab = tabFor(p['id'])
      if (tab) {
        navigate(tab, d.prefs.homepage)
        layout()
        push()
      }
      return { ok: true }
    }
    case 'back':
    case 'forward':
    case 'reload':
    case 'stop': {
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
    case 'external': {
      const tab = tabFor(p['id'])
      const r = tab ? checkUrl(tab.url) : { ok: false as const, error: '' }
      if (r.ok) await shell.openExternal(r.url)
      return { ok: r.ok }
    }
    case 'popup': {
      const tab = tabFor(p['id'])
      const b = tab?.blocked.find((x) => x.id === p['popupId'])
      if (!tab || !b) return { ok: false }
      const mode = p['mode']
      tab.blocked = tab.blocked.filter((x) => x.id !== b.id)
      if (mode === 'always' && b.site) {
        d.prefs.allowedSites = setSiteAllowed(d.prefs.allowedSites, b.site, true)
        touch()
      }
      if (mode === 'once' || mode === 'always') openTab(b.url)
      push()
      return { ok: true }
    }
    case 'prefs': {
      const before = d.prefs
      const patch = (p['prefs'] ?? {}) as Record<string, unknown>
      const next = normalizePrefs({ ...before, ...patch })
      if ('homepage' in patch) {
        const h = checkHomepage(str(patch['homepage']))
        if (!h.ok) return h
        next.homepage = h.url
      }
      if (next.protect && !hooks?.lockConfigured()) return { ok: false, error: 'Turn on a PIN or password lock in Security first; the Browser lock uses it.' }
      d.prefs = next
      // Another sign-in session: open pages move to it by reloading (a temporary session is wiped when it is left).
      if (before.rememberSignIns !== next.rememberSignIns) {
        const urls = [...tabs.values()].map((t) => t.url)
        closeBrowserViews()
        if (before.rememberSignIns === false) await electronSession.fromPartition('browser-temp').clearStorageData().catch(() => {})
        if (next.saveHistory === false) d.history = []
        openInitial(urls.length ? urls : [''])
      }
      if (!next.saveHistory) d.history = []
      touch()
      push()
      return { ok: true }
    }
    case 'useCurrent': {
      const tab = tabFor(p['id'])
      if (tab && checkUrl(tab.url).ok) {
        d.prefs.homepage = tab.url
        touch()
        push()
      }
      return { ok: true }
    }
    case 'bookmark': {
      const tab = tabFor(p['id'])
      if (!tab || !checkUrl(tab.url).ok) return { ok: false }
      const existing = findBookmark(d.bookmarks, tab.url)
      d.bookmarks = existing ? removeBookmark(d.bookmarks, existing.id) : addBookmark(d.bookmarks, { id: randomUUID(), title: tab.title, url: tab.url }, d.folders)
      touch()
      push()
      return { ok: true }
    }
    case 'bookmarkAdd': {
      d.bookmarks = addBookmark(d.bookmarks, { id: randomUUID(), title: str(p['title'], 200), url: str(p['url']), folder: p['folder'] == null ? null : str(p['folder'], 64) }, d.folders)
      touch()
      push()
      return { ok: true }
    }
    case 'bookmarkEdit': {
      const patch = (p['patch'] ?? {}) as Record<string, unknown>
      d.bookmarks = updateBookmark(
        d.bookmarks,
        str(p['id'], 64),
        {
          ...('title' in patch ? { title: str(patch['title'], 200) } : {}),
          ...('url' in patch ? { url: str(patch['url']) } : {}),
          ...('folder' in patch ? { folder: patch['folder'] == null ? null : str(patch['folder'], 64) } : {})
        },
        d.folders
      )
      touch()
      push()
      return { ok: true }
    }
    case 'bookmarkRemove':
      d.bookmarks = removeBookmark(d.bookmarks, str(p['id'], 64))
      touch()
      push()
      return { ok: true }
    case 'folderAdd':
      d.folders = addFolder(d.folders, randomUUID(), str(p['name'], 200))
      touch()
      push()
      return { ok: true }
    case 'folderRename':
      d.folders = renameFolder(d.folders, str(p['id'], 64), str(p['name'], 200))
      touch()
      push()
      return { ok: true }
    case 'folderRemove': {
      const r = removeFolder(d.folders, d.bookmarks, str(p['id'], 64))
      d.folders = r.folders
      d.bookmarks = r.bookmarks
      touch()
      push()
      return { ok: true }
    }
    case 'clearHistory':
      d.history = []
      touch()
      push()
      return { ok: true }
    case 'clearSiteData': {
      // Cookies, local storage, caches and cached sign-ins; usually signs the user out of every site.
      const ses = browserSession()
      await ses.clearStorageData()
      await ses.clearCache()
      await ses.clearAuthCache()
      return { ok: true }
    }
    case 'clearBookmarks':
      d.bookmarks = []
      d.folders = []
      touch()
      push()
      return { ok: true }
    case 'resetSites':
      d.prefs.allowedSites = []
      touch()
      push()
      return { ok: true }
    case 'bookmarkList':
      return { ok: true, bookmarks: d.bookmarks, folders: d.folders }
    default:
      return { ok: false, error: 'Unknown Browser action.' }
  }
}

export function initBrowser(h: BrowserHooks): void {
  hooks = h
  // Only the window that hosts the Browser (the editor, or its pop-out) may drive it.
  const refuse = (e: { sender: { id: number } }): void => {
    if (h.appLocked()) throw new Error('Montage Maker is locked.')
    const host = h.editor()
    if (!host || host.isDestroyed() || host.webContents.id !== e.sender.id) throw new Error('This window does not host the Browser.')
  }
  // Editor-only: the registry's view and monitor windows can't invoke these (windows.ts), web pages can't invoke anything.
  guardedHandle('browser:get', async (e) => {
    refuse(e)
    await start()
    if (reopen && !locked && held) {
      reopen = false
      const h2 = held
      held = null
      openInitial(h2.urls, h2.active)
    }
    return snapshot()
  })
  guardedHandle('browser:do', async (e, action: unknown, payload: unknown) => {
    refuse(e)
    await start()
    return act(str(action, 40), (payload ?? {}) as Record<string, unknown>)
  })
  // Where the page goes, and whether it is on screen (the Browser tab is showing and no dialog covers it).
  guardedHandle('browser:bounds', (e, r: unknown, visible: unknown) => {
    refuse(e)
    const o = (r ?? {}) as Record<string, unknown>
    const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(20000, v)) : 0)
    rect = { x: n(o['x']), y: n(o['y']), width: n(o['width']), height: n(o['height']) }
    shown = visible === true
    layout()
  })
}
