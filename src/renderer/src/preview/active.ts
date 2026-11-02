import { useEffect, useState, useSyncExternalStore } from 'react'
import type { PreviewEngine, PreviewState } from './engine'

/** The preview on screen, so the timeline can show its playhead and seek it. */
let active: PreviewEngine | null = null
const listeners = new Set<() => void>()

export function setActivePreview(e: PreviewEngine | null): void {
  if (active === e) return
  active = e
  ;(window as unknown as { __mmPreview?: PreviewEngine | null }).__mmPreview = e
  for (const l of listeners) l()
}

/** Calls `fn` whenever the active preview changes; returns the unsubscribe. */
export function onActivePreview(fn: (e: PreviewEngine | null) => void): () => void {
  const l = (): void => fn(active)
  listeners.add(l)
  return () => listeners.delete(l)
}

export function activePreview(): PreviewEngine | null {
  return active
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useActivePreview(): PreviewEngine | null {
  return useSyncExternalStore(subscribe, activePreview)
}

/** The active preview's state (time updates about ten times a second). */
export function usePreviewState(): PreviewState | null {
  const engine = useActivePreview()
  const [st, setSt] = useState<PreviewState | null>(null)
  useEffect(() => {
    if (!engine) {
      setSt(null)
      return
    }
    return engine.subscribe(setSt)
  }, [engine])
  return st
}
