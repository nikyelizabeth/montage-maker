import { useSyncExternalStore } from 'react'
import { settleEdits } from '../../../../shared/montage/edit'
import type { Arrangement } from '../../../../shared/montage/model'
import * as store from '../project'
import { HIT_EFFECT_LABEL, applyHitEffects, hitKey, hitTransition, type HitApplyResult, type HitEffect, type HitSensitivity } from './cmWave2'

/**
 * Music Video hits lane (CM-4) view state: whether the lane shows, the sensitivity, the effect to apply, which section
 * "Apply" covers and the hits the user switched off. UI state for this window session only; nothing here is saved, so
 * showing the lane or switching a hit off never changes the project or its undo history. Only `applyHits` edits.
 */
export interface HitState {
  show: boolean
  sensitivity: HitSensitivity
  effect: HitEffect
  /** Section `from` time (as a hitKey) that Apply covers, or 'all'. */
  section: string
  /** hitKey of each hit switched off. */
  skipped: ReadonlySet<string>
}

let state: HitState = { show: false, sensitivity: 'medium', effect: 'zoom', section: 'all', skipped: new Set() }
const listeners = new Set<() => void>()
const emit = (next: HitState): void => {
  state = next
  listeners.forEach((l) => l())
}

export const getHits = (): HitState => state
export const useHits = (): HitState =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => state
  )

export function setHits(patch: Partial<Omit<HitState, 'skipped'>>): void {
  emit({ ...state, ...patch })
}

/** Switches one hit off (or back on). */
export function toggleHit(t: number): void {
  const skipped = new Set(state.skipped)
  const k = hitKey(t)
  if (skipped.has(k)) skipped.delete(k)
  else skipped.add(k)
  emit({ ...state, skipped })
}

/** Switches every hit back on. */
export function restoreHits(): void {
  emit({ ...state, skipped: new Set() })
}

/**
 * Puts the chosen effect on the picture at each of `times` (seconds) in ONE undo step ("Hit effects: Zoom on 12 hits").
 * A hit on a scene edge, a title card or a filler is skipped (`applyHitEffects`).
 * `beatLen` is the song's beat length in seconds (0 when unknown). Returns what was done; nothing changes when no hit
 * has footage under it.
 */
export function applyHits(times: readonly number[], effect: HitEffect, beatLen: number): HitApplyResult {
  const p = store.getState().project
  const items = new Map(p.media.map((m) => [m.id, m]))
  // Dry run on a copy first, so a no-op never adds an empty undo step.
  const probe = applyHitEffects(structuredClone(p.arrangement) as Arrangement, times, hitTransition(effect, beatLen, p.render.fps), p.render.fps, items)
  if (!probe.applied) return probe
  let res = probe
  store.edit(`Hit effects: ${HIT_EFFECT_LABEL[effect]} on ${probe.applied} ${probe.applied === 1 ? 'hit' : 'hits'}`, (d) => {
    res = applyHitEffects(d.arrangement as Arrangement, times, hitTransition(effect, beatLen, d.render.fps), d.render.fps, items)
    settleEdits(d.arrangement as Arrangement, d.render.fps)
  })
  return res
}
