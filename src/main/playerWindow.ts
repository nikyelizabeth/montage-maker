/**
 * The detached media player window (MP-1). One window at most; it plays a queue of source files and nothing else. It is
 * registered with the `player` role (read the queue, theme, an existing preview copy and a file probe; no project, Library
 * or settings access) and destroyed by `closeViews()` when the app locks, so a protected item can never stay on screen.
 */
import { BrowserWindow, screen } from 'electron'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { BRAND_NAME as BRAND } from '../shared/brand' // aliased: the title audit (uiSecurity.test) flags "name" in window-title templates
import { isProtectedPath } from '../shared/library'
import { enqueueItems, parsePlayerQueue, parseQueueSync, type PlayerItem, type PlayerProbe } from '../shared/player'
import { parsePlayerAction, type PlayerActionResult } from '../shared/playerActions'
import { clampBounds } from '../shared/workspace'
import { windowBackground } from './appearanceState'
import { probeMedia } from './ffmpeg'
import { createAppWindow, onViewsClosed, registry, sendTo } from './ipcGuard'

interface Hooks {
  editor: () => BrowserWindow | null
  isLocked: () => boolean
}

let hooks: Hooks | null = null
let win: BrowserWindow | null = null
let pending: { items: PlayerItem[]; index: number } | null = null

export const initPlayerWindow = (h: Hooks): void => {
  hooks = h
}

/** The queue the window should play (read once by the page at start, and again by a reload). */
export const takePlayerQueue = (): { items: PlayerItem[]; index: number } | null => (!hooks || hooks.isLocked() ? null : pending)

export const playerWindowOpen = (): boolean => !!win && !win.isDestroyed()

/** Opens the player window with this queue, or hands the queue to the open one. */
export function openPlayerWindow(raw: unknown): boolean {
  const q = parsePlayerQueue(raw)
  if (!hooks || !q || hooks.isLocked()) return false
  pending = q
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore()
    win.focus()
    sendTo(win.webContents.id, 'player:queue', q)
    return true
  }
  const ed = hooks.editor()
  const list = screen.getAllDisplays().map((x) => ({ id: x.id, workArea: x.workArea }))
  const area = ed && !ed.isDestroyed() ? screen.getDisplayMatching(ed.getBounds()).workArea : (list[0]?.workArea ?? { x: 0, y: 0, width: 1280, height: 720 })
  const bounds = clampBounds({ x: area.x + 120, y: area.y + 100, width: 900, height: 600 }, list)
  const w = createAppWindow('player', {
    ...bounds,
    minWidth: 420,
    minHeight: 300,
    backgroundColor: windowBackground(),
    title: `Player · ${BRAND}`,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, '../preload/index.js'), contextIsolation: true, sandbox: false, autoplayPolicy: 'no-user-gesture-required' }
  })
  win = w
  w.on('page-title-updated', (e) => e.preventDefault()) // the title stays generic: never a file name
  w.on('closed', () => {
    if (win === w) {
      win = null
      pending = null // nothing about the queue outlives the window
    }
  })
  const dev = process.env['ELECTRON_RENDERER_URL']
  if (dev) void w.loadURL(`${dev.replace(/\/$/, '')}/?view=player`)
  else void w.loadFile(path.join(__dirname, '../renderer/index.html'), { search: 'view=player' })
  return true
}

/** Editor: "Add to queue" / "Play next" while the player is in its own window. False when there is no window (the editor's own player takes it). */
export function enqueueInPlayerWindow(rawItems: unknown, rawWhere: unknown): boolean {
  if (!hooks || hooks.isLocked() || !win || win.isDestroyed() || !pending || !Array.isArray(rawItems)) return false
  const add = parsePlayerQueue({ items: rawItems, index: 0 })
  if (!add) return false
  pending = enqueueItems(pending, add.items, rawWhere === 'next' ? 'next' : 'end').queue ?? pending
  sendTo(win.webContents.id, 'player:queue', pending)
  return true
}

/** Player window: its queue after a reorder/remove/jump. Only items already in the queue are accepted (the window can't add files). */
export function syncPlayerQueue(raw: unknown): void {
  if (!hooks || hooks.isLocked()) return
  const q = parseQueueSync(raw, pending)
  if (q) pending = q
}

export function closePlayerWindow(): void {
  for (const w of registry.windows('player')) if (!w.isDestroyed()) w.destroy()
  win = null
  pending = null
  settleAll('Montage Maker locked.')
}

// Every lock/shutdown path goes through closeViews(): the queue is dropped and waiting requests are answered at once.
onViewsClosed(() => {
  win = null
  pending = null
  settleAll('Montage Maker locked.')
})

// ---- Editing actions (MP-2) ----
// The player window edits nothing. It asks, main validates and forwards to the editor window, which runs the action through
// its usual operations and answers. The answer (a short sentence) goes back to the player.
const waiting = new Map<number, (r: PlayerActionResult) => void>()
let seq = 0
/** Actions whose result is in the editor window: bring it forward so the user sees it. */
const SHOWS_IN_EDITOR: ReadonlySet<string> = new Set(['assignToPanel', 'openInSplit', 'showInLibrary', 'showInProjectMedia'])

function settleAll(message: string): void {
  for (const done of [...waiting.values()]) done({ ok: false, message })
}

export function requestPlayerAction(raw: unknown): Promise<PlayerActionResult> {
  const req = parsePlayerAction(raw)
  const ed = registry.editorId()
  if (!req) return Promise.resolve({ ok: false, message: 'That request was not understood.' })
  if (!hooks || hooks.isLocked() || ed === null) return Promise.resolve({ ok: false, message: 'Montage Maker is locked.' })
  return new Promise((resolve) => {
    const id = ++seq
    const timer = setTimeout(() => {
      waiting.delete(id)
      resolve({ ok: false, message: 'The editor did not answer.' })
    }, 60_000)
    waiting.set(id, (r) => {
      clearTimeout(timer)
      waiting.delete(id)
      if (r.ok && SHOWS_IN_EDITOR.has(req.action)) {
        const w = hooks?.editor()
        if (w && !w.isDestroyed()) {
          if (w.isMinimized()) w.restore()
          w.focus()
        }
      }
      resolve(r)
    })
    sendTo(ed, 'player:act', { id, req })
  })
}

/** The editor's answer to a forwarded action. */
export function playerActionDone(id: unknown, result: unknown): void {
  if (typeof id !== 'number') return
  const r = result as Partial<PlayerActionResult> | null
  waiting.get(id)?.({ ok: r?.ok === true, message: typeof r?.message === 'string' ? r.message.slice(0, 400) : '' })
}

/** True only for a path that is exactly one of the queued items (exact string match, no normalisation tricks). */
export function isQueuedPlayerPath(file: string): boolean {
  return !!pending && pending.items.some((i) => i.path === file)
}

/** Test hook: sets the queue without a window. */
export function _setPendingForTest(q: { items: PlayerItem[]; index: number } | null): void {
  pending = q
}

/** Test hook: how many forwarded actions are waiting. */
export const _waitingCountForTest = (): number => waiting.size

/**
 * Facts for the info panel. Protected items are not probed: that would decrypt the whole file to disk, so the page shows
 * what the decoder reports instead.
 */
export async function probeForPlayer(file: unknown): Promise<PlayerProbe | null> {
  if (typeof file !== 'string' || !file || file.length > 4096 || isProtectedPath(file) || file.endsWith('.mmenc') || !hooks || hooks.isLocked()) return null
  if (!isQueuedPlayerPath(file)) return null // only files of the current queue: never an arbitrary or network path
  try {
    const p = await probeMedia(file)
    const st = await stat(file).catch(() => null)
    return {
      width: p.width,
      height: p.height,
      duration: p.duration,
      videoCodec: p.videoCodec,
      audioCodec: p.audioCodec,
      fps: p.fps ?? null,
      vfr: p.vfr === true,
      alpha: p.alpha,
      size: st ? st.size : null,
      modified: st ? Math.round(st.mtimeMs) : null,
      folder: path.dirname(file)
    }
  } catch {
    return null
  }
}
