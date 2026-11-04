import { useEffect, useRef, useSyncExternalStore } from 'react'
import { noteRecent, pickKind, type InspectorKind, type KindSignals } from '../../../shared/inspector'
import * as project from './project'
import { useSelection } from './selection'
import { useLayerSelection } from './layers'
import { useMusicSelection } from './music'
import { useBgAreaActive } from './backgrounds'

/**
 * What the Inspector shows (UI-7d). The editor derives it from the selections that already exist (timeline clips, a text
 * or overlay, a music clip, a background layer, scenes) plus two it did not have: a panel picked in the preview and
 * library items picked in the Library. A pop-out Inspector receives the result through the shared UI state.
 */
let kind: InspectorKind = 'none'
const subs = new Set<() => void>()
export function setInspectorKind(k: InspectorKind): void {
  if (k === kind) return
  kind = k
  subs.forEach((f) => f())
}
export const getInspectorKind = (): InspectorKind => kind
export function useInspectorKindValue(): InspectorKind {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    () => kind
  )
}

// Signals the editor did not have a store for.
const flags = { panel: false, library: 0 }
const flagSubs = new Set<() => void>()
let flagSnap = { ...flags }
function flagEmit(): void {
  flagSnap = { ...flags }
  flagSubs.forEach((f) => f())
}
/** A panel was picked in the Preview (its settings are shown). */
export function focusPanel(on = true): void {
  if (flags.panel === on) return
  flags.panel = on
  flagEmit()
}
/** The number of Library items selected. */
export function setLibraryCount(n: number): void {
  if (flags.library === n) return
  flags.library = n
  flagEmit()
}
const useFlags = (): { panel: boolean; library: number } =>
  useSyncExternalStore(
    (f) => {
      flagSubs.add(f)
      return () => void flagSubs.delete(f)
    },
    () => flagSnap
  )

/** Editor only: derives the kind from every selection and publishes it. Call once, where scenes are known. */
export function useDeriveInspectorKind(scenes: number): InspectorKind {
  const clips = useSelection().keys.size
  const layer = useLayerSelection()
  const music = useMusicSelection()
  const bg = useBgAreaActive()
  const f = useFlags()
  const st = project.useProjectState()
  const arr = st.project.arrangement
  const text = !!layer && !!arr.texts?.some((t) => t.id === layer)
  const overlay = !!layer && !text && !!arr.layers?.some((l) => l.id === layer)
  const active: KindSignals = { clip: clips > 0, audio: !!music, text, overlay, background: bg, panel: f.panel, scene: scenes > 0, library: f.library > 0 }
  const prev = useRef<KindSignals>({})
  const recent = useRef<InspectorKind[]>([])
  recent.current = noteRecent(recent.current, prev.current, active)
  prev.current = active
  const k = pickKind(active, recent.current)
  // Panel and Library are not cleared by anything else, so picking another thing ends them.
  useEffect(() => {
    if (k !== 'panel' && f.panel) focusPanel(false)
    if (k !== 'library' && f.library > 0) setLibraryCount(0)
  })
  useEffect(() => setInspectorKind(k), [k])
  return k
}
