/**
 * Edit undo/redo history metadata (E7). Session-only: never saved with the project.
 * Shared so the editor, pop-out replicas and menus agree on the shape.
 */

export type HistoryStudio = 'video' | 'music' | 'combined'

/** Where a named step touched the project — restored after a jump. */
export interface HistoryLocation {
  studio?: HistoryStudio
  sceneId?: string
  /** Music arrangement track ids. */
  trackIds?: string[]
  /** Music clip ids. */
  clipIds?: string[]
  /** Video timeline clip keys (`scene/panel/clip`). */
  clipKeys?: string[]
}

export interface HistoryStepInfo {
  id: number
  label: string
  at: number
  location?: HistoryLocation
}

/** Undo tip is `undo.at(-1)`; next redo is `redo.at(-1)`. */
export interface HistorySnapshot {
  undo: HistoryStepInfo[]
  redo: HistoryStepInfo[]
}

export const HISTORY_MENU_LIMIT = 15
