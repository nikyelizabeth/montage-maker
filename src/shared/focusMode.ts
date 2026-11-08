/**
 * Focus mode (SE-7): one key hides every side and lower region so the preview and timeline fill the window; pressing it again
 * restores the exact layout that was there. Pure: the caller keeps the returned `saved` snapshot (view state, never in the project).
 */

export interface RegionsHidden {
  left: boolean
  right: boolean
  bottom: boolean
}

export interface FocusSnapshot {
  hidden: RegionsHidden
  mixerOpen: boolean
}

export interface FocusState {
  hidden: RegionsHidden
  mixerOpen: boolean
  /** Non-null while focus mode is on: what to restore. */
  saved: FocusSnapshot | null
}

const ALL_HIDDEN: RegionsHidden = { left: true, right: true, bottom: true }

/**
 * Toggles focus mode. Entering stores the current layout and hides everything; leaving restores the stored layout.
 * If the person already hid everything by hand, entering still stores that state, so leaving gives it back unchanged.
 */
export function toggleFocus(cur: FocusState): FocusState {
  if (cur.saved) return { hidden: { ...cur.saved.hidden }, mixerOpen: cur.saved.mixerOpen, saved: null }
  return { hidden: { ...ALL_HIDDEN }, mixerOpen: false, saved: { hidden: { ...cur.hidden }, mixerOpen: cur.mixerOpen } }
}
