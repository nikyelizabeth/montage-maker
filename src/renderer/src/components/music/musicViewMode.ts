import { useSyncExternalStore } from 'react'

/** Music Studio view mode: which existing panels are shown. View state only (local storage), never saved in the project. */
export type MusicViewMode = 'arrange' | 'mix' | 'edit'
export const MUSIC_VIEW_MODES: MusicViewMode[] = ['arrange', 'mix', 'edit']
export const MUSIC_VIEW_KEY = 'mm.music.viewMode'

/**
 * Visible tab labels. F10: the piano-roll / clip view is "Editor" (not "Edit") so it does not collide with the Edit menu.
 * Pro Tools mapping: Edit window → Editor (primary) / Arrange (full workspace); Mix window → Mix.
 */
export const MUSIC_VIEW_LABELS: Record<MusicViewMode, string> = {
  arrange: 'Arrange',
  mix: 'Mix',
  edit: 'Editor'
}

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

/**
 * Toggle between Editor and Mix (Pro Tools Ctrl+= class). From Mix → Editor; from Editor or Arrange → Mix.
 * Same tracks; view state only.
 */
export function toggleEditMix(mode: MusicViewMode = getMusicViewMode()): MusicViewMode {
  const next: MusicViewMode = mode === 'mix' ? 'edit' : 'mix'
  setMusicViewMode(next)
  return next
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
