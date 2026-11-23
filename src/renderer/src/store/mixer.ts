import { castDraft } from 'immer'
import { useSyncExternalStore } from 'react'
import { audioMix } from '../../../shared/montage/audio'
import { allRefs, refKey, type ClipRef } from '../../../shared/montage/edit'
import { cleanEq } from '../../../shared/montage/eq'
import { placeLayers } from '../../../shared/montage/layers'
import type { AudioMix, AudioTrack, Eq, PanelConfig, Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { selectLayer } from './layers'
import { placedMusic, selectMusic } from './music'
import * as store from './project'
import { setSelection } from './selection'

// ---------- Open / closed ----------

let open = false
const listeners = new Set<() => void>()

export function setMixerOpen(v: boolean): void {
  if (v === open) return
  open = v
  for (const l of listeners) l()
}

export function useMixerOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => open
  )
}

// ---------- Advanced bottom drawer (remembered between launches; separate from the full side panel) ----------

const DRAWER_KEY = 'mm.mixerDrawerOpen'
let drawer = ((): boolean => {
  try {
    return globalThis.localStorage?.getItem(DRAWER_KEY) === '1'
  } catch {
    return false
  }
})()
const drawerListeners = new Set<() => void>()

export function setMixerDrawerOpen(v: boolean): void {
  if (v === drawer) return
  drawer = v
  try {
    globalThis.localStorage?.setItem(DRAWER_KEY, v ? '1' : '0')
  } catch {
    /* storage unavailable: the state just isn't remembered */
  }
  for (const l of drawerListeners) l()
}

export function useMixerDrawerOpen(): boolean {
  return useSyncExternalStore(
    (cb) => {
      drawerListeners.add(cb)
      return () => drawerListeners.delete(cb)
    },
    () => drawer
  )
}

// ---------- Edits (each one undo step; `coalesce` merges a slider drag) ----------

const opts = (coalesce?: string): store.EditOptions => (coalesce ? { coalesce } : {})

export function editMix(label: string, patch: Partial<AudioMix>, coalesce?: string): void {
  store.edit(label, (d) => void (d.render.audioMix = castDraft({ ...audioMix(d.render), ...patch })), opts(coalesce))
}

type PanelSound = Partial<Pick<PanelConfig, 'gain' | 'mute' | 'solo' | 'eq'>>

/** Unset values (0 dB, off, a flat EQ) are removed rather than stored. */
function put<T extends object>(target: T, patch: Partial<T>): void {
  for (const [k, raw] of Object.entries(patch)) {
    const v = k === 'eq' ? cleanEq(raw as Eq | null) : raw
    if (v === undefined || v === null || v === 0 || v === false) delete (target as Record<string, unknown>)[k]
    else (target as Record<string, unknown>)[k] = v
  }
}

export function editPanelSound(i: number, patch: PanelSound, label: string, coalesce?: string): void {
  store.edit(label, (d) => d.panels[i] && put(d.panels[i] as PanelConfig, patch), opts(coalesce))
}

export function editTrack(id: string, patch: Partial<Pick<AudioTrack, 'gain' | 'mute' | 'eq' | 'role' | 'speaker'>>, label: string, coalesce?: string): void {
  store.edit(
    label,
    (d) => {
      const t = d.audio.find((x) => x.id === id)
      if (t) put(t as AudioTrack, patch)
    },
    opts(coalesce)
  )
}

export function editLayerSound(id: string, patch: { gain?: number; sound?: boolean }, label: string, coalesce?: string): void {
  store.edit(
    label,
    (d) => {
      const l = d.arrangement.layers?.find((x) => x.id === id)
      if (l) put(l, patch)
    },
    opts(coalesce)
  )
}

// ---------- Locate in the timeline ----------

const seek = (t: number): void => activePreview()?.seek(t)

/** Clips of panel `index` that play a video with sound, in timeline order. */
export function soundClips(p: Project, index: number): ClipRef[] {
  const media = new Map(p.media.map((m) => [m.id, m]))
  return allRefs(p.arrangement, (_s, panel, c) => {
    if (panel.index !== index) return false
    const m = c.sourceId ? media.get(c.sourceId) : undefined
    return m?.kind === 'video' && m.hasAudio !== false
  })
}

/** Start of a clip on the output timeline (seconds). */
function clipStart(p: Project, r: ClipRef): number | null {
  const scene = p.arrangement.scenes.find((s) => s.id === r.scene)
  const panel = scene?.panels.find((x) => x.id === r.panel)
  const c = panel?.clips.find((x) => x.id === r.clip)
  return scene && panel && c ? scene.start + Math.max(0, c.start - panel.offset) : null
}

/** Selects the clips and moves the playhead to the first. */
export function locateClips(refs: ClipRef[]): void {
  if (!refs.length) return
  setSelection(refs.map(refKey), refKey(refs[0]))
  const t = clipStart(store.getState().project, refs[0])
  if (t !== null) seek(t)
}

/** Selects the track's first piece of music and moves the playhead to it. */
export function locateTrack(id: string): void {
  const first = placedMusic(store.getState().project).find((x) => x.clip.sourceId === id)
  if (!first) return
  selectMusic(first.clip.id)
  seek(first.start)
}

export function locateLayer(id: string): void {
  const p = store.getState().project
  selectLayer(id)
  const pl = placeLayers(p, p.arrangement).find((x) => x.layer.id === id)
  if (pl) seek(pl.f0 / p.render.fps)
}
