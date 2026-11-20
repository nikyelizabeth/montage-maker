/**
 * Cut to the beat (K7 / R14-cut-beat-K7). Pure arrangement mutation: moves each edit between two neighbouring
 * clips of a lane onto the song's beat grid ("Snap to beats" applied to cuts the user already has; nothing is
 * generated, scored or reordered). Reuses `rollTrim`, so lane lengths, source handles, locked lanes and
 * sync-locks behave exactly as a manual roll; callers wrap the whole call in ONE oplayer op (one undo step).
 *
 * Grid: `step` 1 / 2 / 4 = every Nth beat counted from the first beat; 'bar' = the downbeats (or every
 * `beatsPerBar` beats when no downbeats are known). Strength 0..1 moves a cut that fraction of the way to its
 * target (1 = on the beat); tolerance is the farthest a cut may move, in seconds (0 or less = no limit).
 * Times are program seconds (scene.start - panel.offset + clip.start + clip.duration).
 */
import type { Arrangement } from './model'
import type { ClipRef } from './edit'
import { editFrameLen, snapEditSeconds } from './edit'
import { rollTrim, type MediaById } from './trim'

export type BeatStep = 1 | 2 | 4 | 'bar'

export interface CutToBeatOptions {
  step: BeatStep
  /** 0..1: fraction of the way to the beat (default 1). */
  strength?: number
  /** Farthest a cut may move, seconds; <= 0 means unlimited (default). */
  toleranceSeconds?: number
  /** Beat times, seconds, sorted ascending. */
  beats: readonly number[]
  /** Subset of `beats` that start a bar (seconds). Empty = every `beatsPerBar` beats. */
  downbeats?: readonly number[]
  beatsPerBar?: number
  fps: number
  /** Limit to these scene ids (default: all scenes). */
  sceneIds?: readonly string[]
}

export interface CutToBeatResult {
  /** Cuts moved. */
  moved: number
  /** Cuts already within half a frame of their target. */
  already: number
  /** Cuts left alone because the nearest target was beyond the tolerance. */
  outOfTolerance: number
  /** Cuts a roll refused (locked lane, source handle, neighbour too short...). */
  refused: number
  /** Largest move applied, seconds (0 when none). */
  maxMove: number
}

/** Parses comma-separated seconds (the op wire form); non-finite or negative entries are dropped, result sorted. */
export function parseSeconds(csv: string): number[] {
  return csv
    .split(',')
    .filter((s) => s.trim() !== '')
    .map((s) => Number(s))
    .filter((n) => s_ok(n))
    .sort((x, y) => x - y)
}
const s_ok = (n: number): boolean => Number.isFinite(n) && n >= 0

/** The grid a step snaps to. */
export function beatGrid(beats: readonly number[], downbeats: readonly number[], beatsPerBar: number, step: BeatStep): number[] {
  if (step === 1) return [...beats]
  if (step === 'bar') {
    if (downbeats.length > 0) return [...downbeats]
    const n = Math.max(1, Math.floor(beatsPerBar))
    return beats.filter((_b, i) => i % n === 0)
  }
  return beats.filter((_b, i) => i % step === 0)
}

function nearest(list: readonly number[], x: number): number | null {
  if (list.length === 0) return null
  let lo = 0
  let hi = list.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (list[mid] < x) lo = mid
    else hi = mid
  }
  return Math.abs(list[lo] - x) <= Math.abs(list[hi] - x) ? list[lo] : list[hi]
}

/** Moves the cuts of `a` toward the beat grid. Mutates `a`; returns what happened. */
export function cutToBeat(a: Arrangement, o: CutToBeatOptions, media: MediaById): CutToBeatResult {
  const res: CutToBeatResult = { moved: 0, already: 0, outOfTolerance: 0, refused: 0, maxMove: 0 }
  const strength = Math.min(1, Math.max(0, o.strength ?? 1))
  if (strength === 0) return res
  const tol = o.toleranceSeconds ?? 0
  const grid = beatGrid(o.beats, o.downbeats ?? [], o.beatsPerBar ?? 4, o.step)
  if (grid.length === 0) return res
  const half = editFrameLen(o.fps) / 2
  for (const scene of a.scenes) {
    if (o.sceneIds && !o.sceneIds.includes(scene.id)) continue
    for (const panel of scene.panels) {
      if (panel.mirrorOf !== null) continue
      // Clips shift only by their own roll partners, so walk by id and re-read the position each time.
      for (let i = 0; i < panel.clips.length - 1; i++) {
        const left = panel.clips[i]
        const cut = scene.start - panel.offset + left.start + left.duration
        const target = nearest(grid, cut)
        if (target === null) continue
        const dist = target - cut
        if (Math.abs(dist) <= half) {
          res.already++
          continue
        }
        if (tol > 0 && Math.abs(dist) > tol) {
          res.outOfTolerance++
          continue
        }
        const want = snapEditSeconds(dist * strength, o.fps)
        if (Math.abs(want) < half) {
          res.already++
          continue
        }
        const ref: ClipRef = { scene: scene.id, panel: panel.id, clip: left.id }
        const r = rollTrim(a, ref, want, o.fps, media)
        if (r.ok && Math.abs(r.report.applied) > 0) {
          res.moved++
          res.maxMove = Math.max(res.maxMove, Math.abs(r.report.applied))
        } else res.refused++
      }
    }
  }
  return res
}
