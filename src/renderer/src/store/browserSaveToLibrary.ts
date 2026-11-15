/**
 * REACH-09: one-shot "force Library destination" flag for Save to Library chrome/commands.
 * Kept out of BrowserView so PageMedia can read it without a circular import.
 */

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
