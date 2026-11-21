/**
 * LAY-shot-match: compositing helpers that reuse COLOUR-C3 (`colourMatch` / `clip.matchColour`).
 * No second matcher — only multi-panel batching for “match other panels to this look”.
 */

import type { ClipRef } from '../montage/edit'
import { refKey } from '../montage/edit'
import type { Arrangement } from '../montage/model'
import { labStatsArgs, type LabChannelStats } from './colourMatch'

/** Batch label for one-undo shot match (Ctrl Z restores prior grades). */
export const SHOT_MATCH_BATCH_LABEL = 'Match shots'

export type ShotMatchOp = {
  id: string
  op: 'clip.matchColour'
  args: {
    refs: ClipRef[]
    strength: number
    source: Record<string, number>
    reference: Record<string, number>
  }
}

/**
 * Lead clip (first with sourceId) of every other non-mirror panel in the same scene as `reference`.
 * Used for multi-panel compositing: reference panel keeps its look; others match to it.
 */
export function otherPanelLeadClipRefs(arrangement: Arrangement, reference: ClipRef): ClipRef[] {
  const scene = arrangement.scenes.find((s) => s.id === reference.scene)
  if (!scene) return []
  const out: ClipRef[] = []
  const seen = new Set<string>()
  for (const p of scene.panels) {
    if (p.mirrorOf !== null) continue
    if (p.id === reference.panel) continue
    const clip = p.clips.find((c) => c.sourceId)
    if (!clip) continue
    const ref: ClipRef = { scene: scene.id, panel: p.id, clip: clip.id }
    const k = refKey(ref)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(ref)
  }
  return out
}

/**
 * All sourced clips in other non-mirror panels of the same scene (excludes the reference clip
 * and any other clips on the reference panel).
 */
export function otherSceneClipRefs(arrangement: Arrangement, reference: ClipRef): ClipRef[] {
  const scene = arrangement.scenes.find((s) => s.id === reference.scene)
  if (!scene) return []
  const exclude = refKey(reference)
  const out: ClipRef[] = []
  for (const p of scene.panels) {
    if (p.mirrorOf !== null) continue
    if (p.id === reference.panel) continue
    for (const c of p.clips) {
      if (!c.sourceId) continue
      const ref: ClipRef = { scene: scene.id, panel: p.id, clip: c.id }
      if (refKey(ref) === exclude) continue
      out.push(ref)
    }
  }
  return out
}

export type ShotMatchPair = {
  /** Target clip that receives the editable GradeSpec. */
  target: ClipRef
  source: LabChannelStats
  reference: LabChannelStats
}

/**
 * Build `clip.matchColour` ops for a shot-match batch. Strength ≤0 → empty (caller treats as no-op).
 * Always the C3 op name — never a parallel matcher.
 */
export function buildShotMatchOps(pairs: ShotMatchPair[], strength: number): ShotMatchOp[] {
  const s = typeof strength === 'number' && Number.isFinite(strength) ? strength : 0
  if (s <= 0) return []
  const ops: ShotMatchOp[] = []
  let i = 0
  for (const p of pairs) {
    if (!p.target?.scene || !p.target.panel || !p.target.clip) continue
    if (!p.source || p.source.n < 1 || !p.reference || p.reference.n < 1) continue
    ops.push({
      id: `sm${i++}`,
      op: 'clip.matchColour',
      args: {
        refs: [p.target],
        strength: s,
        source: labStatsArgs(p.source),
        reference: labStatsArgs(p.reference)
      }
    })
  }
  return ops
}

/** True when every op is the C3 colour-match command (guards against a forked matcher). */
export function isShotMatchC3Only(ops: { op: string }[]): boolean {
  return ops.length > 0 && ops.every((o) => o.op === 'clip.matchColour')
}
