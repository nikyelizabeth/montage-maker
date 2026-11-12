/**
 * "App overlay open" counter (model layer). The Browser page is a native view that always paints above the app's DOM, so any
 * app panel/dialog/menu drawn in the DOM over the Browser page must make the page step aside while it is open.
 * One shared mechanism: a panel or Popup calls `useAppOverlay()` / `acquireAppOverlay()` while it is mounted (or
 * `useAppOverlay(open)`); the Browser view reads `useAppOverlayOpen()`, parks a still of the page, and hides the native
 * view until the count returns to zero. Menus use the same DOM path as every other page (no chrome-overlay BrowserWindow).
 */
import { useEffect, useSyncExternalStore } from 'react'

let count = 0
const listeners = new Set<() => void>()

function emit(): void {
  for (const l of [...listeners]) l()
}

/** Registers one open overlay; returns the release function (idempotent). */
export function acquireAppOverlay(): () => void {
  let released = false
  count += 1
  emit()
  return () => {
    if (released) return
    released = true
    count = Math.max(0, count - 1)
    emit()
  }
}

export function appOverlayCount(): number {
  return count
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** True while at least one app overlay is open. */
export function useAppOverlayOpen(): boolean {
  return useSyncExternalStore(subscribe, () => count > 0, () => false)
}

/** Mark an app panel/dialog/menu as open for as long as it is mounted (or while `open` is true). */
export function useAppOverlay(open = true): void {
  useEffect(() => {
    if (!open) return
    return acquireAppOverlay()
  }, [open])
}
