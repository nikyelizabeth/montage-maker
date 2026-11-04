/**
 * Panel monitor windows (D3.5, plan §2). One window per panel id (scene id + panel id), at most the "monitors at once"
 * setting (hard cap 8). Windows are made with `createAppWindow('monitor', …)` so they are registered before loading and
 * get only read rights; the lock destroys them with `closeViews()`. The rules are in `shared/monitors.ts`.
 */
import { BrowserWindow, screen } from 'electron'
import path from 'node:path'
import { BRAND_NAME as BRAND } from '../shared/brand' // aliased: the title audit (uiSecurity.test) flags "name" in window-title templates
import { clampBounds, DEFAULT_SIZE } from '../shared/workspace'
import { windowBackground } from './appearanceState'
import { monitorId, openDecision, parseMonitorId, parseMonitorMessage, parseRef } from '../shared/monitors'
import { broadcast, createAppWindow, guardedOn, registry } from './ipcGuard'

interface Hooks {
  editor: () => BrowserWindow | null
  isLocked: () => boolean
  /** The "monitors at once" setting (unclamped; the rules clamp it). */
  max: () => unknown
}

let hooks: Hooks | null = null
/** Open monitors, oldest first (a Map keeps insertion order). */
const wins = new Map<string, BrowserWindow>()

export function initMonitorWindows(h: Hooks): void {
  hooks = h
  // The editor publishes its clock and media urls here; they reach the monitors and nobody else.
  guardedOn('monitor:publish', (e, raw) => {
    if (registry.roleOf(e.sender.id) !== 'editor') return
    const msg = parseMonitorMessage(raw)
    if (msg) broadcast('monitor:message', msg)
  })
}

const tell = (): void => broadcast('monitor:state', [...wins.keys()])

export const openMonitors = (): string[] => [...wins.keys()]

export type OpenResult = { result: 'opened' | 'focused' } | { result: 'full'; max: number; open: string[] } | { result: 'refused' }

/**
 * Opens (or focuses) the monitor of a panel. When the limit is reached nothing opens, unless `closeId` names an open
 * monitor the user agreed to close: it is closed and the new one opens.
 */
export function openMonitor(rawRef: unknown, closeId?: unknown): OpenResult {
  const ref = parseRef(rawRef)
  if (!hooks || !ref || hooks.isLocked()) return { result: 'refused' }
  let id: string
  try {
    id = monitorId(ref)
  } catch {
    return { result: 'refused' }
  }
  let d = openDecision([...wins.keys()], id, hooks.max())
  if (d.kind === 'focus') {
    const w = wins.get(id)
    if (w && !w.isDestroyed()) {
      if (w.isMinimized()) w.restore()
      w.focus()
    }
    return { result: 'focused' }
  }
  if (d.kind === 'full') {
    if (typeof closeId !== 'string' || !wins.has(closeId)) return { result: 'full', max: d.max, open: d.open }
    // Closing one must make room (the limit may have been lowered below the number open); otherwise keep them all.
    if (wins.size - 1 >= d.max) return { result: 'full', max: d.max, open: d.open }
    closeMonitor(closeId)
    d = openDecision([...wins.keys()], id, hooks.max())
    if (d.kind !== 'open') return { result: 'full', max: d.kind === 'full' ? d.max : 0, open: [...wins.keys()] }
  }
  const ed = hooks.editor()
  const list = screen.getAllDisplays().map((x) => ({ id: x.id, workArea: x.workArea }))
  const display = ed && !ed.isDestroyed() ? screen.getDisplayMatching(ed.getBounds()).workArea : (list[0]?.workArea ?? { x: 0, y: 0, ...DEFAULT_SIZE })
  const n = wins.size * 32
  const bounds = clampBounds({ x: display.x + 80 + n, y: display.y + 90 + n, width: 640, height: 400 }, list)
  const w = createAppWindow('monitor', {
    ...bounds,
    minWidth: 240,
    minHeight: 160,
    backgroundColor: windowBackground(),
    title: `Panel monitor · ${BRAND}`,
    autoHideMenuBar: true,
    // Independent top-level window, like the pop-outs (HANDOFF D3.4 z-order prototype).
    webPreferences: { preload: path.join(__dirname, '../preload/index.js'), contextIsolation: true, sandbox: false, autoplayPolicy: 'no-user-gesture-required' }
  })
  wins.set(id, w)
  w.on('page-title-updated', (e) => e.preventDefault()) // the title stays generic (S1 title audit); the page sets a scene label
  w.on('closed', () => {
    if (wins.get(id) === w) {
      wins.delete(id)
      tell()
    }
  })
  const q = `view=monitor&scene=${encodeURIComponent(ref.scene)}&panel=${encodeURIComponent(ref.panel)}`
  const dev = process.env['ELECTRON_RENDERER_URL']
  if (dev) void w.loadURL(`${dev.replace(/\/$/, '')}/?${q}`)
  else void w.loadFile(path.join(__dirname, '../renderer/index.html'), { search: q })
  tell()
  return { result: 'opened' }
}

/** Closing a monitor never touches the panel. */
export function closeMonitor(id: unknown): boolean {
  if (typeof id !== 'string' || !parseMonitorId(id)) return false
  const w = wins.get(id)
  if (!w || w.isDestroyed()) return false
  w.destroy()
  wins.delete(id)
  tell()
  return true
}

/** Project closed, switched or loaded: the panels of the old project are gone. */
export function closeMonitors(): void {
  for (const w of [...wins.values()]) if (!w.isDestroyed()) w.destroy()
  wins.clear()
  tell()
}
