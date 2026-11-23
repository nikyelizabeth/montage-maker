import type { LibraryConformPreview } from '../../../shared/ingest/conform'

/** Conform to originals: thin renderer-side calls to the main process (the folder is always chosen there, never passed in). */
export const libraryConform = {
  /** Asks for a folder of originals and plans; null when the folder dialog is cancelled. Changes nothing. */
  preview: (ids: string[]): Promise<LibraryConformPreview | null> => window.api.library.conformPreview(ids),
  apply: (token: number): Promise<{ changed: number }> => window.api.library.conformApply(token),
  undo: (): Promise<boolean> => window.api.library.conformUndo()
}
