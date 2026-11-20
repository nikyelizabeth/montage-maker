/**
 * Session UI for video picture scopes (COLOUR-C2). Display-only — not project/undo state.
 * Pause-during-playback preference is remembered per profile via localStorage.
 */
import { useSyncExternalStore } from 'react'
import * as store from './project'

const PAUSE_KEY = 'mm.videoScopes.pauseOnPlay'

let open = false
let pauseOnPlay = true
try {
  const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(PAUSE_KEY) : null
  if (raw === '0') pauseOnPlay = false
  if (raw === '1') pauseOnPlay = true
} catch {
  /* ignore */
}

const listeners = new Set<() => void>()

function emit(): void {
  for (const l of listeners) l()
}

export function setVideoScopesOpen(v: boolean): void {
  if (v === open) return
  open = v
  emit()
}

export function isVideoScopesOpen(): boolean {
  return open
}

export function toggleVideoScopesOpen(): void {
  setVideoScopesOpen(!open)
}

export function useVideoScopesOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => open
  )
}

export function setVideoScopesPauseOnPlay(v: boolean): void {
  if (v === pauseOnPlay) return
  pauseOnPlay = v
  try {
    localStorage.setItem(PAUSE_KEY, v ? '1' : '0')
  } catch {
    /* ignore */
  }
  emit()
}

export function videoScopesPauseOnPlay(): boolean {
  return pauseOnPlay
}

export function useVideoScopesPauseOnPlay(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => pauseOnPlay
  )
}

store.onLoad(() => setVideoScopesOpen(false))

if (typeof window !== 'undefined') {
  ;(window as unknown as { __mmVideoScopes?: unknown }).__mmVideoScopes = {
    open: () => setVideoScopesOpen(true),
    close: () => setVideoScopesOpen(false),
    toggle: () => toggleVideoScopesOpen(),
    isOpen: () => open,
    setPauseOnPlay: (v: boolean) => setVideoScopesPauseOnPlay(!!v),
    pauseOnPlay: () => pauseOnPlay
  }
}
