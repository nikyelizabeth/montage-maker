/**
 * D11: background work. Tray + hide/restore, closing the window while jobs run, keep-awake, completion actions and the
 * quit/sleep countdown. Rules and texts live in `shared/background.ts` (tested); this file connects them to Electron.
 * Design: docs/spec/2026-11-02-d11-background-design.md. Job names never reach the tray, notifications or the countdown
 * unless the app is unlocked, not in a decoy session, and the job and its outputs are plain.
 */
import { app, BrowserWindow, Menu, Notification, Tray, dialog, nativeImage, powerMonitor, powerSaveBlocker, shell, type NativeImage } from 'electron'
import { execFile } from 'node:child_process'
import { BRAND_NAME } from '../shared/brand'
import {
  activeCount,
  canHide,
  countdownMayFinish,
  doneText,
  finishDecision,
  finishedSince,
  freshStretch,
  isBusy,
  kindOf,
  trayText,
  type BackgroundSettings,
  type BackgroundState,
  type BusyStretch,
  type FinishAction,
  type JobKind
} from '../shared/background'
import type { JobSummary } from '../shared/jobs'
import { isProtectedPath } from '../shared/library'
import { broadcast, createAppWindow, registry } from './ipcGuard'
import { testWindowMode } from '../shared/testHooks'

export interface BackgroundDeps {
  editor: () => BrowserWindow | null
  settings: () => BackgroundSettings
  jobs: () => JobSummary[]
  isLocked: () => boolean
  inDecoy: () => boolean
  sectionLocked: () => boolean
  lockConfigured: () => boolean
  lock: () => void
  protectedActive: () => boolean
  quit: () => void
}

let deps: BackgroundDeps | null = null
let quitting = false
let tray: Tray | null = null
let hiddenSet: BrowserWindow[] = []
let hidden = false
let blocker: number | null = null
let known: Map<string, JobSummary['status']> | null = null
let stretch: BusyStretch = freshStretch()
let armed: FinishAction = 'nothing'
let countdown: { action: FinishAction; endsAt: number; win: BrowserWindow | null; timer: NodeJS.Timeout } | null = null
let closeAsking = false
let trayKey = ''

export const initBackground = (d: BackgroundDeps): void => {
  deps = d
}

// Privacy options of the profile (plan P10): a hidden profile shows no tray and no notifications at all; the
// "no names" option makes every completion notice neutral.
let quiet = false
let neutralAlways = false
export function setPrivacyMode(m: { quiet: boolean; neutral: boolean }): void {
  quiet = m.quiet
  neutralAlways = m.neutral || m.quiet
  if (quiet) destroyTray()
}
/** Privacy settings ask for neutral names (also true for a hidden profile). */
export const neutralNames = (): boolean => neutralAlways
const canNotify = (): boolean => !quiet && Notification.isSupported()

/** Set before any window is closed on the way out, so the close handler never blocks a quit. */
export const markQuitting = (): void => {
  quitting = true
  releaseBlocker()
  cancelCountdown(false)
  destroyTray()
}

const D = (): BackgroundDeps => {
  if (!deps) throw new Error('Background work is not set up.')
  return deps
}

const priv = (): boolean => D().isLocked() || D().inDecoy()
const list = (): JobSummary[] => (D().inDecoy() ? [] : D().jobs())

// ---- tray -------------------------------------------------------------------------------------------------------

/** A 32x32 rounded square with a play triangle, drawn in code (no asset to ship). Never empty. */
function trayImage(): NativeImage {
  const n = 32
  const buf = Buffer.alloc(n * n * 4)
  const set = (x: number, y: number, r: number, g: number, b: number): void => {
    const i = (y * n + x) * 4
    buf[i] = b
    buf[i + 1] = g
    buf[i + 2] = r
    buf[i + 3] = 255
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = Math.min(x, n - 1 - x)
      const dy = Math.min(y, n - 1 - y)
      if (dx < 4 && dy < 4 && (4 - dx) ** 2 + (4 - dy) ** 2 > 16) continue
      const tri = x >= 11 && x <= 24 && Math.abs(y - 15.5) <= (24 - x) * 0.62 + 0.5 && x - 11 < 14
      if (tri) set(x, y, 245, 247, 250)
      else set(x, y, 62, 120, 220)
    }
  }
  return nativeImage.createFromBitmap(buf, { width: n, height: n, scaleFactor: 2 })
}

function destroyTray(): void {
  if (tray && !tray.isDestroyed()) tray.destroy()
  tray = null
  trayKey = ''
}

function ensureTray(): boolean {
  if (quiet) return false
  if (tray && !tray.isDestroyed()) return true
  try {
    const img = trayImage()
    if (img.isEmpty()) return false
    tray = new Tray(img)
    tray.on('click', () => restoreApp())
    tray.on('double-click', () => restoreApp())
    refreshTray()
    return !tray.isDestroyed()
  } catch {
    tray = null
    return false
  }
}

/** The tooltip and menu are rebuilt from the current state: a lock or a decoy session resets them at once. */
export function refreshTray(): void {
  if (!tray || tray.isDestroyed() || !deps) return
  const locked = priv()
  const key = `${trayText(list(), D().isLocked(), D().inDecoy())}|${locked}|${D().lockConfigured()}`
  if (key === trayKey) return
  trayKey = key
  tray.setToolTip(trayText(list(), D().isLocked(), D().inDecoy()))
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: `Show ${BRAND_NAME}`, click: () => restoreApp() },
      { label: 'Show progress', enabled: !locked, click: () => restoreApp(true) },
      { type: 'separator' },
      { label: 'Lock', enabled: !locked && D().lockConfigured(), click: () => void lockWithAsk() },
      { label: `Quit ${BRAND_NAME}`, click: () => void quitWithAsk() }
    ])
  )
}

// ---- hide / restore ------------------------------------------------------------------------------------------------

export function hideApp(): { ok: boolean; reason?: string; minimized?: boolean } {
  const w = D().editor()
  if (!w || w.isDestroyed()) return { ok: false, reason: 'The window is not available.' }
  const check = canHide(list(), D().settings())
  if (!check.ok) return check
  if (!ensureTray()) {
    // Minimising can lock the app (lock on minimise) without the protected-jobs question, so with a lock set it is refused.
    if (D().lockConfigured()) return { ok: false, reason: 'The system tray is not available, so the app was not hidden.' }
    w.minimize()
    return { ok: true, minimized: true, reason: 'The system tray is not available, so the window was minimised instead.' }
  }
  hiddenSet = registry.windows().filter((x) => !x.isDestroyed() && x.isVisible() && x.webContents.id !== countdown?.win?.webContents.id)
  for (const x of hiddenSet) x.hide()
  hidden = true
  refreshTray()
  emitState()
  return { ok: true }
}

/** Shows what hide() hid. While locked the editor shows only the lock screen. */
export function restoreApp(progress = false): void {
  const w = D().editor()
  const set = hiddenSet
  hiddenSet = []
  hidden = false
  // Under MM_TEST_WINDOW_MODE=background|hidden, BrowserWindow.show/focus are patched in index.ts; call the same APIs so
  // packaged/normal runs stay unchanged (prototype patch is a no-op outside test hooks).
  for (const x of set) if (!x.isDestroyed()) x.show()
  if (w && !w.isDestroyed()) {
    if (w.isMinimized()) w.restore()
    if (!w.isVisible()) w.show()
    w.focus()
    if (progress && !priv()) broadcast('bg:showJobs')
  }
  destroyTray()
  emitState()
}

export const isHidden = (): boolean => hidden

/** The window's close event: with work going on, ask (or follow the saved choice) instead of ending the app silently. */
export function handleClose(e: { preventDefault(): void }): void {
  if (quitting || !deps) return
  const busy = activeCount(list()) > 0 || (D().isLocked() && D().jobs().some(isBusy))
  if (!busy) return
  const mode = D().settings().closeBehavior
  if (mode === 'quit') return
  e.preventDefault()
  if (mode === 'background') {
    const r = hideApp()
    if (!r.ok) void askClose(r.reason)
    return
  }
  void askClose()
}

async function askClose(note?: string): Promise<void> {
  if (closeAsking || quitting) return
  closeAsking = true
  try {
    const w = D().editor()
    const opts = {
      type: 'question' as const,
      title: BRAND_NAME,
      message: 'Work is still running.',
      detail: `${note ? note + '\n\n' : ''}Keep working in the background (the app hides to the system tray), or quit and stop it? Stopped jobs are saved and can be resumed next time.`,
      buttons: ['Keep working in the background', 'Quit and stop jobs', 'Cancel'],
      defaultId: 0,
      cancelId: 2,
      noLink: true
    }
    const r = w && !w.isDestroyed() && w.isVisible() ? await dialog.showMessageBox(w, opts) : await dialog.showMessageBox(opts)
    if (quitting) return
    if (r.response === 1) D().quit()
    else if (r.response === 0) hideApp()
  } finally {
    closeAsking = false
  }
}

/** Manual lock: protected jobs would pause, so ask first. Returns false when the person cancels. */
export async function confirmLock(): Promise<boolean> {
  if (!deps || !D().lockConfigured() || D().isLocked() || !D().protectedActive()) return true
  const w = D().editor()
  const opts = {
    type: 'question' as const,
    title: BRAND_NAME,
    message: 'Protected jobs are running.',
    detail: 'Locking pauses jobs that use protected files or projects. They resume after you unlock. Jobs that need no keys keep running.',
    buttons: ['Pause them and lock', 'Cancel'],
    defaultId: 1,
    cancelId: 1,
    noLink: true
  }
  const r = w && !w.isDestroyed() && w.isVisible() ? await dialog.showMessageBox(w, opts) : await dialog.showMessageBox(opts)
  return r.response === 0
}

export async function lockWithAsk(): Promise<void> {
  if (await confirmLock()) D().lock()
}

async function quitWithAsk(): Promise<void> {
  if (activeCount(list()) > 0) {
    const opts = {
      type: 'question' as const,
      title: BRAND_NAME,
      message: 'Work is still running.',
      detail: 'Quitting stops it. Stopped jobs are saved and can be resumed next time.',
      buttons: ['Quit and stop jobs', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      noLink: true
    }
    const w = D().editor()
    const r = w && !w.isDestroyed() && w.isVisible() ? await dialog.showMessageBox(w, opts) : await dialog.showMessageBox(opts)
    if (r.response !== 0) return
  }
  D().quit()
}

// ---- keep awake ---------------------------------------------------------------------------------------------------

function releaseBlocker(): void {
  try {
    if (blocker !== null && powerSaveBlocker.isStarted(blocker)) powerSaveBlocker.stop(blocker)
  } catch {
    /* already gone */
  }
  blocker = null
}

function syncBlocker(running: boolean): void {
  if (running && D().settings().keepAwake && !quitting) {
    if (blocker === null || !powerSaveBlocker.isStarted(blocker)) blocker = powerSaveBlocker.start('prevent-app-suspension')
  } else releaseBlocker()
}

// ---- completion ---------------------------------------------------------------------------------------------------

/** First plain (unprotected) output path of a job, or null when anything about it is protected. */
function plainOutput(s: JobSummary): string | null {
  if (s.library?.domain || s.projectLocked || !s.outputs.length) return null
  if (s.outputs.some((o) => isProtectedPath(o))) return null
  return s.outputs[0] ?? null
}

function neutralNow(s: JobSummary): boolean {
  return neutralAlways || priv() || D().sectionLocked() || !!s.library?.domain || !!s.projectLocked || s.outputs.some((o) => isProtectedPath(o))
}

function focused(): boolean {
  const w = D().editor()
  return !!w && !w.isDestroyed() && w.isVisible() && !w.isMinimized() && w.isFocused()
}

function onFinished(s: JobSummary, status: 'done' | 'failed' | 'cancelled'): void {
  const kind: JobKind = kindOf(s.type)
  const cfg = D().settings().done[kind]
  if (status === 'failed' || status === 'cancelled') {
    stretch.trouble = true
  } else if (cfg.then !== 'nothing') stretch.then = cfg.then
  if (D().inDecoy() || status === 'cancelled') return
  const neutral = neutralNow(s)
  if (cfg.notify && (hidden || !focused()) && canNotify()) {
    const t = doneText(status, s.type, neutral)
    const n = new Notification({ title: t.title, body: t.body, silent: true })
    n.on('click', () => restoreApp(!neutral))
    n.show()
  }
  if (status !== 'done') return
  if (cfg.sound) shell.beep()
  if (neutral) return
  const out = plainOutput(s)
  if (cfg.openFolder && out) shell.showItemInFolder(out)
  if (cfg.openLibrary && s.library) broadcast('bg:showLibrary')
}

/** Called with every job list the queue publishes (also while locked): completion, keep-awake, restore, quit/sleep. */
export function jobsChanged(all: JobSummary[]): void {
  if (!deps || quitting) return
  const { finished, next } = finishedSince(known, all)
  known = next
  const busy = all.some(isBusy)
  if (busy && countdown) cancelCountdown(true, 'A job started again, so the countdown was cancelled.')
  for (const f of finished) {
    const s = all.find((j) => j.id === f.id)
    if (s) onFinished(s, f.status)
  }
  syncBlocker(busy)
  if (!busy) {
    if (hidden && D().settings().restoreWhenDone && !countdown) restoreApp()
    const d = finishDecision(all, stretch, armed)
    if (d.action !== 'nothing') {
      startCountdown(d.action)
    } else if (d.why) {
      if (!D().inDecoy() && canNotify()) new Notification({ title: BRAND_NAME, body: d.why, silent: true }).show()
      stretch.then = 'nothing'
      armed = 'nothing'
    }
    if (!all.some((j) => j.status === 'paused')) {
      stretch = freshStretch()
      if (d.action !== 'nothing' || armed !== 'nothing') armed = 'nothing'
    }
    // A hidden app with nothing left to do must not linger.
    if (hidden && !countdown) restoreApp()
  }
  refreshTray()
}

export function arm(action: FinishAction): void {
  armed = action === 'quit' || action === 'sleep' ? action : 'nothing'
  emitState()
  if (armed !== 'nothing') jobsChanged(D().jobs())
}

// ---- quit / sleep countdown ---------------------------------------------------------------------------------------

const countdownHtml = (action: FinishAction, seconds: number): string => {
  const what = action === 'sleep' ? 'put the computer to sleep' : `quit ${BRAND_NAME}`
  const s = Math.max(0, Math.round(seconds))
  const page = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>${BRAND_NAME}</title>
<style>body{font:14px Segoe UI,sans-serif;margin:0;padding:16px;background:#14171d;color:#e8ebf0}h1{font-size:15px;margin:0 0 8px}p{margin:6px 0}a{display:inline-block;margin-top:12px;padding:7px 18px;background:#3e78dc;color:#fff;text-decoration:none;border-radius:4px}</style>
<h1>All jobs have finished</h1><p>${BRAND_NAME} will ${what} in <b id="n">${s}</b> seconds.</p><a href="mm-cancel:now" id="c">Cancel</a>
<script>var end=Date.now()+${s}*1000;setInterval(function(){document.getElementById('n').textContent=Math.max(0,Math.round((end-Date.now())/1000))},250)</script>`
  return 'data:text/html;charset=utf-8,' + encodeURIComponent(page)
}

function startCountdown(action: FinishAction): void {
  if (countdown || action === 'nothing' || D().inDecoy()) return
  const seconds = D().settings().countdown
  let win: BrowserWindow | null = null
  try {
    win = createAppWindow('worker', {
      width: 380,
      height: 170,
      useContentSize: true,
      resizable: false,
      minimizable: false,
      maximizable: false,
      alwaysOnTop: true,
      skipTaskbar: false,
      show: false,
      autoHideMenuBar: true,
      title: BRAND_NAME,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, partition: 'mm-countdown', devTools: false }
    })
    // Test background/hidden: never raise above the owner's window (prototype patch also blocks setAlwaysOnTop).
    const quiet = (() => {
      const m = testWindowMode(process.env, app.isPackaged)
      return m === 'background' || m === 'hidden'
    })()
    if (!quiet) win.setAlwaysOnTop(true, 'screen-saver')
    const w = win
    w.webContents.on('will-navigate', (e, url) => {
      e.preventDefault()
      if (url.startsWith('mm-cancel:') && e.isMainFrame) cancelCountdown(true)
    })
    w.on('closed', () => {
      if (countdown?.win === w) cancelCountdown(true)
    })
    void w.loadURL(countdownHtml(action, seconds))
    w.once('ready-to-show', () => {
      if (w.isDestroyed() || testWindowMode(process.env, app.isPackaged) === 'hidden') return
      w.showInactive()
    })
  } catch {
    // No visible countdown, no action.
    if (win && !win.isDestroyed()) win.destroy()
    return
  }
  const timer = setTimeout(() => finishCountdown(), seconds * 1000)
  countdown = { action, endsAt: Date.now() + seconds * 1000, win, timer }
  // The editor comes back too, so a hidden app is visible while the countdown runs.
  if (hidden) restoreApp()
  emitState()
}

function cancelCountdown(notifyUser: boolean, why?: string): void {
  const c = countdown
  if (!c) return
  countdown = null
  clearTimeout(c.timer)
  armed = 'nothing'
  stretch = freshStretch()
  if (c.win && !c.win.isDestroyed()) c.win.destroy()
  if (notifyUser && !quitting && !D().inDecoy() && why && canNotify()) new Notification({ title: BRAND_NAME, body: why, silent: true }).show()
  emitState()
}

function finishCountdown(): void {
  const c = countdown
  if (!c || quitting) return
  const ok = !!c.win && !c.win.isDestroyed() && c.win.isVisible() && countdownMayFinish(D().jobs(), D().inDecoy(), false)
  const action = c.action
  countdown = null
  clearTimeout(c.timer)
  if (c.win && !c.win.isDestroyed()) c.win.destroy()
  armed = 'nothing'
  stretch = freshStretch()
  emitState()
  if (!ok) return
  if (action === 'quit') D().quit()
  else if (action === 'sleep') {
    // Windows locks the app on suspend (the lock hooks in index.ts); a countdown can't survive a resume.
    execFile('rundll32.exe', ['powrprof.dll,SetSuspendState', '0', '1', '0'], () => {})
  }
}

/** Waking up or a locked screen never lets an old countdown run. */
export function interruptCountdown(): void {
  interrupt()
}

export function interrupt(): void {
  if (countdown) cancelCountdown(true, 'The countdown was cancelled.')
}

// ---- state for the window -------------------------------------------------------------------------------------------

export const backgroundState = (): BackgroundState => ({
  armed,
  countdown: countdown ? { action: countdown.action, endsAt: countdown.endsAt } : null,
  hidden
})

function emitState(): void {
  if (!deps || quitting || priv()) return
  broadcast('bg:changed', backgroundState())
}

export function initPower(): void {
  powerMonitor.on('suspend', () => interrupt())
  powerMonitor.on('resume', () => interrupt())
}
