import { produce } from 'immer'
import { useSyncExternalStore } from 'react'
import { locate, parseRef, type ClipRef } from '../../../shared/montage/edit'
import type { KbMode } from '../../../shared/montage/kenBurns'
import { cleanEasing, KEY_EPS, keyIndex, sampleKeys, type Easing, type Keyframe, type KeyframeMap, type KfKind, type KfProp, type KfTarget } from '../../../shared/montage/keyframes'
import { copyKeys, planPaste, type KeyClip } from '../../../shared/montage/keyClipboard'
import { opByName } from '../../../shared/oplayer/defs'
import { applyProjectBatch } from '../../../shared/oplayer/plan'
import type { Batch } from '../../../shared/oplayer/types'
import type { Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { getMusicSelection, placedMusic, useMusicSelection } from './music'
import { opsContext } from './ops'
import * as store from './project'
import { getSelection, useSelection } from './selection'

/**
 * Keyframe editing from the Inspector diamonds, the keyframe lane and the K key (K2). Every change is one of the K1
 * operations (`keyframe.*`), checked and applied inside one `store.edit`: one undo step, the assistant can do the same.
 */

/** The item whose keyframes are shown: one selected clip or one selected piece of music. */
export interface KfSubject {
  kind: KfKind
  target: KfTarget
  /** Start on the montage clock (seconds) and length. Item-local time = montage time − start. */
  start: number
  duration: number
  label: string
  kf: KeyframeMap | undefined
}

/** The subject of the current selection (null: none, or several clips). Item ids are unique within the project. */
export function subjectOf(p: Project): KfSubject | null {
  const keys = getSelection().keys
  if (keys.size === 1) {
    const r = parseRef([...keys][0])
    const l = locate(p.arrangement, r)
    if (!l) return null
    const start = l.scene.start + Math.max(0, l.clip.start - l.panel.offset)
    return { kind: 'clip', target: { kind: 'clip', scene: r.scene, panel: r.panel, id: r.clip }, start, duration: l.clip.duration, label: 'Clip', kf: l.clip.kf }
  }
  const mid = getMusicSelection()
  if (!keys.size && mid) {
    const m = placedMusic(p).find((x) => x.clip.id === mid)
    if (m) return { kind: 'music', target: { kind: 'music', id: mid }, start: m.start, duration: m.clip.duration, label: 'Music', kf: m.clip.kf }
  }
  return null
}

/** The current subject, redrawn when the project or the selection changes. */
export function useKfSubject(): KfSubject | null {
  const state = store.useProjectState()
  const sel = useSelection()
  const music = useMusicSelection()
  void sel
  void music
  return subjectOf(state.project)
}

export const PROP_LABELS: Partial<Record<KfProp, string>> = { volume: 'Volume', x: 'X', y: 'Y', scale: 'Scale', rotation: 'Rotation', opacity: 'Opacity', cropX: 'Crop left', cropY: 'Crop top', cropW: 'Crop width', cropH: 'Crop height', fx: 'Effect strength' }

const round3 = (n: number): number => Math.round(n * 1000) / 1000

/** The playhead on the montage clock. */
export const playheadNow = (): number => activePreview()?.now() ?? 0

/** Item-local time for a montage time, or null when it falls outside the item. */
export function localAt(s: KfSubject, t: number): number | null {
  const l = t - s.start
  return l < -KEY_EPS || l > s.duration + KEY_EPS ? null : round3(Math.min(s.duration, Math.max(0, l)))
}

/** Where the playhead stands on a property's keys. */
export type KeyState = 'none' | 'between' | 'on'
export function keyState(s: KfSubject, prop: KfProp, local: number | null): KeyState {
  const keys = s.kf?.[prop]
  if (!keys?.length) return 'none'
  return local !== null && keyIndex(keys, local) !== -1 ? 'on' : 'between'
}

export type KfCall = { op: 'keyframe.add' | 'keyframe.set' | 'keyframe.remove' | 'keyframe.move'; args: Record<string, unknown> }

/** Checks each call against the result of the ones before it, then applies all of them as one undo step. Returns an error text or null. */
export function kfRun(label: string, calls: KfCall[], coalesce?: string): string | null {
  if (!calls.length) return null
  const ctx = opsContext('user')
  let p = store.getState().project
  for (const c of calls) {
    const def = opByName(c.op)
    if (!def?.apply) return 'Unknown operation.'
    const bad = def.check?.(p, c.args as never, ctx) ?? null
    if (bad) return bad
    p = produce(p, (d) => {
      def.apply!(d, c.args as never, ctx)
    })
  }
  const batch: Batch = { v: 1, label, ops: calls.map((c, i) => ({ id: `k${i}`, op: c.op, args: c.args as Batch['ops'][number]['args'] })) }
  store.edit(label, (d) => applyProjectBatch(d, batch, ctx), coalesce ? { coalesce } : {})
  return null
}

/**
 * Ken Burns (K3) on the given clips, one undo step: `kenburns.apply` (or `.clear` when `mode` is null) per clip.
 * Photos only unless `video`. Returns how many clips were changed and an error text, if any.
 */
export function kenBurnsRun(refs: ClipRef[], mode: KbMode | null, amount: number, seed: number, video: boolean): { count: number; error: string | null } {
  const p = store.getState().project
  const kinds = new Map(p.media.map((m) => [m.id, m.kind]))
  const calls: { op: string; args: Record<string, unknown> }[] = []
  for (const r of refs) {
    const l = locate(p.arrangement, r)
    const kind = l?.clip.sourceId ? kinds.get(l.clip.sourceId) : undefined
    if (!l || !(kind === 'image' || (video && (kind === 'video' || kind === 'gif')))) continue
    if (mode === null && !l.clip.kf) continue
    const where = { scope: 'clip', scene: r.scene, panel: r.panel, id: r.clip, video }
    calls.push(mode === null ? { op: 'kenburns.clear', args: where } : { op: 'kenburns.apply', args: { ...where, mode, amount, seed } })
  }
  if (!calls.length) return { count: 0, error: mode === null ? 'There is no pan and zoom to remove here.' : 'There is no photo here. Tick "videos too" to include videos.' }
  const ctx = opsContext('user')
  let q = p
  for (const c of calls) {
    const def = opByName(c.op)!
    const bad = def.check?.(q, c.args as never, ctx) ?? null
    if (bad) return { count: 0, error: bad }
    q = produce(q, (d) => {
      def.apply!(d, c.args as never, ctx)
    })
  }
  const label = mode === null ? 'Remove pan and zoom' : 'Pan and zoom'
  const batch: Batch = { v: 1, label, ops: calls.map((c, i) => ({ id: `kb${i}`, op: c.op, args: c.args as Batch['ops'][number]['args'] })) }
  store.edit(`${label} (${calls.length} clip${calls.length === 1 ? '' : 's'})`, (d) => applyProjectBatch(d, batch, ctx))
  return { count: calls.length, error: null }
}

const at = (s: KfSubject, prop: KfProp, extra: Record<string, unknown>): Record<string, unknown> => ({ ...s.target, prop, ...extra })
const easingArgs = (e: Easing): Record<string, unknown> => (e.k === 'bezier' && e.b ? { easing: 'bezier', x1: e.b[0], y1: e.b[1], x2: e.b[2], y2: e.b[3] } : { easing: e.k })

// ---- Last edited property (the K key) and the auto-key setting ----

let lastProp: KfProp | null = null
export const markEdited = (prop: KfProp): void => {
  lastProp = prop
}

const AUTO_KEY = 'mm.kfAutoKey'
const autoListeners = new Set<() => void>()
export const getAutoKey = (): boolean => {
  try {
    return localStorage.getItem(AUTO_KEY) !== 'off'
  } catch {
    return true
  }
}
export function setAutoKey(on: boolean): void {
  try {
    localStorage.setItem(AUTO_KEY, on ? 'on' : 'off')
  } catch {
    /* kept for this session only */
  }
  for (const l of autoListeners) l()
}
export function useAutoKey(): boolean {
  return useSyncExternalStore(
    (cb) => {
      autoListeners.add(cb)
      return () => autoListeners.delete(cb)
    },
    getAutoKey
  )
}

// ---- Edits ----

/** The value of a property at item-local `local` (the fallback when it is not animated). */
export const valueAt = (s: KfSubject, prop: KfProp, local: number, fallback = 0): number => sampleKeys(s.kf?.[prop], local, fallback)

/** The diamond: adds a key at the playhead holding the current value, or removes the key there. */
export function toggleKey(s: KfSubject, prop: KfProp, now: number): string | null {
  const local = localAt(s, now)
  if (local === null) return 'Move the playhead onto the selected item first.'
  markEdited(prop)
  const keys = s.kf?.[prop]
  if (keys && keyIndex(keys, local) !== -1) return kfRun(`Remove ${PROP_LABELS[prop] ?? prop} keyframe`, [{ op: 'keyframe.remove', args: at(s, prop, { t: keys[keyIndex(keys, local)].t }) }])
  return kfRun(`Add ${PROP_LABELS[prop] ?? prop} keyframe`, [{ op: 'keyframe.add', args: at(s, prop, { t: local, value: valueAt(s, prop, local) }) }])
}

/** A changed value at the playhead: updates the key there, or (auto-key) adds one when the property is animated. */
export function setValueAtPlayhead(s: KfSubject, prop: KfProp, value: number, now: number, coalesce?: string): string | null {
  const local = localAt(s, now)
  if (local === null) return 'Move the playhead onto the selected item first.'
  markEdited(prop)
  const keys = s.kf?.[prop]
  const label = `${PROP_LABELS[prop] ?? prop} keyframe`
  if (keys && keyIndex(keys, local) !== -1) return kfRun(label, [{ op: 'keyframe.set', args: at(s, prop, { t: keys[keyIndex(keys, local)].t, value }) }], coalesce)
  if (!getAutoKey()) return 'Auto-key is off: press the diamond to add a keyframe here first.'
  return kfRun(label, [{ op: 'keyframe.add', args: at(s, prop, { t: local, value }) }], coalesce)
}

/** The K key: a keyframe for the last property edited (or the first one already animated, or volume). */
export function addKeyForLastEdited(now = playheadNow()): string | null {
  const s = subjectOf(store.getState().project)
  if (!s) return 'Select one clip or piece of music first.'
  const prop = lastProp ?? (Object.keys(s.kf ?? {})[0] as KfProp | undefined) ?? 'volume'
  const local = localAt(s, now)
  if (local === null) return 'Move the playhead onto the selected item first.'
  if (keyState(s, prop, local) === 'on') return null
  return toggleKey(s, prop, now)
}

/** Seeks the playhead to the previous (-1) or next (1) key of a property. */
export function gotoKey(s: KfSubject, prop: KfProp, dir: -1 | 1, now: number): void {
  const keys = s.kf?.[prop] ?? []
  const local = now - s.start
  const hit = dir === 1 ? keys.find((k) => k.t > local + KEY_EPS) : [...keys].reverse().find((k) => k.t < local - KEY_EPS)
  if (hit) activePreview()?.seek(s.start + hit.t)
}

export function setKeyEasing(s: KfSubject, prop: KfProp, t: number, e: Easing, coalesce?: string): string | null {
  return kfRun('Change easing', [{ op: 'keyframe.set', args: at(s, prop, { t, ...easingArgs(cleanEasing(e)) }) }], coalesce)
}

/** One easing for several keys at once (one undo step). */
export function setEasingKeys(s: KfSubject, keys: { prop: KfProp; t: number }[], e: Easing, coalesce?: string): string | null {
  const clean = cleanEasing(e)
  return kfRun('Change easing', keys.map((k) => ({ op: 'keyframe.set' as const, args: at(s, k.prop, { t: k.t, ...easingArgs(clean) }) })), coalesce)
}

export function removeKeys(s: KfSubject, keys: { prop: KfProp; t: number }[]): string | null {
  return kfRun(keys.length === 1 ? 'Remove keyframe' : `Remove ${keys.length} keyframes`, keys.map((k) => ({ op: 'keyframe.remove' as const, args: at(s, k.prop, { t: k.t }) })))
}

/** Moves keys by `delta` seconds (all in one undo step), in an order in which they cannot land on each other. */
export function moveKeys(s: KfSubject, keys: { prop: KfProp; t: number }[], delta: number): string | null {
  if (!keys.length || Math.abs(delta) < KEY_EPS / 2) return null
  const lim = (t: number): number => round3(Math.min(s.duration, Math.max(0, t)))
  const ordered = [...keys].sort((a, b) => (delta > 0 ? b.t - a.t : a.t - b.t))
  return kfRun(
    keys.length === 1 ? 'Move keyframe' : `Move ${keys.length} keyframes`,
    ordered.map((k) => ({ op: 'keyframe.move' as const, args: at(s, k.prop, { t: k.t, to: lim(k.t + delta) }) }))
  )
}

/**
 * Relocate keys in the value/speed graph (SF-2 editor): optional new time and/or value per key, one undo step.
 * Ordered so simultaneous moves cannot collide on the same time. Uses existing `keyframe.move` / `keyframe.set` only.
 */
export function relocateKeys(
  s: KfSubject,
  moves: { prop: KfProp; t: number; to?: number; value?: number }[],
  coalesce?: string
): string | null {
  if (!moves.length) return null
  const limT = (t: number): number => round3(Math.min(s.duration, Math.max(0, t)))
  const calls: KfCall[] = []
  const ordered = [...moves].sort((a, b) => {
    const ta = a.to ?? a.t
    const tb = b.to ?? b.t
    return ta !== tb ? tb - ta : b.t - a.t
  })
  for (const m of ordered) {
    const to = m.to !== undefined ? limT(m.to) : m.t
    const timeChanged = Math.abs(to - m.t) >= KEY_EPS / 2
    if (timeChanged) {
      calls.push({
        op: 'keyframe.move',
        args: at(s, m.prop, m.value !== undefined ? { t: m.t, to, value: m.value } : { t: m.t, to })
      })
    } else if (m.value !== undefined) {
      calls.push({ op: 'keyframe.set', args: at(s, m.prop, { t: m.t, value: m.value }) })
    }
  }
  if (!calls.length) return null
  const label = calls.length === 1 ? 'Edit keyframe' : `Edit ${calls.length} keyframes`
  return kfRun(label, calls, coalesce)
}

/** Value-only edit at an existing key (graph Y-drag / numeric). */
export function setKeyValue(s: KfSubject, prop: KfProp, t: number, value: number, coalesce?: string): string | null {
  return kfRun(`Edit ${PROP_LABELS[prop] ?? prop} keyframe`, [{ op: 'keyframe.set', args: at(s, prop, { t, value }) }], coalesce)
}

let keyClip: KeyClip | null = null
export const hasKeyClip = (): boolean => keyClip !== null
/** The shared key clipboard, also read and written by the arrangement automation lanes (SE-5 cp4). */
export const getKeyClip = (): KeyClip | null => keyClip
export const setKeyClip = (c: KeyClip | null): void => {
  keyClip = c
}

/** Copies keys of the subject into the shared key clipboard (works between clips and music). Returns a short note. */
export function copyKeysOf(s: KfSubject, keys: { prop: KfProp; t: number }[]): string | null {
  const found = allKeys(s).filter((k) => keys.some((x) => x.prop === k.prop && Math.abs(x.t - k.key.t) < KEY_EPS))
  const clip = copyKeys(found)
  if (!clip) return null
  keyClip = clip
  return `Copied ${found.length} keyframe${found.length === 1 ? '' : 's'}`
}

/** Pastes the key clipboard on the subject at the playhead (one undo step). Returns a note or an error text. */
export function pasteKeysOn(s: KfSubject, now = playheadNow()): string | null {
  if (!keyClip) return 'Nothing copied yet.'
  const local = localAt(s, now) ?? 0
  const plan = planPaste(keyClip, s.kind, s.duration, s.kf, local)
  if (!plan.calls.length) return plan.skipped ? 'None of the copied properties can be animated here.' : 'Nothing to paste.'
  const err = kfRun(
    plan.calls.length === 1 ? 'Paste keyframe' : `Paste ${plan.calls.length} keyframes`,
    plan.calls.map((c) => ({ op: c.op, args: at(s, c.prop, { t: c.t, value: c.value, ...easingArgs(cleanEasing(c.e)) }) }))
  )
  if (err) return err
  return `Pasted ${plan.calls.length} keyframe${plan.calls.length === 1 ? '' : 's'}${plan.skipped ? `, skipped ${plan.skipped}` : ''}`
}

/** The keys of a subject as a flat list for drawing. */
export function allKeys(s: KfSubject): { prop: KfProp; key: Keyframe }[] {
  const out: { prop: KfProp; key: Keyframe }[] = []
  for (const [prop, list] of Object.entries(s.kf ?? {}) as [KfProp, Keyframe[]][]) for (const key of list) out.push({ prop, key })
  return out
}
