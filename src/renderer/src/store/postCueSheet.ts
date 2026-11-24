/** POST-delivery-wiring: the window's one call to main for the post cue sheet file (the view never touches `window.api`). */
export interface CueSheetSaveReply {
  ok?: boolean
  cancelled?: boolean
  error?: string
  file?: string
  /** True when the project is protected and the file was written encrypted (`.mmenc`). */
  sealed?: boolean
}

/** Asks main to save the file (save dialog; sealed for a protected project). Null: the call itself failed. */
export async function saveCueSheetFile(kind: 'csv' | 'txt', text: string, base: string): Promise<CueSheetSaveReply | null> {
  try {
    return (await window.api.audio.saveCueSheet(kind, text, base)) as CueSheetSaveReply
  } catch {
    return null
  }
}
