import { useSyncExternalStore } from 'react'
import { suggestionKey, type CutDensity } from './cmWave1'

/**
 * Music Video assists (CM-1/2/7) view state: which overlays show, the suggestion density, the suggestions the user
 * dismissed and the one that is open. UI state for this window session only; nothing here is saved to the project, so
 * toggling an overlay or dismissing a suggestion never changes the project or its undo history.
 */
export interface AssistState {
  energy: boolean
  cuts: boolean
  coverage: boolean
  density: CutDensity
  /** `suggestionKey` of each dismissed suggestion. */
  dismissed: ReadonlySet<string>
  /** Time (seconds) of the suggestion whose card is open, or null. */
  open: number | null
}

let state: AssistState = { energy: true, cuts: true, coverage: true, density: 'low', dismissed: new Set(), open: null }
const listeners = new Set<() => void>()
const emit = (next: AssistState): void => {
  state = next
  listeners.forEach((l) => l())
}

export const getAssists = (): AssistState => state
export const useAssists = (): AssistState =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => state
  )

export function setAssists(patch: Partial<Omit<AssistState, 'dismissed'>>): void {
  emit({ ...state, ...patch })
}

/** Hides one suggestion for the rest of the session (Esc / Dismiss) and closes its card. */
export function dismissSuggestion(t: number): void {
  const dismissed = new Set(state.dismissed)
  dismissed.add(suggestionKey(t))
  emit({ ...state, dismissed, open: state.open !== null && suggestionKey(state.open) === suggestionKey(t) ? null : state.open })
}

/** Shows every dismissed suggestion again. */
export function restoreSuggestions(): void {
  emit({ ...state, dismissed: new Set(), open: null })
}
