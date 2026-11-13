/**
 * The only place that touches `ipcMain` and creates `BrowserWindow`s (D3 plan §1; `windows.ts` has the
 * rules and is unit-tested). Every IPC handler goes through `guardedHandle`/`guardedOn`, every message to a
 * window through `broadcast`, and every window through `createAppWindow`. `test/ipcGuard.test.ts` fails if
 * other main-process code calls `ipcMain.` or `new BrowserWindow(` directly.
 */
import { BrowserWindow, ipcMain, screen, type BrowserWindowConstructorOptions, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { chromeOptions, isIntegrated, parseChromeMode, type ChromeMode } from '../shared/chrome'
import { resolvedNow } from './appearanceState'
import { applyToWindow } from './captureProtection'
import { decoyAllows } from './decoy'
import { SPLASH_SIZE } from './splashHtml'
import { WindowRegistry, deliveryOf, isAppUrl, type Sender, type WindowRole } from './windows'

/** Close fade after editor first paint; editor show never waits on this. */
export const SPLASH_FADE_MS = 150

/** Centre a splash of `size` inside a display work area (taskbar-safe). */
export function splashCenteredBounds(
  workArea: { x: number; y: number; width: number; height: number },
  size: { width: number; height: number } = SPLASH_SIZE
): { x: number; y: number; width: number; height: number } {
  return {
    width: size.width,
    height: size.height,
    x: Math.round(workArea.x + (workArea.width - size.width) / 2),
    y: Math.round(workArea.y + (workArea.height - size.height) / 2)
  }
}

export const registry = new WindowRegistry<BrowserWindow>()

const devUrl = (): string | undefined => process.env['ELECTRON_RENDERER_URL'] || undefined

const gone = new Set<(id: number) => void>()
/** Called with a window's id when it closes or its page dies, before it leaves the registry. */
export function onWindowGone(fn: (id: number) => void): void {
  gone.add(fn)
}

let sessionEnd: () => void = () => {}
/** What every app window does when Windows signs out or shuts down (drop keys, remove decrypted copies). */
export function onSessionEnd(fn: () => void): void {
  sessionEnd = fn
}

const isView = (role: WindowRole): boolean => role === 'workspace' || role === 'monitor'

/** The editor learns how many view windows there are (it only publishes while there is one). */
function tellViews(): void {
  broadcast('replica:views', registry.windows('workspace').length + registry.windows('monitor').length)
}

const chromeMode = (): ChromeMode => parseChromeMode(process.env['MM_CHROME'])

/** Whether a window of this role draws its own title bar (editor and pop-outs on Windows). */
export const integratedChrome = (role: WindowRole): boolean => isIntegrated(process.platform, role, chromeMode())

/**
 * The one place that builds a BrowserWindow: adds the integrated title bar (`shared/chrome.ts`) and removes the default
 * menu (its Alt bar and accelerators: reload, devtools, zoom, Ctrl+W). If the chrome options are rejected the window is
 * created with the OS frame instead.
 */
function newWindow(role: WindowRole, options: BrowserWindowConstructorOptions): BrowserWindow {
  const chrome = chromeOptions(role, process.platform, chromeMode(), 1, resolvedNow())
  let w: BrowserWindow
  try {
    w = new BrowserWindow({ ...options, ...chrome })
  } catch {
    w = new BrowserWindow(options)
  }
  if (process.platform !== 'darwin') w.removeMenu()
  applyToWindow(w) // new windows follow the current screen-capture protection state
  return w
}

/** Registered before it loads anything; new windows and navigation away from the app are refused. */
export function createAppWindow(role: WindowRole, options: BrowserWindowConstructorOptions): BrowserWindow {
  const w = newWindow(role, options)
  const id = w.webContents.id
  registry.register(id, role, w)
  w.once('closed', () => {
    for (const fn of gone) fn(id)
    registry.unregister(id)
    if (isView(role)) tellViews()
  })
  if (isView(role)) tellViews()
  // A view whose page dies or hangs is destroyed, never waited for (a hung view must not hold up locking).
  // The editor's own crash is handled by the app (it ends).
  if (role !== 'editor') {
    w.webContents.on('render-process-gone', () => w.destroy())
    w.on('unresponsive', () => w.destroy())
  }
  w.on('session-end', () => sessionEnd())
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  const offApp = (e: { preventDefault(): void }, url: string): void => {
    if (!isAppUrl(url, devUrl())) e.preventDefault()
  }
  w.webContents.on('will-navigate', offApp)
  w.webContents.on('will-redirect', offApp)
  return w
}

/**
 * Transparent chrome bubble above the Browser page (tooltips / hover cards). No preload, no script, no registry
 * entry (same isolation pattern as the splash). Parent keeps it above the host's WebContentsView children.
 */
export function createChromeOverlayBubble(opts: {
  parent: BrowserWindow
  x: number
  y: number
  width: number
  height: number
  html: string
  hasShadow?: boolean
}): BrowserWindow {
  const w = new BrowserWindow({
    parent: opts.parent,
    modal: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    hasShadow: opts.hasShadow !== false,
    show: false,
    width: opts.width,
    height: opts.height,
    x: opts.x,
    y: opts.y,
    backgroundColor: '#00000000',
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      javascript: false,
      devTools: false
    }
  })
  w.removeMenu()
  w.setAlwaysOnTop(true, 'pop-up-menu')
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  void w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(opts.html)).then(() => {
    if (!w.isDestroyed()) w.showInactive()
  })
  return w
}

/**
 * Shared-menu chrome overlay above the Browser page (UX-browser-window-menus-match-app).
 * Focusable + sandboxed JS so Esc/arrows/idle match app menus; no preload / no Node.
 * `onNavigate` receives mm-menu:// select/dismiss URLs (every navigation is denied).
 */
export function createChromeOverlayMenu(opts: {
  parent: BrowserWindow
  x: number
  y: number
  width: number
  height: number
  html: string
  onNavigate: (url: string) => void
}): BrowserWindow {
  const w = new BrowserWindow({
    parent: opts.parent,
    modal: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: true,
    hasShadow: true,
    show: false,
    width: opts.width,
    height: opts.height,
    x: opts.x,
    y: opts.y,
    backgroundColor: '#00000000',
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      javascript: true,
      devTools: false
    }
  })
  w.removeMenu()
  w.setAlwaysOnTop(true, 'pop-up-menu')
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  const onNav = (e: Electron.Event, url: string): void => {
    e.preventDefault()
    opts.onNavigate(url)
  }
  w.webContents.on('will-navigate', onNav)
  w.webContents.on('will-redirect', onNav)
  void w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(opts.html)).then(() => {
    if (!w.isDestroyed()) {
      // showInactive: keep the host focused so opening the menu does not start a blur/dismiss race
      // (WebContentsView + focusable overlay was closing menus before they were usable).
      w.showInactive()
    }
  })
  return w
}

/**
 * Start-up splash: a small frameless window with no preload, no script, no IPC and no registry entry (it holds no data).
 * `html` is built by `splashHtml`. Centred in the primary display's work area, so a taskbar never covers it.
 */
export function createSplashWindow(html: string, background: string): BrowserWindow {
  const place = splashCenteredBounds(screen.getPrimaryDisplay().workArea, SPLASH_SIZE)
  const w = new BrowserWindow({
    width: place.width,
    height: place.height,
    x: place.x,
    y: place.y,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    show: false,
    backgroundColor: background,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false }
  })
  w.removeMenu()
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  w.once('ready-to-show', () => {
    if (!w.isDestroyed()) w.show()
  })
  void w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  return w
}

/**
 * The picker window (picker process only): no preload, no script, no registry entry (it holds no data). Same frame style
 * (integrated title bar) and background colour as the editor window, so the profile's window can take its place without a
 * visible change. Hidden until its first paint, so it never flashes an empty frame.
 */
export function createPickerWindow(
  bounds: { x: number; y: number; width: number; height: number },
  title: string,
  background: string,
  opts: { maximize?: boolean; fullscreen?: boolean; onShown?: () => void; holdUntil?: Promise<void> } = {}
): BrowserWindow {
  const w = newWindow('editor', {
    ...bounds,
    ...(opts.fullscreen ? { fullscreen: true } : {}),
    title,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: background,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false }
  })
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  const reveal = (): void => {
    if (w.isDestroyed()) return
    // maximize() shows the window too: one step, no restored-size frame first.
    if (opts.maximize && !opts.fullscreen) w.maximize()
    else w.show()
    opts.onShown?.()
  }
  // `holdUntil` (the start-up splash minimum) keeps the painted window hidden under the splash; never rejects the reveal.
  w.once('ready-to-show', () => {
    if (opts.holdUntil) void opts.holdUntil.then(reveal, reveal)
    else reveal()
  })
  return w
}

/**
 * Fade splash opacity then destroy. Never delays the editor; safe if already gone or mid-fade.
 */
export function closeSplashWindow(w: BrowserWindow, fadeMs: number = SPLASH_FADE_MS): void {
  if (w.isDestroyed()) return
  const start = Date.now()
  const finish = (): void => {
    if (!w.isDestroyed()) w.destroy()
  }
  const tick = (): void => {
    if (w.isDestroyed()) return
    const t = Math.min(1, (Date.now() - start) / Math.max(1, fadeMs))
    w.setOpacity(1 - t)
    if (t >= 1) {
      finish()
      return
    }
    setTimeout(tick, 16)
  }
  tick()
  setTimeout(finish, fadeMs + 100)
}

/** Closes every window but the editor (they must not keep keys or the process alive after it). */
export function closeOtherWindows(): void {
  for (const w of registry.others()) if (!w.isDestroyed()) w.destroy()
}

/** Destroys every workspace, monitor, player and picture-output window now, without waiting (lock: before keys drop). */
export function closeViews(): void {
  for (const role of ['workspace', 'monitor', 'player', 'pictureOutput'] as const) for (const w of registry.windows(role)) if (!w.isDestroyed()) w.destroy()
  for (const fn of viewsClosedHooks) fn()
}

const viewsClosedHooks: (() => void)[] = []
/** Runs after `closeViews()` has destroyed the windows (the player settles its pending requests and drops its queue). */
export const onViewsClosed = (fn: () => void): void => {
  viewsClosedHooks.push(fn)
}

/** Sends to the windows the channel's delivery names (the editor only unless listed in `DELIVERY`). */
export function broadcast(channel: string, ...args: unknown[]): void {
  for (const w of registry.targets(deliveryOf(channel))) if (!w.isDestroyed()) w.webContents.send(channel, ...args)
}

/** Sends to one registered window (never to anything unregistered). */
export function sendTo(id: number, channel: string, ...args: unknown[]): void {
  for (const w of registry.windows()) if (w.webContents.id === id && !w.isDestroyed()) w.webContents.send(channel, ...args)
}

function senderOf(e: IpcMainInvokeEvent | IpcMainEvent): Sender {
  const frame = e.senderFrame
  return { id: e.sender.id, topFrame: !!frame && frame === e.sender.mainFrame, url: frame?.url ?? '' }
}

let decoyActive: () => boolean = () => false
/** While a decoy session runs, every channel not in the decoy list is refused here, for every module that registers one. */
export const setDecoyGate = (fn: () => boolean): void => {
  decoyActive = fn
}

/** `ipcMain.handle` that refuses senders the registry doesn't allow for this channel. */
export function guardedHandle(channel: string, fn: (e: IpcMainInvokeEvent, ...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, (e, ...args) => {
    if (registry.refusal(senderOf(e), channel, 'invoke', devUrl())) throw new Error('This window is not allowed to do that.')
    if (decoyActive() && !decoyAllows(channel)) throw new Error('Montage Maker is locked.')
    return fn(e, ...args)
  })
}

/** `ipcMain.on` that ignores senders the registry doesn't allow; returns the function that removes it. */
export function guardedOn(channel: string, fn: (e: IpcMainEvent, ...args: unknown[]) => void): () => void {
  const listener = (e: IpcMainEvent, ...args: unknown[]): void => {
    if (registry.refusal(senderOf(e), channel, 'send', devUrl())) return
    if (decoyActive() && !decoyAllows(channel)) return
    fn(e, ...args)
  }
  ipcMain.on(channel, listener)
  return () => {
    ipcMain.removeListener(channel, listener)
  }
}
