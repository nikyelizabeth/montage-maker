import { useSyncExternalStore } from 'react'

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

/** The current mode is shared by the studio bar (page tabs) and the workspace: a tiny store, persisted as view state only. */
let current: MusicViewMode | null = null
const listeners = new Set<() => void>()
export function getMusicViewMode(): MusicViewMode {
  if (current === null) {
    try {
      current = parseViewMode(localStorage.getItem(MUSIC_VIEW_KEY))
    } catch {
      current = 'arrange'
    }
  }
  return current
}
export function setMusicViewMode(m: MusicViewMode): void {
  if (m === current) return
  current = m
  try {
    localStorage.setItem(MUSIC_VIEW_KEY, m)
  } catch {
    /* view state only */
  }
  listeners.forEach((l) => l())
}
export function useMusicViewMode(): MusicViewMode {
  return useSyncExternalStore(subscribeMusicViewMode, getMusicViewMode)
}
export function subscribeMusicViewMode(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
