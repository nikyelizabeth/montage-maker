/**
 * Shared keyframe clipboard (SE-5): copy keys from one item (a video clip, a panel, a piece of music) and paste them on
 * another, at the playhead. Pure logic; the renderer turns the plan into `keyframe.add` / `keyframe.set` ops (one undo step).
 * Properties the target cannot animate (e.g. X on a piece of music) are skipped and counted, never silently dropped.
 */
import { KEY_EPS, KF_ALLOWED, MAX_KEYS, clampKfValue, keyIndex, type Easing, type Keyframe, type KeyframeMap, type KfKind, type KfProp } from './keyframes'

export interface ClipKey {
  /** A keyframe property, or `pan` (audio automation only; video items skip it when pasting). */
  prop: KfProp | 'pan'
  /** Seconds after the earliest copied key. */
  dt: number
  v: number
  e: Easing
}
export interface KeyClip {
  keys: ClipKey[]
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000

/** Copies keys; times become relative to the earliest one. Null when nothing is selected. */
export function copyKeys(keys: readonly { prop: KfProp; key: Keyframe }[]): KeyClip | null {
  if (!keys.length) return null
  const t0 = Math.min(...keys.map((k) => k.key.t))
  return { keys: keys.map((k) => ({ prop: k.prop, dt: round3(k.key.t - t0), v: k.key.v, e: { ...k.key.e, ...(k.key.e.b ? { b: [...k.key.e.b] as [number, number, number, number] } : {}) } })) }
}

export interface PastePlan {
  calls: { op: 'keyframe.add' | 'keyframe.set'; prop: KfProp; t: number; value: number; e: Easing }[]
  /** Keys not pasted because the target cannot animate that property, or they fall after the item's end, or the limit was reached. */
  skipped: number
}

/** Plans pasting `clip` into an item of `kind`/`duration` with `existing` keys, starting at item-local time `at`. */
export function planPaste(clip: KeyClip, kind: KfKind, duration: number, existing: KeyframeMap | undefined, at: number): PastePlan {
  const allowed = KF_ALLOWED[kind]
  const start = Math.min(duration, Math.max(0, round3(at)))
  const counts = new Map<KfProp, number>()
  const calls: PastePlan['calls'] = []
  let skipped = 0
  for (const k of clip.keys) {
    const t = round3(start + k.dt)
    if (k.prop === 'pan' || !allowed.includes(k.prop) || t > duration + KEY_EPS) {
      skipped++
      continue
    }
    const have = existing?.[k.prop]
    const replaces = keyIndex(have, t) !== -1 || calls.some((c) => c.prop === k.prop && Math.abs(c.t - t) < KEY_EPS)
    const n = counts.get(k.prop) ?? have?.length ?? 0
    if (!replaces && n >= MAX_KEYS) {
      skipped++
      continue
    }
    if (!replaces) counts.set(k.prop, n + 1)
    const prior = calls.findIndex((c) => c.prop === k.prop && Math.abs(c.t - t) < KEY_EPS)
    const call = { op: (keyIndex(have, t) !== -1 ? 'keyframe.set' : 'keyframe.add') as 'keyframe.add' | 'keyframe.set', prop: k.prop, t, value: clampKfValue(k.prop, k.v), e: k.e }
    if (prior !== -1) calls[prior] = call
    else calls.push(call)
  }
  return { calls, skipped }
}
