/**
 * Cut to the beat (K7 / R14-cut-beat-K7). Pure arrangement mutation: moves each edit between two neighbouring
 * clips of a lane onto the song's beat grid, then rolls scene boundaries (joins between consecutive scenes) the
 * same way so scene starts land on the grid. Transitions stay centred on those joins, so their midpoints follow
 * the beats. Nothing is generated, scored or reordered. Clip rolls reuse `rollTrim` (lane lengths, source handles,
 * locked lanes and sync-locks behave as a manual roll); scene rolls redistribute duration between neighbours so the
 * montage length is unchanged. Callers wrap the whole call in ONE oplayer op (one undo step).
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
  /** Cuts moved (clip–clip rolls + scene-boundary rolls). */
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

/** Nearest beat-grid end for an inserted scene that starts at `start`; length stays at least one frame. */
export function snapInsertedSceneLength(start: number, duration: number, grid: readonly number[], fps: number): number {
  const frame = editFrameLen(fps)
  if (!(duration > 0) || !Number.isFinite(start)) return Math.max(frame, snapEditSeconds(Math.max(frame, duration || frame), fps))
  const end = start + duration
  const target = nearest(grid, end)
  const raw = target === null ? duration : Math.max(frame, target - start)
  return snapEditSeconds(raw, fps)
}

/**
 * Redistributes successive scene lengths so each start after the first lands on the beat grid while the sum of
 * durations is preserved (last scene absorbs the leftover). Used by guided creation and as a pure preview of what
 * `cutToBeat` scene rolls aim for.
 */
export function alignSceneDurations(durs: readonly number[], grid: readonly number[], fps: number): number[] {
  const frame = editFrameLen(fps)
  if (durs.length === 0) return []
  if (durs.length === 1 || grid.length === 0) return durs.map((d) => snapEditSeconds(Math.max(frame, d), fps))
  const total = durs.reduce((s, d) => s + d, 0)
  const out: number[] = []
  let t = 0
  for (let i = 0; i < durs.length - 1; i++) {
    const natural = t + durs[i]
    const target = nearest(grid, natural) ?? natural
    // Keep enough length for every later scene (at least one frame each).
    const maxEnd = total - frame * (durs.length - 1 - i)
    const minEnd = t + frame
    const end = snapEditSeconds(Math.min(maxEnd, Math.max(minEnd, target)), fps)
    out.push(snapEditSeconds(Math.max(frame, end - t), fps))
    t += out[i]
  }
  out.push(snapEditSeconds(Math.max(frame, total - t), fps))
  return out
}

/** Retimes scene.start from current durations; montage length = sum. */
function retime(a: Arrangement): void {
  let t = 0
  for (const s of a.scenes) {
    s.start = t
    t += s.duration
  }
  a.duration = t
  a.edited = true
}

/** A scene the roll may not change: app-owned with an edit lock, or any of its lanes locked. */
const sceneLocked = (s: Arrangement['scenes'][number]): boolean =>
  !!s.card?.owner?.lock.includes('edit') || s.panels.some((p) => !!p.locked)

/**
 * Rolls the join between scene[index-1] and scene[index] by `want` seconds (positive = later). Both scenes keep at
 * least one frame; total montage length is unchanged. A real roll (REVIEW-1.6.17 M6): the right scene's lanes start
 * later (or earlier) into their own content by the same amount, so every clip cut inside it stays where it was in
 * program time (cuts already on the beat stay there). Refused for locked scenes / lanes; an earlier move is capped
 * by the right lanes' offsets (no lane can start before its own first frame).
 */
function rollSceneBoundary(a: Arrangement, index: number, want: number, fps: number): number {
  if (index <= 0 || index >= a.scenes.length) return 0
  const left = a.scenes[index - 1]
  const right = a.scenes[index]
  if (sceneLocked(left) || sceneLocked(right)) return 0
  const frame = editFrameLen(fps)
  const maxPos = Math.max(0, right.duration - frame)
  // Lanes with clips cannot start before their first frame; empty lanes (cards, fillers) have no limit.
  const filled = right.panels.filter((p) => p.clips.length > 0)
  const headroom = filled.length ? Math.min(...filled.map((p) => Math.max(0, p.offset))) : Infinity
  const maxNeg = Math.max(0, Math.min(left.duration - frame, headroom))
  let applied = snapEditSeconds(want, fps)
  if (applied > maxPos) applied = snapEditSeconds(maxPos, fps)
  if (applied < -maxNeg) applied = -Math.floor(maxNeg / frame + 1e-9) * frame
  if (Math.abs(applied) < frame / 2) return 0
  left.duration = snapEditSeconds(left.duration + applied, fps)
  right.duration = snapEditSeconds(right.duration - applied, fps)
  for (const p of right.panels) p.offset = Math.max(0, p.offset + applied)
  retime(a)
  return applied
}

function consider(
  res: CutToBeatResult,
  cut: number,
  grid: readonly number[],
  strength: number,
  tol: number,
  half: number,
  fps: number,
  apply: (want: number) => number
): void {
  const target = nearest(grid, cut)
  if (target === null) return
  const dist = target - cut
  if (Math.abs(dist) <= half) {
    res.already++
    return
  }
  if (tol > 0 && Math.abs(dist) > tol) {
    res.outOfTolerance++
    return
  }
  const want = snapEditSeconds(dist * strength, fps)
  if (Math.abs(want) < half) {
    res.already++
    return
  }
  const applied = apply(want)
  if (Math.abs(applied) > 0) {
    res.moved++
    res.maxMove = Math.max(res.maxMove, Math.abs(applied))
  } else res.refused++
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
  const inScope = (id: string): boolean => !o.sceneIds || o.sceneIds.includes(id)

  // 1) Clip–clip cuts inside each panel lane (unchanged behaviour).
  for (const scene of a.scenes) {
    if (!inScope(scene.id)) continue
    for (const panel of scene.panels) {
      if (panel.mirrorOf !== null) continue
      // Clips shift only by their own roll partners, so walk by id and re-read the position each time.
      for (let i = 0; i < panel.clips.length - 1; i++) {
        const left = panel.clips[i]
        const cut = scene.start - panel.offset + left.start + left.duration
        consider(res, cut, grid, strength, tol, half, o.fps, (want) => {
          const ref: ClipRef = { scene: scene.id, panel: panel.id, clip: left.id }
          const r = rollTrim(a, ref, want, o.fps, media)
          return r.ok ? r.report.applied : 0
        })
      }
    }
  }

  // 2) Scene boundaries: roll duration between neighbours so scene starts land on the grid; total length unchanged.
  //    Transition joins are centred on these starts (`sceneJoins`), so their midpoints follow the beats.
  for (let i = 1; i < a.scenes.length; i++) {
    const left = a.scenes[i - 1]
    const right = a.scenes[i]
    if (!inScope(left.id) && !inScope(right.id)) continue
    // Re-read start after earlier rolls.
    const cut = right.start
    consider(res, cut, grid, strength, tol, half, o.fps, (want) => rollSceneBoundary(a, i, want, o.fps))
  }

  return res
}
