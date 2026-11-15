/**
 * REACH-09: one-shot "force Library destination" flag for Save to Library chrome/commands.
 * Kept out of BrowserView so PageMedia can read it without a circular import.
 */

import { useEffect, useState } from 'react'

let pendingForceLibrary = false

/** Mark the next Media open as Save to Library (Library destination on). */
export function markBrowserForceLibrary(): void {
  pendingForceLibrary = true
}

/** PageMedia consumes the one-shot flag. */
export function takeBrowserForceLibrary(): boolean {
  const v = pendingForceLibrary
  pendingForceLibrary = false
  return v
}

/**
 * True when there is no Library yet (tooltip on Save to Library).
 * Guaranteed optional: lock/unit tests that omit `api.library` stay quiet — never call useLibrary()/wire().
 * Lives in the store so BrowserView does not grow a view-layer IPC hit (ui-layers ratchet).
 */
export function useLibraryMissing(): boolean {
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    const libApi = window.api?.library
    if (!libApi?.snapshot || typeof libApi.onChanged !== 'function') return
    let alive = true
    const read = (): void => {
      void libApi
        .snapshot()
        .then((s: { exists?: boolean } | null) => {
          if (alive) setMissing(!s?.exists)
        })
        .catch(() => {
          if (alive) setMissing(true)
        })
    }
    read()
    const off = libApi.onChanged(read)
    return () => {
      alive = false
      if (typeof off === 'function') off()
    }
  }, [])
  return missing
}
