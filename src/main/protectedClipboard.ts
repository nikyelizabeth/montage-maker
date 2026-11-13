/**
 * Clipboard handling for content copied from protected projects/media (SEC item 8).
 * Clears after a timeout (default 60 s) and on lock; optional block of all protected copy-out;
 * marks Windows clipboard history / cloud clipboard to exclude the content when possible.
 */

export const DEFAULT_PROTECTED_CLIPBOARD_CLEAR_MS = 60_000

/** Electron clipboard, loaded only when a real write/clear runs (keeps unit tests electron-free). */
function electronClipboard(): {
  writeText(t: string): void
  readText(): string
  clear(): void
  writeBuffer(format: string, buffer: Buffer): void
} {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('electron').clipboard
}

export interface ProtectedClipboardPrefs {
  /** Clear protected copies after this many ms; 0 = clear only on lock. */
  clearAfterMs: number
  /** When true, refuse copying out of protected projects/media entirely. */
  blockCopy: boolean
}

export const DEFAULT_PROTECTED_CLIPBOARD_PREFS: ProtectedClipboardPrefs = {
  clearAfterMs: DEFAULT_PROTECTED_CLIPBOARD_CLEAR_MS,
  blockCopy: false
}

export function normalizeProtectedClipboardPrefs(raw: unknown): ProtectedClipboardPrefs {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const ms = typeof o.clearAfterMs === 'number' && Number.isFinite(o.clearAfterMs) ? Math.max(0, Math.min(30 * 60_000, Math.round(o.clearAfterMs))) : DEFAULT_PROTECTED_CLIPBOARD_CLEAR_MS
  return { clearAfterMs: ms, blockCopy: o.blockCopy === true }
}

export interface ProtectedClipboardDeps {
  writeText?: (text: string) => void
  readText?: () => string
  clear?: () => void
  /** Windows: mark content excluded from clipboard history / cloud clipboard. */
  markExcluded?: () => void
  now?: () => number
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout> | number
  clearTimer?: (t: ReturnType<typeof setTimeout> | number) => void
}

let timer: ReturnType<typeof setTimeout> | number | null = null
let pending: string | null = null
let prefs: ProtectedClipboardPrefs = { ...DEFAULT_PROTECTED_CLIPBOARD_PREFS }

const realMarkExcluded = (): void => {
  try {
    const clipboard = electronClipboard()
    // Chromium / Electron on Windows: empty Exclude… format + CanIncludeInClipboardHistory = 0.
    clipboard.writeBuffer('ExcludeClipboardContentFromMonitorProcessing', Buffer.alloc(0))
    clipboard.writeBuffer('CanIncludeInClipboardHistory', Buffer.from([0]))
  } catch {
    // Format unsupported on this platform/build — text still written.
  }
}

export function setProtectedClipboardPrefs(next: ProtectedClipboardPrefs): void {
  prefs = normalizeProtectedClipboardPrefs(next)
}

export function getProtectedClipboardPrefs(): ProtectedClipboardPrefs {
  return { ...prefs }
}

/** Call on app lock / profile switch / quit: drop any protected clipboard text we still own. */
export function clearProtectedClipboard(deps: ProtectedClipboardDeps = {}): void {
  if (timer) (deps.clearTimer ?? clearTimeout)(timer)
  timer = null
  const mine = pending
  pending = null
  if (mine == null) return
  try {
    const now = (deps.readText ?? ((): string => electronClipboard().readText()))()
    if (now === mine) (deps.clear ?? ((): void => electronClipboard().clear()))()
  } catch {
    /* clipboard unavailable */
  }
}

/**
 * Writes protected content to the clipboard (or refuses when blockCopy is on).
 * Marks Windows history exclusion, then schedules a clear.
 */
export function writeProtectedClipboard(text: string, deps: ProtectedClipboardDeps = {}): { ok: true } | { ok: false; reason: 'blocked' | 'empty' } {
  if (typeof text !== 'string' || !text) return { ok: false, reason: 'empty' }
  if (prefs.blockCopy) return { ok: false, reason: 'blocked' }
  clearProtectedClipboard(deps)
  try {
    ;(deps.markExcluded ?? realMarkExcluded)()
    ;(deps.writeText ?? ((t: string): void => electronClipboard().writeText(t)))(text)
  } catch {
    return { ok: false, reason: 'empty' }
  }
  pending = text
  const ms = prefs.clearAfterMs
  if (ms > 0) {
    timer = (deps.setTimer ?? setTimeout)(() => {
      timer = null
      clearProtectedClipboard(deps)
    }, ms)
    ;(timer as { unref?: () => void }).unref?.()
  }
  return { ok: true }
}
