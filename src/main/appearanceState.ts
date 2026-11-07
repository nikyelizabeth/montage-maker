/**
 * The appearance the main process uses for native parts (UI-1): the native theme, window backgrounds and the title-bar overlay.
 * State only (no window registry), so `ipcGuard.ts` can read it when it creates a window.
 * Never holds a locked profile's choice: while locked or in a decoy session it is the neutral default.
 */
import { nativeTheme } from 'electron'
import { DEFAULT_APPEARANCE, nativeThemeSource, resolveSkin, windowColors, type Appearance, type ThemeSkin } from '../shared/appearance'

export { nativeThemeSource }

let current: Appearance = { ...DEFAULT_APPEARANCE }

export const getAppearance = (): Appearance => current
export const setCurrentAppearance = (a: Appearance): void => {
  current = a
}

/** The theme the native parts show now ("Follow system" asks Windows through `nativeTheme`). */
export function resolvedNow(): ThemeSkin {
  return resolveSkin(current.theme, nativeTheme.shouldUseDarkColors)
}

export const windowBackground = (): string => windowColors(resolvedNow()).background
