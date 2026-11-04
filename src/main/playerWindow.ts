/**
 * The detached media player window (MP-1). One window at most; it plays a queue of source files and nothing else. It is
 * registered with the `player` role (read the queue, theme, an existing preview copy and a file probe; no project, Library
 * or settings access) and destroyed by `closeViews()` when the app locks, so a protected item can never stay on screen.
 */
import { BrowserWindow, screen } from 'electron'
import path from 'node:path'
import { isProtectedPath } from '../shared/library'
import { parsePlayerQueue, type PlayerItem } from '../shared/player'
import { clampBounds } from '../shared/workspace'
import { windowBackground } from './appearanceState'
import { probeMedia } from './ffmpeg'
import { createAppWindow, registry, sendTo } from './ipcGuard'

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
export const takePlayerQueue = (): { items: PlayerItem[]; index: number } | null => pending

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
    title: 'Player · Montage Maker',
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

export function closePlayerWindow(): void {
  for (const w of registry.windows('player')) if (!w.isDestroyed()) w.destroy()
  win = null
  pending = null
}

/**
 * Facts for the info panel. Protected items are not probed: that would decrypt the whole file to disk, so the page shows
 * what the decoder reports instead.
 */
export async function probeForPlayer(file: unknown): Promise<{ width: number; height: number; duration: number | null; videoCodec: string | null; audioCodec: string | null; fps: number | null; alpha: boolean } | null> {
  if (typeof file !== 'string' || !file || file.length > 4096 || isProtectedPath(file) || file.endsWith('.mmenc') || hooks?.isLocked()) return null
  try {
    const p = await probeMedia(file)
    return { width: p.width, height: p.height, duration: p.duration, videoCodec: p.videoCodec, audioCodec: p.audioCodec, fps: p.fps ?? null, alpha: p.alpha }
  } catch {
    return null
  }
}
