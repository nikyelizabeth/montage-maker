/**
 * Preferences jump-to-setting hand-off (view state only).
 * Callers queue a section (+ optional data-pref) before opening Preferences; the dialog
 * consumes it once on mount so only that category starts expanded and scrolls into view.
 * Open/closed is no longer remembered across opens (owner 2026-11-10: start collapsed).
 */

export type PrefsJump = { sectionId: string; pref?: string }

let pending: PrefsJump | null = null

/** Queue a one-shot jump applied the next time Preferences mounts. */
export function queuePrefsJump(sectionId: string, pref?: string): void {
  pending = pref ? { sectionId, pref } : { sectionId }
}

/** Take and clear the pending jump, or null when Preferences opened normally. */
export function consumePrefsJump(): PrefsJump | null {
  const j = pending
  pending = null
  return j
}

/** @deprecated Kept so old localStorage keys are identifiable; open/closed is no longer stored. */
export const PREFS_SECTION_MEMORY_PREFIX = 'mm.prefsSection.'
