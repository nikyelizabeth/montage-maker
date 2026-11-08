/** Music Studio view mode: which existing panels are shown. View state only (local storage), never saved in the project. */
export type MusicViewMode = 'arrange' | 'mix' | 'edit'
export const MUSIC_VIEW_MODES: MusicViewMode[] = ['arrange', 'mix', 'edit']
export const MUSIC_VIEW_KEY = 'mm.music.viewMode'

export type MusicPanels = { arrangement: boolean; lower: boolean; mixer: boolean }

/** Arrange = everything (the default layout), Mix = the mixer alone, Edit = arrangement with the lower editor panel. */
export function panelsFor(mode: MusicViewMode): MusicPanels {
  if (mode === 'mix') return { arrangement: false, lower: false, mixer: true }
  if (mode === 'edit') return { arrangement: true, lower: true, mixer: false }
  return { arrangement: true, lower: true, mixer: true }
}

export function parseViewMode(v: unknown): MusicViewMode {
  return v === 'mix' || v === 'edit' ? v : 'arrange'
}
