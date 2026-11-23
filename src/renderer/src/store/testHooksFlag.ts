/**
 * Calls `cb` once if main reports test hooks on (unpackaged + MM_TEST_HOOKS=1 + isolated data). Never calls it in normal
 * or packaged runs, or in a window without the preload bridge. Views use this instead of reading the bridge themselves.
 */
export function whenTestHooks(cb: () => void): void {
  if (typeof window === 'undefined') return
  try {
    void window.api?.flags?.()
      .then((f) => { if (f?.testHooks === true) cb() })
      .catch(() => { /* no flags bridge: hooks stay off */ })
  } catch {
    /* no preload bridge in this window */
  }
}
