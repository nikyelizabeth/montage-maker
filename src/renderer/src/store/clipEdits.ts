import type { Draft } from 'immer'
import {
  allRefs,
  duplicateClips,
  locate,
  moveClips,
  refKey,
  removeClips,
  setClipDuration,
  setClipFields,
  settleEdits,
  splitClip,
  trimClipStart,
  type ClipFields,
  type ClipRef,
  type MoveTarget
} from '../../../shared/montage/edit'
import type { Arrangement, ClipInstance } from '../../../shared/montage/model'
import type { MediaItem, Project } from '../../../shared/types'
import * as store from './project'
import { getSelection, selectedRefs, setSelection } from './selection'

/** Which clips a bulk change applies to. */
export type Scope = 'selected' | 'panel' | 'scene' | 'all'

export const SCOPE_LABELS: Record<Scope, string> = {
  selected: 'Selected clips',
  panel: 'This panel (in this scene)',
  scene: 'This scene',
  all: 'Whole montage'
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString()} ${n === 1 ? one : many}`

function editClips(label: string, fn: (a: Draft<Arrangement>, items: Map<string, MediaItem>, fps: number) => void, coalesce?: string): void {
  store.edit(
    label,
    (d) => {
      const items = new Map(store.getState().project.media.map((m) => [m.id, m]))
      fn(d.arrangement, items, d.render.fps)
      settleEdits(d.arrangement as Arrangement, d.render.fps)
    },
    coalesce ? { coalesce, sticky: true } : {}
  )
}

/** The clips a scope covers, around the selection's anchor (or first selected clip). */
export function scopeRefs(scope: Scope, project: Project = store.getState().project): ClipRef[] {
  const a = project.arrangement
  const picked = selectedRefs()
  if (scope === 'selected') return picked
  const focusKey = getSelection().anchor ?? (picked[0] ? refKey(picked[0]) : null)
  const focus = focusKey ? focusKey.split('/') : null
  if (scope === 'all') return allRefs(a)
  if (!focus) return []
  if (scope === 'scene') return allRefs(a, (s) => s.id === focus[0])
  return allRefs(a, (s, p) => s.id === focus[0] && p.id === focus[1])
}

export function removeSelected(): void {
  const refs = selectedRefs()
  if (!refs.length) return
  editClips(`Remove ${plural(refs.length, 'clip')} from the timeline`, (a) => {
    removeClips(a as Arrangement, refs)
  })
  setSelection([], null)
}

export function duplicateSelected(): void {
  const refs = selectedRefs()
  if (!refs.length) return
  let copies: ClipRef[] = []
  editClips(`Duplicate ${plural(refs.length, 'clip')}`, (a) => {
    copies = duplicateClips(a as Arrangement, refs)
  })
  setSelection(copies.map(refKey), copies[0] ? refKey(copies[0]) : null)
}

/**
 * Splits clips at a montage time: the selected clips under it, or every clip under it when
 * nothing selected is there. Returns how many were split.
 */
export function splitAt(t: number): number {
  const a = store.getState().project.arrangement
  const scene = a.scenes.find((s) => t >= s.start - 1e-9 && t < s.start + s.duration - 1e-9)
  if (!scene) return 0
  const local = t - scene.start
  const under = allRefs(a, (s, p, c) => s.id === scene.id && c.start < local + p.offset - 1e-9 && c.start + c.duration > local + p.offset + 1e-9)
  const keys = getSelection().keys
  const chosen = under.some((r) => keys.has(refKey(r))) ? under.filter((r) => keys.has(refKey(r))) : under
  if (!chosen.length) return 0
  let made = 0
  editClips(`Split ${plural(chosen.length, 'clip')}`, (d, items, fps) => {
    for (const r of chosen) {
      const l = locate(d as Arrangement, r)
      if (!l) continue
      if (splitClip(d as Arrangement, r, local + l.panel.offset, fps, l.clip.sourceId ? items.get(l.clip.sourceId) : undefined)) made++
    }
  })
  return made
}

export function moveSelection(refs: ClipRef[], target: MoveTarget): void {
  if (!refs.length) return
  let placed: ClipRef[] = []
  editClips(`Move ${plural(refs.length, 'clip')}`, (a) => {
    placed = moveClips(a as Arrangement, refs, target)
  })
  setSelection(placed.map(refKey), placed[0] ? refKey(placed[0]) : null)
}

/**
 * Live trim during a drag: every call replaces the previous one within the same drag, so the
 * whole drag is one undo step. `original` is the clip as it was when the drag started.
 */
export function trimDrag(drag: string, r: ClipRef, original: ClipInstance, edge: 'start' | 'end', delta: number): void {
  editClips(
    edge === 'end' ? 'Trim clip end' : 'Trim clip start',
    (a, items, fps) => {
      const l = locate(a as Arrangement, r)
      if (!l) return
      const c = l.clip
      c.duration = original.duration
      c.hold = original.hold
      if (original.in !== undefined) c.in = original.in
      else delete c.in
      if (edge === 'end') setClipDuration(c, original.duration + delta, fps)
      else trimClipStart(c, delta, fps, c.sourceId ? items.get(c.sourceId) : undefined)
    },
    `trim:${drag}`
  )
}

/** Clip fields (filter, flip, crop) for a scope. `coalesce` merges a slider's movement into one step. */
export function applyFields(scope: Scope, fields: ClipFields, label: string, coalesce?: string): number {
  const refs = scopeRefs(scope)
  if (!refs.length) return 0
  editClips(
    `${label} (${plural(refs.length, 'clip')})`,
    (a) => {
      for (const r of refs) {
        const l = locate(a as Arrangement, r)
        if (l) setClipFields(l.clip, fields)
      }
    },
    coalesce
  )
  return refs.length
}

/** New length for the photos in a scope (videos and GIFs are trimmed on the timeline instead). */
export function setPhotoDurations(scope: Scope, seconds: number, coalesce?: string): number {
  const media = new Map(store.getState().project.media.map((m) => [m.id, m]))
  const isPhoto = (c: ClipInstance): boolean => !!c.sourceId && media.get(c.sourceId)?.kind === 'image'
  const a = store.getState().project.arrangement
  const refs = scopeRefs(scope).filter((r) => {
    const l = locate(a, r)
    return !!l && isPhoto(l.clip)
  })
  if (!refs.length) return 0
  editClips(
    `Photo length ${seconds.toFixed(1)}s (${plural(refs.length, 'photo')})`,
    (d, _items, fps) => {
      for (const r of refs) {
        const l = locate(d as Arrangement, r)
        if (l) setClipDuration(l.clip, seconds, fps)
      }
    },
    coalesce
  )
  return refs.length
}
