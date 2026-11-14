/**
 * Session view preference for Music UX-3 level. Not project data and not a profile write yet
 * (profile/studio persistence needs UiPrefs outside this lane's Owns).
 */
import { useSyncExternalStore } from 'react'
import {
  MUSIC_UX_LEVEL_DEFAULT,
  parseMusicUxLevel,
  type MusicUxLevel
} from './musicUxLevels'

const KEY = 'mm.music.uxLevel'

let level: MusicUxLevel = load()
const listeners = new Set<() => void>()

function load(): MusicUxLevel {
  try {
    if (typeof sessionStorage === 'undefined') return MUSIC_UX_LEVEL_DEFAULT
    return parseMusicUxLevel(sessionStorage.getItem(KEY), MUSIC_UX_LEVEL_DEFAULT)
  } catch {
    return MUSIC_UX_LEVEL_DEFAULT
  }
}

function persist(next: MusicUxLevel): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(KEY, next)
  } catch {
    /* view preference only; ignore quota / private mode */
  }
}

export function getMusicUxLevel(): MusicUxLevel {
  return level
}

/** Sets the Music Studio UX level. Does not change project content or recording state. */
export function setMusicUxLevel(next: MusicUxLevel): void {
  const parsed = parseMusicUxLevel(next, level)
  if (parsed === level) return
  level = parsed
  persist(level)
  listeners.forEach((l) => l())
}

export function useMusicUxLevel(): MusicUxLevel {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    getMusicUxLevel,
    () => MUSIC_UX_LEVEL_DEFAULT
  )
}
