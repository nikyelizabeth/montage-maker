import { castDraft, current, type Draft } from 'immer'
import { musicClips } from '../../../shared/montage/audio'
import { getMusicSelection } from './music'
import {
  allRefs,
  duplicateClips,
  fillPanel,
  freezeFrameAt,
  insertClips,
  locate,
  moveClips,
  boomerangRefusal,
  rampRefusal,
  refKey,
  removeClips,
  replaceClipSource,
  setClipDuration,
  setClipFields,
  setClipBoomerang,
  setClipRamp,
  setClipSpeed,
  settleEdits,
  speedRefusal,
  splitClip,
  slipClip,
  trimClipStart,
  type ClipFields,
  type ClipRef,
  type MoveTarget,
  type SpeedChange
} from '../../../shared/montage/edit'
import { addAlternate, cycleAlternate, cycleMusicAlternate, pickFinal, type AlternateKind } from '../../../shared/montage/alternates'
import { isProtectedPath } from '../../../shared/library'
import { confirmStack,splitTake, stackGroup, stackRefusal, swapTake, type TakeGroup } from '../../../shared/montage/takeStacks'
import type { Arrangement, ClipInstance } from '../../../shared/montage/model'
import type { DropPlan } from '../../../shared/montage/panelDrop'
import { addToSceneOnly, laneOf } from '../../../shared/montage/panelScope'
import type { FilterName, MediaItem, Project, TransitionKind } from '../../../shared/types'
import { nudgeEdge, rippleRemove } from '../../../shared/montage/ripple'
import { setClipGrade } from '../../../shared/colour/clipGrade'
import { setClipLens } from '../../../shared/colour/clipLens'
import { setClipUserLut } from '../../../shared/colour/clipUserLut'
import { cleanGradeSpec, identityGrade, type GradeAdjustments, type GradeSpec } from '../../../shared/colour/gradeSpec'
import { cleanLensSpec, identityLens, type LensSpec } from '../../../shared/colour/lensProfile'
import type { UserLutRef } from '../../../shared/colour/userLut'
import { CLIP_LOUDNESS_TARGETS, clipMeasureKey, DEFAULT_CLIP_GATE, manualClipGain, type ClipGate } from '../../../shared/montage/clipLoudness'
import { clipSpeed, type SpeedKey } from '../../../shared/montage/speed'
import { applyProjectOps } from './ops'
import { OPS_VERSION } from '../../../shared/oplayer/types'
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

function editClips(label: string, fn: (a: Draft<Arrangement>, items: Map<string, MediaItem>, fps: number) => void, coalesce?: string, sticky = true): void {
  store.edit(
    label,
    (d) => {
      const items = new Map(store.getState().project.media.map((m) => [m.id, m]))
      fn(d.arrangement, items, d.render.fps)
      settleEdits(d.arrangement as Arrangement, d.render.fps)
    },
    coalesce ? { coalesce, sticky } : {}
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

/** Puts another project item into one clip, keeping its timing (one undo step). */
export function replaceClipMedia(r: ClipRef, item: MediaItem): void {
  const at = locate(store.getState().project.arrangement, r)
  if (!at || at.clip.sourceId === item.id) return
  editClips(`Replace media with ${item.title || item.name}`, (a) => {
    replaceClipSource(a as Arrangement, r, item)
  })
  setSelection([refKey(r)], refKey(r))
}

/** Fills a panel's black end with an item (one undo step); selects the new clip. */
export function fillEmptyPanel(scene: string, panel: string, item: MediaItem): void {
  let made: ClipRef | null = null
  editClips(`Add ${item.title || item.name} to an empty panel`, (a) => {
    made = fillPanel(a as Arrangement, scene, panel, item)
  })
  if (made) setSelection([refKey(made)], refKey(made))
}

/**
 * Carries out a drop on a preview panel (spec §22) as one undo step: `added` (Library items new to
 * the project) join the project's media, then the clip is replaced (with the first item), the items
 * are inserted before it, or the panel's black end is filled. Selects the changed or new clips.
 */
export function dropOnPanel(plan: DropPlan, items: MediaItem[], lengths: number[], added: MediaItem[] = []): ClipRef[] {
  if (!plan.op || !items.length) return []
  const first = items[0]
  const name = first.title || first.name
  const label =
    plan.op === 'replace' ? `Replace media with ${name} (dropped)` : plan.op === 'insert' ? `Insert ${items.length > 1 ? plural(items.length, 'item') : name} (dropped)` : `Add ${name} to an empty panel (dropped)`
  let out: ClipRef[] = []
  store.edit(label, (d) => {
    const a = d.arrangement as Arrangement
    if (plan.op === 'replace' && plan.clip) {
      const r = { scene: plan.scene, panel: plan.lane, clip: plan.clip }
      if (replaceClipSource(a, r, first)) out = [r]
    } else if (plan.op === 'insert') out = insertClips(a, plan.scene, plan.lane, plan.clip, items.map((item, i) => ({ item, seconds: lengths[i] ?? 0 })), d.render.fps)
    else {
      const made = fillPanel(a, plan.scene, plan.lane, first)
      out = made ? [made] : []
    }
    if (!out.length) return
    if (added.length) d.media = castDraft(store.getState().project.media.concat(added))
    settleEdits(a, d.render.fps)
  })
  if (out.length) setSelection(out.map(refKey), refKey(out[0]))
  return out
}

/**
 * "Add to this scene" (G6): the items become new clips in one panel of one scene (before the clip `before`, or
 * filling the black end), as one undo step. `added` (Library items new to the project) join the project's media so
 * the clips can play them; the panel's media pool and the other scenes are not touched. Returns the new clips.
 */
export function addToScene(scene: string, panel: string, before: string | null, items: MediaItem[], lengths: number[], added: MediaItem[] = []): ClipRef[] {
  if (!items.length) return []
  const name = items[0].title || items[0].name
  let out: ClipRef[] = []
  store.edit(`Add ${items.length > 1 ? plural(items.length, 'item') : name} to this scene only`, (d) => {
    const lane = laneOf(d.arrangement as Arrangement, scene, panel)
    if (!lane) return
    out = addToSceneOnly(d.arrangement as Arrangement, scene, lane, before, items.map((item, i) => ({ item, seconds: lengths[i] ?? 0 })), d.render.fps)
    if (!out.length) return
    if (added.length) d.media = castDraft(store.getState().project.media.concat(added))
    settleEdits(d.arrangement as Arrangement, d.render.fps)
  })
  if (out.length) setSelection(out.map(refKey), refKey(out[0]))
  return out
}

/**
 * "Send range to timeline" (MP-3): one new clip of `item` trimmed to a range (`trimIn`, `seconds` of the source) at the given
 * place, as one undo step. `added` (a Library item new to the project) joins the project's media. Selects the new clip.
 */
export function addTrimmedClip(where: { scene: string; panel: string; before: string | null }, item: MediaItem, trimIn: number, seconds: number, added: MediaItem[] = []): ClipRef | null {
  let out: ClipRef[] = []
  store.edit(`Send ${item.title || item.name} (range) to the timeline`, (d) => {
    out = insertClips(d.arrangement as Arrangement, where.scene, where.panel, where.before, [{ item, seconds, trimIn }], d.render.fps)
    if (!out.length) return
    if (added.length) d.media = castDraft(store.getState().project.media.concat(added))
    settleEdits(d.arrangement as Arrangement, d.render.fps)
  })
  if (out.length) setSelection([refKey(out[0])], refKey(out[0]))
  return out[0] ?? null
}

export function removeSelected(): void {
  const refs = selectedRefs()
  if (!refs.length) return
  editClips(`Remove ${plural(refs.length, 'clip')} from the timeline`, (a) => {
    removeClips(a as Arrangement, refs)
  })
  setSelection([], null)
}


/** Ripple delete (Shift+Delete): removes the selected clips and closes the gap; later scenes, texts and overlays move back (one undo step). */
export function rippleDeleteSelected(): number {
  const refs = selectedRefs()
  if (!refs.length) return 0
  let closed = 0
  store.edit(`Ripple delete ${plural(refs.length, 'clip')}`, (d) => {
    closed = rippleRemove(d.arrangement as Arrangement, refs, d.render.fps).closed
  })
  setSelection([], null)
  return closed
}

/**
 * Moves one edge of every selected clip by whole frames (positive: later). Quick presses within a moment
 * merge into one undo step. Returns how many clips were nudged.
 */
export function nudgeSelectedEdge(edge: 'start' | 'end', frames: number): number {
  const refs = selectedRefs()
  if (!refs.length || !frames) return 0
  editClips(
    edge === 'end' ? 'Trim clip end by frames' : 'Trim clip start by frames',
    (a, items, fps) => {
      for (const r of refs) {
        const l = locate(a as Arrangement, r)
        if (l) nudgeEdge(l.clip, edge, frames, fps, l.clip.sourceId ? items.get(l.clip.sourceId) : undefined)
      }
    },
    `nudge:${edge}`,
    false
  )
  return refs.length
}

/** Gives every selected clip an exact length (numeric entry; one undo step). */
export function setSelectedLength(seconds: number): number {
  const refs = selectedRefs()
  if (!refs.length) return 0
  editClips(`Set clip length (${plural(refs.length, 'clip')})`, (a, _items, fps) => {
    for (const r of refs) {
      const l = locate(a as Arrangement, r)
      if (l) setClipDuration(l.clip, seconds, fps)
    }
  })
  return refs.length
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
export function splitAt(t: number, mode: 'selected' | 'all' | ClipRef = 'selected'): number {
  const a = store.getState().project.arrangement
  const scene = a.scenes.find((s) => t >= s.start - 1e-9 && t < s.start + s.duration - 1e-9)
  if (!scene) return 0
  const local = t - scene.start
  const under = allRefs(a, (s, p, c) => s.id === scene.id && c.start < local + p.offset - 1e-9 && c.start + c.duration > local + p.offset + 1e-9)
  const keys = getSelection().keys
  // 'all': the blade across every panel (Ctrl+Shift+K); 'selected': the selected clips under the playhead, else all (S, Ctrl+K); a ref: that one clip (blade tool).
  const chosen =
    typeof mode === 'object'
      ? under.filter((r) => refKey(r) === refKey(mode))
      : mode === 'all'
        ? under
        : under.some((r) => keys.has(refKey(r)))
          ? under.filter((r) => keys.has(refKey(r)))
          : under
  if (!chosen.length) return 0
  let made = 0
  editClips(`${mode === 'all' ? 'Blade across panels: split' : 'Split'} ${plural(chosen.length, 'clip')}`, (d, items, fps) => {
    for (const r of chosen) {
      const l = locate(d as Arrangement, r)
      if (!l) continue
      if (splitClip(d as Arrangement, r, local + l.panel.offset, fps, l.clip.sourceId ? items.get(l.clip.sourceId) : undefined)) made++
    }
  })
  return made
}

/**
 * Selects every clip that starts at or after the montage time `t` (dir 1) or ends at or before it (dir -1): in all panels,
 * or only in the panel of the selection's anchor (`thisRow`). Returns how many were selected.
 */
export function selectFromPlayhead(t: number, dir: 1 | -1, thisRow: boolean): number {
  const a = store.getState().project.arrangement
  const fps = store.getState().project.render.fps
  const eps = 0.5 / fps
  const focus = getSelection().anchor ?? [...getSelection().keys][0]
  const panelId = thisRow && focus ? focus.split('/')[1] : null
  if (thisRow && !panelId) return 0
  const refs = allRefs(a, (s, p, c) => {
    if (panelId && p.id !== panelId) return false
    const x0 = s.start + c.start - p.offset
    const x1 = x0 + c.duration
    return dir === 1 ? x0 >= t - eps : x1 <= t + eps
  })
  setSelection(refs.map(refKey), refs[0] ? refKey(refs[0]) : null)
  return refs.length
}

/**
 * Speed, reverse and sound of the clips in a scope (videos only; one undo step). Clips that can't take the change (a photo,
 * a freeze frame, a reversed clip that would use too much video) are skipped; returns how many changed and a note when some were skipped.
 */
export function applySpeed(scope: Scope, change: SpeedChange, ripple: boolean, label: string): { changed: number; skipped: number } {
  const refs = scopeRefs(scope)
  let changed = 0
  let skipped = 0
  editClips(`${label} (${plural(refs.length, 'clip')})`, (a, items, fps) => {
    for (const r of refs) {
      const l = locate(a as Arrangement, r)
      if (!l) continue
      const item = l.clip.sourceId ? items.get(l.clip.sourceId) : undefined
      const only: SpeedChange = { muteAudio: change.muteAudio }
      const wants = change.speed !== undefined || change.reverse !== undefined || change.conform !== undefined
      if (wants && speedRefusal(l.clip, change, item)) {
        skipped++
        // Sound can still change on a clip that can't take the speed.
        if (change.muteAudio !== undefined && item?.kind === 'video') setClipSpeed(l.clip, only, ripple, fps)
        continue
      }
      if (item?.kind !== 'video' && change.muteAudio === undefined) {
        skipped++
        continue
      }
      setClipSpeed(l.clip, change, ripple, fps)
      changed++
    }
  })
  return { changed, skipped }
}

/**
 * Sets (keys) or clears (null) the speed ramp of the video clips in a scope: one undo step. Clips that can't take it (a photo,
 * a freeze frame, a reversed clip that would use too much video) are skipped and counted.
 */
export function applyRamp(scope: Scope, keys: SpeedKey[] | null, ripple: boolean, label: string): { changed: number; skipped: number } {
  const refs = scopeRefs(scope)
  let changed = 0
  let skipped = 0
  if (!refs.length) return { changed, skipped }
  editClips(`${label} (${plural(refs.length, 'clip')})`, (a, items, fps) => {
    for (const r of refs) {
      const l = locate(a as Arrangement, r)
      const item = l?.clip.sourceId ? items.get(l.clip.sourceId) : undefined
      if (!l || rampRefusal(l.clip, keys, item)) {
        skipped++
        continue
      }
      setClipRamp(l.clip, keys, ripple, fps)
      changed++
    }
  })
  return { changed, skipped }
}

/**
 * Sets (leg seconds) or clears (null) the boomerang of the video clips in a scope: one undo step. Clips that can't take it
 * (a photo, a freeze, a reversed or ramped clip, a leg past the end of the video) are skipped and counted.
 */
export function applyBoomerang(scope: Scope, leg: number | null, label: string): { changed: number; skipped: number } {
  const refs = scopeRefs(scope)
  let changed = 0
  let skipped = 0
  if (!refs.length) return { changed, skipped }
  editClips(`${label} (${plural(refs.length, 'clip')})`, (a, items) => {
    for (const r of refs) {
      const l = locate(a as Arrangement, r)
      const item = l?.clip.sourceId ? items.get(l.clip.sourceId) : undefined
      if (!l || boomerangRefusal(l.clip, leg, item)) {
        skipped++
        continue
      }
      setClipBoomerang(l.clip, leg)
      changed++
    }
  })
  return { changed, skipped }
}

/** Probe source fps / VFR for conform (keeps window.api out of ClipInspector). */
export async function probeSourceRate(file: string): Promise<{ fps: number | null; vfr?: boolean } | null> {
  const p = await window.api.player.probe(file).catch(() => null)
  if (!p) return null
  return { fps: p.fps ?? null, ...(p.vfr ? { vfr: true } : {}) }
}

/** Apply a distinct speed/conform change per clip (one undo step). Used by high-fps conform after probing each source. */
export function applySpeedPerRef(entries: { ref: ClipRef; change: SpeedChange }[], ripple: boolean, label: string): { changed: number; skipped: number } {
  let changed = 0
  let skipped = 0
  if (!entries.length) return { changed, skipped }
  editClips(`${label} (${plural(entries.length, 'clip')})`, (a, items, fps) => {
    for (const { ref, change } of entries) {
      const l = locate(a as Arrangement, ref)
      if (!l) {
        skipped++
        continue
      }
      const item = l.clip.sourceId ? items.get(l.clip.sourceId) : undefined
      if (speedRefusal(l.clip, change, item)) {
        skipped++
        continue
      }
      if (item?.kind !== 'video') {
        skipped++
        continue
      }
      setClipSpeed(l.clip, change, ripple, fps)
      changed++
    }
  })
  return { changed, skipped }
}

/** Freeze frame at the playhead: for each video clip under it (the selected ones when any), a still of that frame for `seconds`. Returns how many were made. */
export function freezeAt(t: number, seconds: number): number {
  const a = store.getState().project.arrangement
  const scene = a.scenes.find((s) => t >= s.start - 1e-9 && t < s.start + s.duration - 1e-9)
  if (!scene) return 0
  const local = t - scene.start
  const under = allRefs(a, (s, p, c) => s.id === scene.id && c.start < local + p.offset + 1e-9 && c.start + c.duration > local + p.offset + 1e-9)
  const keys = getSelection().keys
  const chosen = under.some((r) => keys.has(refKey(r))) ? under.filter((r) => keys.has(refKey(r))) : under
  let made = 0
  editClips(`Freeze frame (${plural(chosen.length, 'clip')})`, (d, items, fps) => {
    for (const r of chosen) {
      const l = locate(d as Arrangement, r)
      if (!l) continue
      if (freezeFrameAt(d as Arrangement, r, local + l.panel.offset, seconds, fps, l.clip.sourceId ? items.get(l.clip.sourceId) : undefined)) made++
    }
  })
  return made
}

/** Alternates (SE-3): stacks media `sourceId` behind each selected clip. Returns how many clips took it. */
export function addAlternateToSelected(sourceId: string, kind?: AlternateKind): number {
  const refs = selectedRefs()
  let n = 0
  editClips(`Add alternate (${plural(refs.length, 'clip')})`, (d) => {
    for (const r of refs) {
      const l = locate(d as Arrangement, r)
      if (l && addAlternate(l.clip, { sourceId, kind })) n++
    }
  })
  return n
}

/** Cycles the selected clips to their next / previous alternate (one undo step; works while playing). Returns how many changed. */
export function cycleSelectedAlternates(dir: 1 | -1 = 1): number {
  const refs = selectedRefs()
  let n = 0
  editClips('Cycle alternate', (d) => {
    for (const r of refs) {
      const l = locate(d as Arrangement, r)
      if (l && cycleAlternate(l.clip, dir)) n++
    }
  })
  return n
}

/**
 * `timeline.musicAltNext` / `timeline.musicAltPrev`: shows the next (or previous) stacked alternate on the selected music piece,
 * one undo step. Returns false when no piece is selected or it has no alternates.
 */
export function cycleSelectedMusicAlternate(dir: 1 | -1 = 1): boolean {
  const id = getMusicSelection()
  if (!id) return false
  let changed = false
  store.edit('Cycle music alternate', (d) => {
    const p = current(d) as Project
    const clips = musicClips(p, p.arrangement).map((c) => structuredClone(c))
    const c = clips.find((x) => x.id === id)
    if (!c || !cycleMusicAlternate(c, dir)) return
    d.arrangement.music = castDraft(clips)
    changed = true
  })
  return changed
}

/** Keeps the shown choice on the selected clips and drops their other alternates (undo brings them back). */
export function pickFinalSelected(): number {
  const refs = selectedRefs()
  let n = 0
  editClips('Pick final alternate', (d) => {
    for (const r of refs) {
      const l = locate(d as Arrangement, r)
      if (l && pickFinal(l.clip)) n++
    }
  })
  return n
}

/* ---- CA-take-stacks-ui: take stacks on the selected clip (one undo step each; library items are never removed) ---- */

/** Stacks a recognised group of library items behind the selected clips as take alternates. Returns how many alternates were added. */
export function stackGroupOnSelected(group: Pick<TakeGroup, 'ids'>): number {
  const refs = selectedRefs()
  const protectedIds = new Set(store.getState().project.media.filter((m) => isProtectedPath(m.path)).map((m) => m.id))
  let n = 0
  editClips(`Stack takes (${plural(refs.length, 'clip')})`, (d) => {
    for (const r of refs) {
      const l = locate(d as Arrangement, r)
      if (!l || stackRefusal(l.clip, group.ids, (id) => protectedIds.has(id))) continue
      n += stackGroup(l.clip, group)
    }
  })
  return n
}

/** Makes stacked take `altId` the shown choice on the selected clip. */
export function swapTakeOnSelected(altId: string): boolean {
  const r = selectedRefs()[0]
  let ok = false
  if (!r) return false
  editClips('Swap take', (d) => {
    const l = locate(d as Arrangement, r)
    if (l) ok = swapTake(l.clip, altId)
  })
  return ok
}

/**
 * Takes stacked take `altId` out of the selected clip's stack and places it as its own clip in the next editable lane of the
 * same scene (same length, inserted at the same time). Returns false (nothing changed) when there is no free lane below.
 */
export function splitTakeOnSelected(altId: string): boolean {
  const r = selectedRefs()[0]
  if (!r) return false
  let made: ClipRef | null = null
  editClips('Split take to its own lane', (d) => {
    const a = d as Arrangement
    const l = locate(a, r)
    if (!l || !l.clip.alts?.some((x) => x.id === altId)) return
    const dest = l.scene.panels.slice(l.panel.index + 1).find((p) => p.mirrorOf === null && p.locked !== true)
    if (!dest) return
    const taken = splitTake(l.clip, altId)
    if (!taken) return
    const copy: ClipInstance = { ...(JSON.parse(JSON.stringify(l.clip)) as ClipInstance), id: `${l.clip.id}~t${dest.clips.length + 1}`, sourceId: taken.sourceId, in: taken.in ?? 0 }
    delete copy.alts
    if (taken.title) copy.title = taken.title
    else delete copy.title
    while (dest.clips.some((c) => c.id === copy.id)) copy.id += 'x'
    const at = dest.clips.findIndex((c) => c.start >= l.clip.start - 1e-9)
    dest.clips.splice(at < 0 ? dest.clips.length : at, 0, copy)
    made = { scene: l.scene.id, panel: dest.id, clip: copy.id }
  })
  return made !== null
}

/** Keeps the shown choice and closes the stack on the selected clips; returns how many alternates left the stack (they stay in the library). */
export function confirmStackOnSelected(): number {
  const refs = selectedRefs()
  let n = 0
  editClips('Confirm take stack', (d) => {
    for (const r of refs) {
      const l = locate(d as Arrangement, r)
      if (l) n += confirmStack(l.clip).length
    }
  })
  return n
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

/**
 * Live slip during a drag (Alt+drag on a clip): the clip keeps its place and length, the source window moves.
 * Like trimDrag, every call replaces the previous one, so the whole drag is one undo step.
 */
export function slipDrag(drag: string, r: ClipRef, original: ClipInstance, delta: number): void {
  editClips(
    'Slip clip',
    (a, items, fps) => {
      const l = locate(a as Arrangement, r)
      if (!l) return
      const c = l.clip
      if (original.in !== undefined) c.in = original.in
      else delete c.in
      slipClip(c, delta, fps, c.sourceId ? items.get(c.sourceId) : undefined)
    },
    `slip:${drag}`
  )
}

/** Clip fields (filter, flip, crop) for a scope. `coalesce` merges a slider's movement into one step. */
export function applyFields(scope: Scope, fields: ClipFields, label: string, coalesce?: string): number {
  return applyToRefs(scopeRefs(scope), fields, label, coalesce)
}

/**
 * COLOUR-K5: set or clear the nondestructive colour grade on clips in a scope (one undo step).
 * Identity / null clears the field so old projects stay field-free.
 */
export function applyGrade(scope: Scope, grade: GradeSpec | GradeAdjustments | null, label = 'Colour grade', coalesce?: string): number {
  const refs = scopeRefs(scope)
  if (!refs.length) return 0
  const next = grade == null ? identityGrade() : 'adjustments' in (grade as GradeSpec) ? cleanGradeSpec(grade) : cleanGradeSpec({ adjustments: grade as GradeAdjustments })
  editClips(
    `${label} (${plural(refs.length, 'clip')})`,
    (a) => {
      for (const r of refs) {
        const l = locate(a as Arrangement, r)
        if (l) setClipGrade(l.clip, next)
      }
    },
    coalesce,
    true
  )
  return refs.length
}

/** Reset colour grade on the selection (Ctrl K: Reset colour grade). */
export function resetSelectedColourGrade(): number {
  return applyGrade('selected', null, 'Reset colour grade')
}

/**
 * SF-11 / COLOUR-lens: set or clear optical lens correction on clips in a scope (one undo step).
 * Identity / null clears the field.
 */
export function applyLens(scope: Scope, lens: LensSpec | null, label = 'Lens correction', coalesce?: string): number {
  const refs = scopeRefs(scope)
  if (!refs.length) return 0
  const next = lens == null ? identityLens() : cleanLensSpec(lens)
  editClips(
    `${label} (${plural(refs.length, 'clip')})`,
    (a) => {
      for (const r of refs) {
        const l = locate(a as Arrangement, r)
        if (l) setClipLens(l.clip, next)
      }
    },
    coalesce,
    true
  )
  return refs.length
}

/** Reset lens correction on the selection (Ctrl K: Reset lens correction). */
export function resetSelectedLens(): number {
  return applyLens('selected', null, 'Reset lens correction')
}

/**
 * COLOUR-K6: set or clear the user Library LUT on clips in a scope (one undo step).
 */
export function applyUserLut(scope: Scope, ref: UserLutRef | null, label = 'User LUT', coalesce?: string): number {
  const refs = scopeRefs(scope)
  if (!refs.length) return 0
  editClips(
    `${label} (${plural(refs.length, 'clip')})`,
    (a) => {
      for (const r of refs) {
        const l = locate(a as Arrangement, r)
        if (l) setClipUserLut(l.clip, ref)
      }
    },
    coalesce,
    true
  )
  return refs.length
}

/** Clear user LUT on the selection. */
export function resetSelectedUserLut(): number {
  return applyUserLut('selected', null, 'Clear LUT')
}

/**
 * "Add transition" command: gives the selected clips their own dissolve (0.5 s), the same start as the Transition card's Override
 * button in the clip inspector, in one undo step. Returns false when nothing is selected.
 */
export function addTransitionToSelection(): boolean {
  return applyFields('selected', { rules: { transition: { mode: 'override', value: { pick: 'single', options: [{ kind: 'dissolve', duration: 0.5 }] } } } }, 'Transition') > 0
}

/** Fields an effect-palette drop sets on a clip. */
export function effectFields(e: { type: 'filter'; filter: FilterName } | { type: 'transition'; kind: TransitionKind }): ClipFields {
  return e.type === 'filter' ? { filter: e.filter } : { transition: e.kind === 'cut' ? { kind: 'cut', duration: 0 } : { kind: e.kind, duration: 0.5 } }
}

/** Clip fields for the given clips (one undo step). Without `sticky`, `coalesce` only merges changes made in quick succession. */
export function applyToRefs(refs: ClipRef[], fields: ClipFields, label: string, coalesce?: string, sticky = true): number {
  if (!refs.length) return 0
  editClips(
    `${label} (${plural(refs.length, 'clip')})`,
    (a) => {
      for (const r of refs) {
        const l = locate(a as Arrangement, r)
        if (l) setClipFields(l.clip, fields)
      }
    },
    coalesce,
    sticky
  )
  return refs.length
}

/**
 * Copies the effects, flip and crop of each selected clip to every other use of its media in the
 * montage (an explicit action; ordinary edits change only the selected instances). With several
 * selected clips of the same media, the first one is copied. Returns how many clips changed.
 */
export function applyToSource(): number {
  const a = store.getState().project.arrangement
  const from = new Map<string, ClipInstance>()
  for (const r of selectedRefs()) {
    const c = locate(a, r)?.clip
    if (c?.sourceId && !from.has(c.sourceId)) from.set(c.sourceId, c)
  }
  const refs = allRefs(a, (_s, _p, c) => !!c.sourceId && from.has(c.sourceId) && from.get(c.sourceId) !== c)
  if (!refs.length) return 0
  editClips(`Copy effects to every use of ${from.size === 1 ? 'this media' : `${from.size} media items`} (${plural(refs.length, 'clip')})`, (d) => {
    for (const r of refs) {
      const c = locate(d as Arrangement, r)?.clip
      const src = c?.sourceId ? from.get(c.sourceId) : undefined
      if (!c || !src) continue
      setClipFields(c, {
        rules: { filter: src.effects?.filter ?? null, transition: src.effects?.transition ?? null, overlay: src.effects?.overlay ?? null },
        flip: src.flip ?? 'none',
        crop: src.crop ?? null
      })
    }
  })
  return refs.length
}

/** Clips elsewhere in the montage that use the same media as the selection. */
export function otherUses(project: Project = store.getState().project): number {
  const a = project.arrangement
  const keys = new Set(selectedRefs().map(refKey))
  const ids = new Set(selectedRefs().map((r) => locate(a, r)?.clip.sourceId).filter((s): s is string => !!s))
  return ids.size ? allRefs(a, (_s, _p, c) => !!c.sourceId && ids.has(c.sourceId)).filter((r) => !keys.has(refKey(r))).length : 0
}

/**
 * CE-clip-normalize: measure each video's trimmed source (ebur128) and write gain to the target LUFS.
 * Returns a short status for the inspector / command toast. Default scope = current selection.
 */
export async function normalizeSelectedLoudness(
  target = CLIP_LOUDNESS_TARGETS[0]!.lufs,
  scope: Scope = 'selected'
): Promise<string | null> {
  const project = store.getState().project
  const media = new Map(project.media.map((m) => [m.id, m]))
  const refs = scopeRefs(scope)
  if (!refs.length) return 'Select a video clip first.'
  const ops: { id: string; op: string; args: Record<string, unknown> }[] = []
  /** Measurement key per op (index-aligned): a clip edited while measuring is skipped. */
  const keys: string[] = []
  let lastErr: string | null = null
  let i = 0
  for (const r of refs) {
    const l = locate(project.arrangement, r)
    if (!l) continue
    const c = l.clip
    const item = c.sourceId ? media.get(c.sourceId) : undefined
    if (!item || item.kind !== 'video' || item.hasAudio === false) {
      lastErr = 'Normalize needs a video with sound.'
      continue
    }
    if (c.muteAudio || c.reverse || c.freeze || c.disabled) {
      lastErr = 'Skipped a muted, reversed, frozen or disabled clip.'
      continue
    }
    const duration = Math.max(0.05, (c.duration - c.hold) * clipSpeed(c))
    const measured = await window.api.preview.measureClipLoudness({ path: item.path, in: c.in ?? 0, duration })
    if ('error' in measured) {
      lastErr = measured.error
      continue
    }
    if (measured.lufs === null) {
      lastErr = 'That clip is silent.'
      continue
    }
    ops.push({ id: `n${i++}`, op: 'clip.normalize', args: { refs: [r], measured: measured.lufs, target } })
    keys.push(clipMeasureKey(c))
  }
  if (!ops.length) return lastErr ?? 'Nothing to normalize.'
  // The measurements were awaited: re-read the project and keep only clips that did not change meanwhile.
  const now = store.getState().project.arrangement
  let stale = 0
  let manual = 0
  const live = ops.filter((o, k) => {
    const c = locate(now, (o.args.refs as ClipRef[])[0]!)?.clip
    if (!c || clipMeasureKey(c) !== keys[k]) {
      stale++
      return false
    }
    if (manualClipGain(c)) manual++
    return true
  })
  if (!live.length) return 'The clip changed while it was being measured; try again.'
  const r = applyProjectOps(
    { v: OPS_VERSION, label: `Normalize loudness (${live.length} clip${live.length === 1 ? '' : 's'})`, ops: live },
    'user'
  )
  if (!r.ok) return r.error || 'Could not normalize.'
  const notes: string[] = []
  if (manual) notes.push(`Replaced the manual gain on ${plural(manual, 'clip')} (Undo restores it).`)
  if (stale) notes.push(`Skipped ${plural(stale, 'clip')} that changed while measuring.`)
  return notes.length ? notes.join(' ') : null
}

/** CE-clip-normalize: set or clear the noise gate on a scope (default = selection). */
export function setSelectedClipGate(gate: ClipGate | null, scope: Scope = 'selected'): string | null {
  const refs = scopeRefs(scope)
  if (!refs.length) return 'Select a video clip first.'
  const r = applyProjectOps(
    {
      v: OPS_VERSION,
      label: gate ? 'Clip noise gate' : 'Clear clip noise gate',
      ops: [{ id: 'o1', op: 'clip.setGate', args: gate ? { refs, gate } : { refs, clear: true } }]
    },
    'user'
  )
  return r.ok ? null : r.error || 'Could not set the gate.'
}

/** Ctrl K: turn the gate on with defaults, or off if every selected clip already has one. */
export function toggleSelectedClipGate(): string | null {
  const a = store.getState().project.arrangement
  const refs = selectedRefs()
  if (!refs.length) return 'Select a video clip first.'
  const allOn = refs.every((r) => !!locate(a, r)?.clip.gate)
  return setSelectedClipGate(allOn ? null : DEFAULT_CLIP_GATE)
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
