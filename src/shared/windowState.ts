/**
 * Where the editor window was and how it should open (plan section 5, req 23-26). Pure: no Electron, no files. The main
 * process reads/writes `window-state.json` (`main/workspaceWindows.ts`) and builds the window from `startupPlan`.
 * Nothing here is project data: only numbers and flags.
 */
import type { Rect } from './workspace'
import { parsePresets, type WorkspacePreset } from './workspacePreset'

export type StartupMode = 'last' | 'fullscreen' | 'maximized' | 'windowed'
export const STARTUP_MODES: readonly StartupMode[] = ['last', 'fullscreen', 'maximized', 'windowed']

export const parseStartup = (v: unknown): StartupMode => (STARTUP_MODES.includes(v as StartupMode) ? (v as StartupMode) : 'last')

/** Smallest editor window (the `minWidth`/`minHeight` of the window) and the size it opens at when nothing is saved. */
export const EDITOR_MIN = { width: 1100, height: 700 } as const
export const EDITOR_DEFAULT = { width: 1440, height: 900 } as const

export interface DisplayInfo {
  id: number
  workArea: Rect
  /** Full size in DIP and scale factor: the "signature" used to find a display whose id changed. */
  size: { w: number; h: number }
  scale: number
  primary?: boolean
}

export interface MainWindowState {
  /** Where the window is now (maximized or fullscreen bounds included). */
  bounds: Rect
  /** The un-maximized, non-fullscreen bounds: what leaving maximize/fullscreen returns to. */
  normalBounds: Rect
  maximized: boolean
  fullscreen: boolean
  displayId: number | null
  display: { w: number; h: number; scale: number } | null
}

export interface WindowState {
  version: 1
  /** The first-run (fullscreen) opening has happened. */
  firstRunDone: boolean
  main?: MainWindowState
  /** Custom workspace presets (profile-owned; at most 24). */
  presets?: WorkspacePreset[]
}

export interface StartupPlan {
  bounds: Rect
  maximize: boolean
  fullscreen: boolean
}

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const LIMIT = 100_000

function parseRect(v: unknown): Rect | null {
  const o = (v ?? {}) as Record<string, unknown>
  if (!finite(o['x']) || !finite(o['y']) || !finite(o['width']) || !finite(o['height'])) return null
  if (Math.abs(o['x']) > LIMIT || Math.abs(o['y']) > LIMIT) return null
  if (o['width'] < 100 || o['height'] < 100 || o['width'] > 20_000 || o['height'] > 20_000) return null
  return { x: Math.round(o['x']), y: Math.round(o['y']), width: Math.round(o['width']), height: Math.round(o['height']) }
}

/** Reads `window-state.json` defensively: anything unexpected is dropped, never thrown. */
export function parseWindowState(text: string): WindowState {
  let raw: unknown
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''))
  } catch {
    return { version: 1, firstRunDone: false }
  }  const o = (raw ?? {}) as Record<string, unknown>
  const out: WindowState = { version: 1, firstRunDone: o['firstRunDone'] === true }
  const presets = parsePresets(o['presets'])
  if (presets.length) out.presets = presets
  const m = (o['main'] ?? null) as Record<string, unknown> | null
  const bounds = m ? parseRect(m['bounds']) : null
  const normalBounds = m ? (parseRect(m['normalBounds']) ?? bounds) : null
  if (m && bounds && normalBounds) {
    const d = (m['display'] ?? {}) as Record<string, unknown>
    out.main = {
      bounds,
      normalBounds,
      maximized: m['maximized'] === true,
      fullscreen: m['fullscreen'] === true,
      displayId: finite(m['displayId']) ? m['displayId'] : null,
      display: finite(d['w']) && finite(d['h']) && finite(d['scale']) && d['scale'] > 0 ? { w: d['w'], h: d['h'], scale: d['scale'] } : null
    }
  }
  return out
}

/**
 * Text for `window-state.json`. Preset names live in the protected app store (`wspresets`), so they are left out unless a
 * plaintext file from an older version still has to be carried until they are moved (`keepPresets`).
 */
export function serializeWindowState(s: WindowState, keepPresets = false): string {
  const { presets: _presets, ...rest } = s
  return JSON.stringify(keepPresets && _presets ? s : rest, null, 2)
}

/**
 * The bounds a later "leave maximize/fullscreen" returns to. While the window is neither maximized, fullscreen nor minimized
 * the current bounds are the truth; otherwise the tracked value stays (Electron's own value for a fullscreen window differs
 * by platform, so it only fills a gap).
 */
export function normalBoundsOf(tracked: Rect | undefined, current: Rect, maximized: boolean, fullscreen: boolean, minimized: boolean, electronNormal?: Rect): Rect {
  if (!maximized && !fullscreen && !minimized) return current
  return tracked ?? electronNormal ?? current
}

/** Matches a saved display: by id, then by size+scale signature, else null. */
export function matchDisplay(saved: Pick<MainWindowState, 'displayId' | 'display'>, displays: readonly DisplayInfo[]): DisplayInfo | null {
  const byId = saved.displayId != null ? displays.find((d) => d.id === saved.displayId) : undefined
  if (byId) return byId
  const sig = saved.display
  if (sig) {
    const bySig = displays.filter((d) => d.size.w === sig.w && d.size.h === sig.h && d.scale === sig.scale)
    if (bySig.length === 1) return bySig[0]!
  }
  return null
}

const centred = (size: { width: number; height: number }, wa: Rect): Rect => {
  const width = Math.min(size.width, wa.width)
  const height = Math.min(size.height, wa.height)
  return { x: wa.x + Math.round((wa.width - width) / 2), y: wa.y + Math.round((wa.height - height) / 2), width, height }
}

/** Moves/shrinks `b` into `wa` without going below the editor minimum; `fits` is false when the minimum does not fit. */
export function fitInto(b: Rect, wa: Rect): { bounds: Rect; fits: boolean } {
  const fits = wa.width >= EDITOR_MIN.width && wa.height >= EDITOR_MIN.height
  const width = Math.min(Math.max(b.width, EDITOR_MIN.width), Math.max(wa.width, 1))
  const height = Math.min(Math.max(b.height, EDITOR_MIN.height), Math.max(wa.height, 1))
  return {
    bounds: { x: Math.min(Math.max(b.x, wa.x), wa.x + wa.width - width), y: Math.min(Math.max(b.y, wa.y), wa.y + wa.height - height), width, height },
    fits
  }
}

/**
 * How the editor window opens. `isNewProfile`: no `window-state.json` and no settings exist (a fresh install or profile),
 * which opens fullscreen once (req 23). An upgrading install is not new: it opens as before and starts recording.
 * An explicit startup option (fullscreen / maximized / windowed) beats "last" and the first-run rule.
 */
export function startupPlan(state: WindowState, startup: StartupMode, displays: readonly DisplayInfo[], isNewProfile: boolean, restoreFullscreen = false): StartupPlan {
  const primary = displays.find((d) => d.primary) ?? displays[0]
  if (!primary) return { bounds: { x: 0, y: 0, ...EDITOR_DEFAULT }, maximize: false, fullscreen: startup === 'fullscreen' }
  const saved = state.main
  const target = (saved && matchDisplay(saved, displays)) ?? primary
  // Windowed bounds: the saved normal bounds when valid (fitted to the display they belong to), else the default, centred.
  let bounds = centred(EDITOR_DEFAULT, primary.workArea)
  let fits = primary.workArea.width >= EDITOR_MIN.width && primary.workArea.height >= EDITOR_MIN.height
  if (saved) {
    const f = fitInto(saved.normalBounds, target.workArea)
    bounds = f.bounds
    fits = f.fits
  } else {
    const f = fitInto(bounds, primary.workArea)
    bounds = f.bounds
  }
  const firstRun = isNewProfile && !state.firstRunDone
  let mode: 'fullscreen' | 'maximized' | 'windowed'
  if (startup !== 'last') mode = startup
  // Taskbar-safe: the app never opens fullscreen on its own. First run maximizes (inside the work area); a fullscreen the
  // user left is restored only with "Restore fullscreen on start" (default off), otherwise it opens maximized.
  else if (firstRun) mode = 'maximized'
  else if (saved) mode = saved.fullscreen ? (restoreFullscreen ? 'fullscreen' : 'maximized') : saved.maximized ? 'maximized' : 'windowed'
  else mode = 'windowed'
  // A display too small for the minimum window: maximize (the window cannot be smaller than the work area anyway).
  return { bounds, maximize: mode === 'maximized' || (mode === 'windowed' && !fits), fullscreen: mode === 'fullscreen' }
}
