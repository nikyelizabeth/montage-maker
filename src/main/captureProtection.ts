/**
 * Screen-capture protection (SEC-hardening-c cp2). Windows: BrowserWindow.setContentProtection sets
 * WDA_EXCLUDEFROMCAPTURE (Windows 10 2004+), so screenshots, recorders and screen sharing show a black window.
 * Electron-free on purpose: windows are passed in, so the decision and the bookkeeping are unit-tested.
 *
 * Default ON for the lock screen and the Security settings; optional for any window while a protected area is unlocked.
 * The in-app harness forces it off (test hooks only) so screenshots keep working.
 */
import { testHooksOn } from '../shared/testHooks'

export interface CaptureInputs {
  /** The harness override (test hooks, unpackaged only): protection is never applied. */
  forcedOff: boolean
  /** Option: hide the lock screen and Security settings (missing = true). */
  hideFromCapture: boolean
  /** Option: also hide everything while a protected area is unlocked (missing = false). */
  hideProtectedFromCapture: boolean
  /** The lock screen is showing. */
  locked: boolean
  /** The Security settings are open (reported by the editor window). */
  securitySurfaceOpen: boolean
  /** At least one protected area or protected project is unlocked. */
  protectedUnlocked: boolean
}

export function shouldHideFromCapture(i: CaptureInputs): boolean {
  if (i.forcedOff) return false
  if (i.hideFromCapture && (i.locked || i.securitySurfaceOpen)) return true
  return i.hideProtectedFromCapture && i.protectedUnlocked
}

/**
 * The in-app harness (unpackaged + MM_TEST_HOOKS=1 + isolated data, see shared/testHooks.ts) never applies protection, so its
 * screenshots work. A packaged build can never be forced off by the environment.
 */
export const captureForcedOff = (env: Record<string, string | undefined>, isPackaged: boolean): boolean => testHooksOn(env, isPackaged)

export interface ProtectableWindow {
  isDestroyed(): boolean
  setContentProtection(enable: boolean): void
}

let current = false

/** Whether new windows start protected (read by the window factory). */
export const captureHidden = (): boolean => current

/** Applies to one window (new windows call this right after creation). Never throws. */
export function applyToWindow(w: ProtectableWindow): void {
  try {
    if (!w.isDestroyed()) w.setContentProtection(current)
  } catch {
    /* an unsupported platform leaves the window unprotected */
  }
}

/** Sets the app-wide state and re-applies it to every window when it changed. Returns whether it changed. */
export function setCaptureHidden(next: boolean, windows: Iterable<ProtectableWindow>): boolean {
  if (next === current) return false
  current = next
  for (const w of windows) applyToWindow(w)
  return true
}

/** Test hook. */
export const resetCaptureProtection = (): void => {
  current = false
}
