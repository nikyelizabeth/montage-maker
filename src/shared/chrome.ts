/**
 * Window chrome (UI plan 2.2 and 15 items 1 and 5). Pure: no Electron import, so it is unit-tested.
 * `createAppWindow` merges `chromeOptions()` into the BrowserWindow options for every editor and pop-out window.
 */
import { windowColors, type WindowTheme } from './appearance'

export type ChromePlatform = 'win32' | 'darwin' | 'linux' | (string & {})
export type ChromeRole = 'editor' | 'workspace' | 'monitor' | 'player' | 'pictureOutput' | 'worker'
/** `MM_CHROME`: `native` forces the OS frame, `integrated` forces the in-window title bar. Anything else = automatic. */
export type ChromeMode = 'native' | 'integrated' | 'auto'

/** Height (DIP at zoom 1) of the editor title bar: header row 1 (brand and menus). Row 2 sits below the caption buttons. */
export const CHROME_H = 28
/** Height of the slim title strip of pop-out and Browser windows (their `.view-head`). */
export const STRIP_H = 32

export const parseChromeMode = (v: unknown): ChromeMode => (v === 'native' || v === 'integrated' ? v : 'auto')

export interface ChromeOptions {
  titleBarStyle?: 'hidden'
  titleBarOverlay?: { color: string; symbolColor: string; height: number }
}

/** True when this platform/mode draws its own title bar (the renderer then reserves room for the caption buttons). */
export function isIntegrated(platform: ChromePlatform, role: ChromeRole, mode: ChromeMode = 'auto'): boolean {
  if (role !== 'editor' && role !== 'workspace') return false
  if (mode === 'native') return false
  if (platform === 'win32') return true
  // Linux: only when asked for (not detectable reliably); macOS gets its own treatment with the native menu (H4b).
  return platform === 'linux' && mode === 'integrated'
}

/** Overlay height in DIP for a window whose content is zoomed: the header scales with the zoom, the overlay does not. */
export function overlayHeight(base: number, zoom: number): number {
  const z = Number.isFinite(zoom) ? Math.min(3, Math.max(0.5, zoom)) : 1
  return Math.round(base * z)
}

export function chromeOptions(role: ChromeRole, platform: ChromePlatform, mode: ChromeMode = 'auto', zoom = 1, theme: WindowTheme = 'dark'): ChromeOptions {
  if (!isIntegrated(platform, role, mode)) return {}
  const base = role === 'editor' ? CHROME_H : STRIP_H
  const c = windowColors(theme)
  return { titleBarStyle: 'hidden', titleBarOverlay: { color: c.overlay, symbolColor: c.symbol, height: overlayHeight(base, zoom) } }
}

/** What the editor window tells its renderer about the window (channel `window:state`; booleans only). */
export interface WindowState {
  fullscreen: boolean
  maximized: boolean
  focused: boolean
}

/** Static facts the renderer reads once (`window:info`). `channel` is the build channel, never inferred in the UI. */
export interface WindowInfo extends WindowState {
  channel: 'stable' | 'dev'
  platform: string
  integrated: boolean
}
