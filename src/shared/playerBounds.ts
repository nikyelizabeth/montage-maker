/**
 * Where the detached player window was (MP-3h). Pure: no Electron, no files. Only numbers and flags are stored, never anything
 * about the media item. The main process keeps this in `player-window.json` inside the profile's own data folder.
 */
import { matchDisplay, type DisplayInfo } from './windowState'
import { clampBounds, type Rect } from './workspace'

export const PLAYER_DEFAULT = { width: 900, height: 600 } as const
export const PLAYER_MIN = { width: 420, height: 300 } as const

export interface SavedPlayerBounds {
  /** Un-maximized, non-fullscreen bounds. */
  bounds: Rect
  maximized: boolean
  fullscreen: boolean
  displayId: number | null
  /** Size and scale of the display it was on: finds it again when its id changed. */
  display: { w: number; h: number; scale: number } | null
}

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const LIMIT = 100_000

/** Reads `player-window.json` defensively: corrupt or odd content gives null, never a throw. */
export function parsePlayerBounds(text: string): SavedPlayerBounds | null {
  let raw: unknown
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''))
  } catch {
    return null
  }
  const o = (raw ?? {}) as Record<string, unknown>
  const b = (o['bounds'] ?? {}) as Record<string, unknown>
  if (!finite(b['x']) || !finite(b['y']) || !finite(b['width']) || !finite(b['height'])) return null
  if (Math.abs(b['x']) > LIMIT || Math.abs(b['y']) > LIMIT || b['width'] < 1 || b['height'] < 1 || b['width'] > 20_000 || b['height'] > 20_000) return null
  const d = (o['display'] ?? {}) as Record<string, unknown>
  return {
    bounds: { x: Math.round(b['x']), y: Math.round(b['y']), width: Math.round(b['width']), height: Math.round(b['height']) },
    maximized: o['maximized'] === true,
    fullscreen: o['fullscreen'] === true,
    displayId: finite(o['displayId']) ? o['displayId'] : null,
    display: finite(d['w']) && finite(d['h']) && finite(d['scale']) && d['scale'] > 0 ? { w: d['w'], h: d['h'], scale: d['scale'] } : null
  }
}

export const serializePlayerBounds = (s: SavedPlayerBounds): string =>
  JSON.stringify({ version: 1, bounds: s.bounds, maximized: s.maximized, fullscreen: s.fullscreen, displayId: s.displayId, display: s.display }, null, 2)

export interface PlayerPlacement {
  bounds: Rect
  maximize: boolean
  fullscreen: boolean
}

/**
 * The window to open. With nothing (or nothing usable) saved: the default size beside the editor, as before. With a saved
 * state: the saved bounds, scaled when the display's scale factor changed, then clamped onto a work area, preferring the
 * saved display when it is still there. Never off-screen.
 */
export function restoreBounds(saved: SavedPlayerBounds | null, displays: readonly DisplayInfo[], editorArea: Rect): PlayerPlacement {
  const list = displays.map((d) => ({ id: d.id, workArea: d.workArea }))
  const fallback = (): PlayerPlacement => ({
    bounds: clampBounds({ x: editorArea.x + 120, y: editorArea.y + 100, ...PLAYER_DEFAULT }, list),
    maximize: false,
    fullscreen: false
  })
  if (!saved || !displays.length) return fallback()
  const home = matchDisplay(saved, displays)
  let b = saved.bounds
  if (home && saved.display && saved.display.scale !== home.scale) {
    const k = saved.display.scale / home.scale
    b = { x: b.x, y: b.y, width: Math.round(b.width * k), height: Math.round(b.height * k) }
  }
  if (home) {
    // The display exists (maybe under another id): keep the window on it; a moved display shifts the position with it.
    const inside = b.x < home.workArea.x + home.workArea.width && b.x + b.width > home.workArea.x && b.y < home.workArea.y + home.workArea.height && b.y + b.height > home.workArea.y
    if (!inside) b = { ...b, x: home.workArea.x + 40, y: home.workArea.y + 40 }
    const fitted = clampBounds(b, [{ id: home.id, workArea: home.workArea }])
    return { bounds: sized(fitted, home.workArea), maximize: saved.maximized, fullscreen: saved.fullscreen }
  }
  // The saved display is gone: open on the editor's display (like a first open) unless the bounds still sit on a live work area.
  const onAny = list.some((a) => b.x < a.workArea.x + a.workArea.width && b.x + b.width > a.workArea.x && b.y < a.workArea.y + a.workArea.height && b.y + b.height > a.workArea.y)
  if (onAny && saved.displayId == null && !saved.display) return { bounds: clampBounds(b, list), maximize: saved.maximized, fullscreen: saved.fullscreen }
  const near = sized({ x: editorArea.x + 120, y: editorArea.y + 100, width: b.width, height: b.height }, editorArea)
  return { bounds: near, maximize: saved.maximized, fullscreen: saved.fullscreen }
}

/** Keeps the window at least PLAYER_MIN and no bigger than the area. */
function sized(b: Rect, area: Rect): Rect {
  const width = Math.min(Math.max(b.width, PLAYER_MIN.width), area.width)
  const height = Math.min(Math.max(b.height, PLAYER_MIN.height), area.height)
  return { x: Math.min(Math.max(b.x, area.x), area.x + area.width - width), y: Math.min(Math.max(b.y, area.y), area.y + area.height - height), width, height }
}
