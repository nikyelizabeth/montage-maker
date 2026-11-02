import { CUT, type RenderSettings, type Transition, type TransitionDefaults, type TransitionKind } from '../types'
import type { Arrangement } from './model'
import { clipFrames, sceneFrames } from './resolve'
import { isShaped, txParams, txProgress, type TxParams } from './txmath'

/**
 * Transitions sit centred on a join: `before` frames of the outgoing picture and `after` frames of
 * the incoming one are mixed. Nothing moves in time, so scene and montage lengths stay the same.
 * Outside its own length a picture freezes: the outgoing one on its last frame, the incoming one
 * on its first. A transition that doesn't leave both pictures at least one frame of their own is
 * flagged and plays as a cut.
 */
export interface Join {
  /** Index of the incoming clip (in its lane) or scene. */
  index: number
  /** Frame where the incoming picture starts: lane frames for clips, output frames for scenes. */
  at: number
  before: number
  after: number
  kind: Exclude<TransitionKind, 'cut'>
  /** Fade colour, #rrggbb. */
  color: string
  /** Settings of a shaped kind (not set for dissolves and fades). */
  params?: TxParams
}

export interface Joins {
  joins: Join[]
  /** Incoming indexes whose transition is longer than the pictures allow (played as a cut). */
  short: number[]
}

export const NO_JOINS: Joins = { joins: [], short: [] }

const validColor = (c: string | undefined): string => (c && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '#000000')

export function transitionDefaults(s: Pick<RenderSettings, 'transitions'>): TransitionDefaults {
  const t = s.transitions
  return { clips: t?.clips ?? CUT, scenes: t?.scenes ?? CUT }
}

/** Frames before and after the join, or null for a cut. At least one frame each side. */
export function transitionSpan(t: Transition | undefined, fps: number): { before: number; after: number } | null {
  if (!t || t.kind === 'cut' || !(t.duration > 0)) return null
  const n = Math.max(2, Math.round(t.duration * fps))
  const before = Math.floor(n / 2)
  return { before, after: n - before }
}

/** Joins between touching pictures, each with the transition into it (also background items, `backgroundSegments`). */
export function planJoins(spans: { f0: number; frames: number; t: Transition | undefined }[], fps: number): Joins {
  const joins: Join[] = []
  const short: number[] = []
  // Frames at the start of each picture already used by the transition into it.
  let usedHead = 0
  for (let i = 0; i < spans.length; i++) {
    const cur = spans[i]
    if (i === 0) {
      usedHead = 0
      continue
    }
    const prev = spans[i - 1]
    const span = transitionSpan(cur.t, fps)
    const touching = prev.f0 + prev.frames === cur.f0
    if (!span || !touching) {
      usedHead = 0
      continue
    }
    if (prev.frames - usedHead - span.before < 1 || cur.frames - span.after < 1) {
      short.push(i)
      usedHead = 0
      continue
    }
    const t = cur.t!
    const kind = t.kind === 'fade' || isShaped(t.kind) ? t.kind : 'dissolve'
    joins.push({ index: i, at: cur.f0, ...span, kind, color: validColor(t.color), ...(isShaped(kind) ? { params: txParams(t) } : {}) })
    usedHead = span.after
  }
  return { joins, short }
}

/** Joins between the clips of one lane (clips that touch; a gap is always a cut). */
export function laneJoins(clips: { start: number; duration: number; hold: number; transition?: Transition }[], fps: number, def: Transition): Joins {
  if (clips.length < 2) return NO_JOINS
  if (def.kind === 'cut' && !clips.some((c) => c.transition && c.transition.kind !== 'cut')) return NO_JOINS
  return planJoins(
    clips.map((c) => ({ ...clipFrames(c, fps), t: c.transition ?? def })),
    fps
  )
}

/** Joins between scenes (output frames). */
export function sceneJoins(a: Arrangement, fps: number, def: Transition): Joins {
  if (a.scenes.length < 2) return NO_JOINS
  if (def.kind === 'cut' && !a.scenes.some((s) => s.transition && s.transition.kind !== 'cut')) return NO_JOINS
  return planJoins(
    a.scenes.map((s) => {
      const { f0, f1 } = sceneFrames(s, fps)
      return { f0, frames: f1 - f0, t: s.transition ?? def }
    }),
    fps
  )
}

/** The join whose transition covers `frame`, if any. */
export function joinAt(joins: Join[], frame: number): Join | null {
  let lo = 0
  let hi = joins.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const j = joins[mid]
    if (frame < j.at - j.before) hi = mid - 1
    else if (frame >= j.at + j.after) lo = mid + 1
    else return j
  }
  return null
}

/** Frames of a picture's own length taken by transitions: at its start (`head`) and end (`tail`). */
export function trimsOf(joins: Join[]): (index: number) => { head: number; tail: number } {
  const byIndex = new Map(joins.map((j) => [j.index, j]))
  return (index) => ({ head: byIndex.get(index)?.after ?? 0, tail: byIndex.get(index + 1)?.before ?? 0 })
}

/**
 * How frame `k` of a transition (0 .. before + after - 1) is drawn. `both`: the incoming picture
 * over the outgoing one at weight `w`. `a`/`b`: one picture under a veil of the fade colour.
 * `shaped`: a shaped kind (`txmath.ts`) at progress `p`. The export uses exactly these weights.
 */
export type Mix = { show: 'both'; w: number } | { show: 'a' | 'b'; veil: number } | { show: 'shaped'; p: number }

export function mixAt(j: Join, k: number): Mix {
  const n = j.before + j.after
  if (isShaped(j.kind)) return { show: 'shaped', p: txProgress(k, n) }
  if (j.kind === 'dissolve') return { show: 'both', w: (k + 1) / (n + 1) }
  if (k < j.before) return { show: 'a', veil: (k + 1) / j.before }
  return { show: 'b', veil: 1 - (k - j.before + 1) / (j.after + 1) }
}

/** FFmpeg `blend` expressions for the same weights. `blend` numbers frames from 1, so `N` is k + 1. */
export const dissolveExpr = (n: number): string => `A+(B-A)*N/${n + 1}`
export const fadeOutExpr = (before: number): string => `A+(B-A)*N/${before}`
export const fadeInExpr = (after: number): string => `A+(B-A)*(1-N/${after + 1})`
