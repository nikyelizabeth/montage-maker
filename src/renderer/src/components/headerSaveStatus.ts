export type SaveStatus = 'saved' | 'unsaved' | 'saving'

export function projectSaveStatus(status: SaveStatus, filePath: string | null): { text: string; tip: string } {
  const text = status === 'saving' ? 'Saving…' : status === 'unsaved' ? 'Unsaved' : 'Saved'
  const tip =
    status === 'saving'
      ? 'Saving the project…'
      : status === 'unsaved'
        ? filePath
          ? 'Changes not saved to the file yet. Press Ctrl+S to save. A recovery copy is kept meanwhile.'
          : 'Not saved to a file yet. Press Ctrl+S to save. A recovery copy is kept meanwhile.'
        : 'All changes are saved to the project file.'
  return { text, tip }
}
