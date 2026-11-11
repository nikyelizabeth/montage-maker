/**
 * Per-profile sticky Browser download / Extract & Convert options (UiPrefs.browserDownload).
 * Views call these helpers instead of window.api directly (UI-layers boundary).
 */
import {
  DEFAULT_BROWSER_DOWNLOAD,
  FORMAT_CHOICES,
  readMemory,
  resolvedBrowserDownload,
  type BrowserDownloadPrefs
} from '../../../shared/extract'

const MEMORY_KEY = 'mm.extractFormat'

export async function loadBrowserDownloadPrefs(): Promise<BrowserDownloadPrefs> {
  try {
    const s = await window.api.getSettings()
    let prefs = resolvedBrowserDownload(s?.ui.browserDownload)
    // One-time migrate of the old renderer-only format memory into the profile prefs.
    if (prefs.format === undefined) {
      try {
        const raw = window.localStorage.getItem(MEMORY_KEY)
        if (raw) {
          const mem = readMemory(raw, FORMAT_CHOICES)
          prefs = { ...prefs, format: mem.format, quality: mem.quality, maxSize: mem.maxSize }
        }
      } catch {
        /* leave defaults */
      }
    }
    return prefs
  } catch {
    return { ...DEFAULT_BROWSER_DOWNLOAD }
  }
}

export async function saveBrowserDownloadPrefs(prefs: BrowserDownloadPrefs): Promise<void> {
  try {
    const s = await window.api.getSettings()
    if (!s) return
    await window.api.setSettings({ ...s, ui: { ...s.ui, browserDownload: prefs } })
    try {
      window.localStorage.removeItem(MEMORY_KEY)
    } catch {
      /* optional cleanup */
    }
  } catch {
    /* not remembered */
  }
}
