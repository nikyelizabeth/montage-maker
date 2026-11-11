/** localStorage key prefix for Preferences category open/closed (view pref only). Catalogue: report + DESIGN-DECISIONS (ARCHITECTURE-UI row pending manager). */
export const PREFS_SECTION_MEMORY_PREFIX = 'mm.prefsSection.'

/** Last open/closed choice for a Preferences category, or undefined when never toggled. */
export function rememberedPrefsSection(id: string): boolean | undefined {
  try {
    const v = localStorage.getItem(PREFS_SECTION_MEMORY_PREFIX + id)
    return v === '1' ? true : v === '0' ? false : undefined
  } catch {
    return undefined
  }
}

export function rememberPrefsSection(id: string, open: boolean): void {
  try {
    localStorage.setItem(PREFS_SECTION_MEMORY_PREFIX + id, open ? '1' : '0')
  } catch {
    /* storage unavailable: choice lasts for this session only */
  }
}
