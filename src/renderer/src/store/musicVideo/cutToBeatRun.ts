/**
 * "Cut to beat" for the Music Video timeline (K7 checkpoint 1): moves the cuts the user already has onto the song's beat grid.
 * One `trim.cutToBeat` operation = ONE undo step. Beats are the song's tempo-map beats (the same ones the assists bar uses);
 * nothing is generated or scored.
 */
import { OPS_VERSION } from '../../../../shared/oplayer/types'
import type { BeatStep } from '../../../../shared/montage/cutToBeat'
import { applyProjectOps } from '../ops'
import { selectedRefs } from '../selection'

export type CutScope = 'all' | 'selection'

export interface CutToBeatSettings {
  step: BeatStep
  /** 0..1. */
  strength: number
  /** Farthest a cut may move, seconds; 0 = no limit. */
  tolerance: number
  scope: CutScope
}

export const DEFAULT_CUT_TO_BEAT: CutToBeatSettings = { step: 1, strength: 1, tolerance: 0, scope: 'all' }

/** Scenes that hold the selected clips (empty when nothing is selected). */
export function selectedSceneIds(): string[] {
  return [...new Set(selectedRefs().map((r) => r.scene))]
}

const secs = (list: readonly number[]): string => list.map((t) => t.toFixed(4)).join(',')

/** Runs the operation. Returns the message to show: what moved, or why nothing did. */
export function runCutToBeat(s: CutToBeatSettings, beats: readonly number[], beatsPerBar: number): string {
  if (beats.length === 0) return 'No beats to cut to: the song has no tempo map yet.'
  let sceneIds: string[] | undefined
  if (s.scope === 'selection') {
    sceneIds = selectedSceneIds()
    if (sceneIds.length === 0) return 'Select a clip first, or choose All scenes.'
  }
  const args: Record<string, unknown> = {
    step: String(s.step),
    strength: s.strength,
    tolerance: s.tolerance,
    beats: secs(beats),
    beatsPerBar,
    ...(sceneIds ? { sceneIds } : {})
  }
  const r = applyProjectOps({ v: OPS_VERSION, label: 'Cut to beat', ops: [{ id: 'c1', op: 'trim.cutToBeat', args }] }, 'user')
  if (!r.ok) return r.error || 'Could not cut to the beat.'
  const e = r.plan.outcomes[0]?.effect?.facts?.[0]
  return e ? `Cut to beat: ${e}` : 'Cut to beat done (Ctrl+Z undoes it).'
}
