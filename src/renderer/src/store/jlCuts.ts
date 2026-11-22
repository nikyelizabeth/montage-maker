import { locate, settleEdits, type ClipRef } from '../../../shared/montage/edit'
import type { Arrangement, ClipInstance } from '../../../shared/montage/model'
import { jlLimits, jlOf, jlRefusal, setClipJL } from '../../../shared/montage/jl'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { applyProjectOps } from './ops'
import { scopeRefs } from './clipEdits'
import * as store from './project'

/** Seconds one Shift+J / Shift+L press moves the sound; a second press removes it (a toggle). */
export const JL_STEP = 1

export type JLSide = 'in' | 'out'

/** One selected clip's J/L state and room (for the inspector and the commands). Null when it cannot have one. */
export function jlStateOf(ref: ClipRef): { audioIn: number; audioOut: number; maxIn: number; maxOut: number; why: string | null } | null {
  const p = store.getState().project
  const l = locate(p.arrangement, ref)
  if (!l) return null
  const item = p.media.find((m) => m.id === l.clip.sourceId)
  const why = jlRefusal(l.clip, !!item && item.kind === 'video' && item.hasAudio !== false)
  const lim = jlLimits(l.clip, item?.naturalDuration ?? null)
  return { ...jlOf(l.clip), maxIn: lim.maxIn, maxOut: lim.maxOut, why }
}

/** Sets J and/or L on the refs: one batch = one undo step. Returns an error text, or null. */
export function setJL(refs: ClipRef[], change: { audioIn?: number; audioOut?: number }): string | null {
  const ok = refs.filter((r) => !jlStateOf(r)?.why)
  if (!ok.length) return (refs[0] && jlStateOf(refs[0])?.why) || 'Select a video clip with sound first.'
  const label = change.audioIn !== undefined && change.audioOut === undefined ? 'J cut' : change.audioOut !== undefined && change.audioIn === undefined ? 'L cut' : 'Sound offset'
  const r = applyProjectOps(
    { v: OPS_VERSION, label, ops: ok.map((ref, i) => ({ id: `o${i}`, op: 'jl.set', args: { ref, ...change } })) },
    'user'
  )
  return r.ok ? null : r.error || 'Could not change the sound offset.'
}

/**
 * Live J/L edge drag: every call replaces the previous one (same coalesce key), so the whole drag is one undo
 * step. `delta` is seconds the dragged sound edge moved in time; the offset is re-clamped to the handles.
 */
export function jlDrag(drag: string, ref: ClipRef, original: ClipInstance, side: JLSide, delta: number): void {
  const p = store.getState().project
  const l = locate(p.arrangement, ref)
  if (!l) return
  const item = p.media.find((m) => m.id === l.clip.sourceId)
  const natural = item?.naturalDuration ?? null
  const base = jlOf(original)
  store.edit(
    'Move sound edge',
    (d) => {
      const at = locate(d.arrangement as Arrangement, ref)
      if (!at) return
      setClipJL(at.clip, side === 'in' ? { audioIn: base.audioIn - delta } : { audioOut: base.audioOut + delta }, natural)
      settleEdits(d.arrangement as Arrangement, d.render.fps)
    },
    { coalesce: `jl:${drag}`, sticky: true }
  )
}

/** Removes the cut from the refs (one undo step). */
export function clearJL(refs: ClipRef[]): string | null {
  if (!refs.length) return 'Select a clip first.'
  const r = applyProjectOps({ v: OPS_VERSION, label: 'Clear J/L cut', ops: [{ id: 'o1', op: 'jl.clear', args: { refs } }] }, 'user')
  return r.ok ? null : r.error || 'Could not clear the cut.'
}

/**
 * Shift+J / Shift+L on the selected clips: a clip with no cut on that side gets `JL_STEP` seconds (less when the
 * source handle is shorter); one that already has it loses it. Returns a message when nothing could be done.
 */
export function toggleJL(side: JLSide): string | null {
  const refs = scopeRefs('selected')
  if (!refs.length) return 'Select a clip first.'
  const key = side === 'in' ? 'audioIn' : 'audioOut'
  const states = refs.map((r) => ({ r, s: jlStateOf(r) })).filter((x) => x.s && !x.s.why)
  if (!states.length) return jlStateOf(refs[0])?.why ?? 'Select a video clip with sound first.'
  const allHave = states.every((x) => (x.s as NonNullable<typeof x.s>)[key] > 0)
  if (allHave) return setJL(states.map((x) => x.r), { [key]: 0 })
  const room = Math.min(...states.map((x) => (side === 'in' ? (x.s as NonNullable<typeof x.s>).maxIn : (x.s as NonNullable<typeof x.s>).maxOut)))
  if (room < 0.04) return side === 'in' ? 'No video before this clip’s start to bring the sound in early.' : 'No video after this clip’s end to let the sound play on.'
  return setJL(states.map((x) => x.r), { [key]: Math.min(JL_STEP, room) })
}
