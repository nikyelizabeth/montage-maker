/**
 * Appearance in the main process (UI-1): sets the native theme (dialogs, menus, scrollbars) and recolours every open window
 * (background, title-bar overlay) when the choice or Windows' own setting changes, with no restart. Tells every window.
 */
import { nativeTheme } from 'electron'
import { effectiveAppearance, windowColors, type Appearance } from '../shared/appearance'
import { getAppearance, nativeThemeSource, resolvedNow, setCurrentAppearance } from './appearanceState'
import { broadcast, registry } from './ipcGuard'

/** Title-bar colours for the current theme, for a window's overlay (zoom changes pass the height with them). */
export function overlayColors(): { color: string; symbolColor: string } {
  const c = windowColors(resolvedNow())
  return { color: c.overlay, symbolColor: c.symbol }
}

/** Recolours open windows to the current theme. A window without a title-bar overlay ignores the overlay call. */
export function refreshWindows(): void {
  const c = windowColors(resolvedNow())
  for (const w of registry.windows()) {
    if (w.isDestroyed()) continue
    try {
      w.setBackgroundColor(c.background)
    } catch {
      /* a window that is closing */
    }
    if (process.platform === 'win32') {
      try {
        w.setTitleBarOverlay({ color: c.overlay, symbolColor: c.symbol })
      } catch {
        /* native frame: no overlay */
      }
    }
  }
}

/**
 * Applies the appearance sent by the editor. `readable` is false while locked or in a decoy session: then the neutral
 * default is used whatever was sent, so a locked profile's choice never shows.
 */
export function applyAppearance(raw: unknown, readable: boolean): Appearance {
  const a = effectiveAppearance(raw, readable)
  setCurrentAppearance(a)
  nativeTheme.themeSource = nativeThemeSource(a.theme)
  refreshWindows()
  broadcast('appearance:changed', a)
  return a
}

export function initAppearance(): void {
  nativeTheme.themeSource = nativeThemeSource(getAppearance().theme)
  nativeTheme.on('updated', () => refreshWindows())
}
