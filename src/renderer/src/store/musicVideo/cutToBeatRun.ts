/**
 * "Cut to beat" for the Music Video timeline (K7 checkpoint 1): moves the cuts the user already has onto the song's beat grid.
 * One `trim.cutToBeat` operation = ONE undo step. Beats are the song's tempo-map beats (the same ones the assists bar uses);
 * nothing is generated or scored. Guided creation (cp3) reuses `withGuidedCutToBeat` to align planned scene lengths and append
 * the same op so Apply stays one undo group.
 */
import { OPS_VERSION, type Batch } from '../../../../shared/oplayer/types'
import { alignSceneDurations, beatGrid, type BeatStep } from '../../../../shared/montage/cutToBeat'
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

/** The `trim.cutToBeat` limit on its comma-separated `beats` text (oplayer/defs.ts). */
export const CUT_TO_BEAT_MAX_CHARS = 400_000

export const tooManyBeats = (n: number): string =>
  `This song has too many beats to cut to at once (${n.toLocaleString('en-US')}). Cut to beat works with songs of up to about 40,000 beats.`

/** Shown when there are no beats (bar button tooltip, Ctrl K note). */
export const NO_BEATS_REASON = 'No beats: the song has no tempo map yet.'

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/**
 * One short line for the assists-bar note from the operation's fact
 * ("Moved 3, already on the beat 0, out of tolerance 0, refused 0"): zero counts left out, no jargon.
 */
export function cutToBeatNote(fact: string | undefined): string {
  const m = fact ? /Moved (\d+), already on the beat (\d+), out of tolerance (\d+), refused (\d+)/.exec(fact) : null
  if (!m) return 'Cuts moved onto the beat (Ctrl+Z undoes it).'
  const [moved, already, far, blocked] = m.slice(1).map(Number) as [number, number, number, number]
  const rest = [far ? `${far} too far (At most)` : '', blocked ? `${blocked} could not move` : ''].filter(Boolean)
  if (moved === 0 && rest.length === 0) return already ? 'Nothing to move: every cut is already on the beat' : 'Nothing to move: no cuts yet'
  const head = moved ? `Moved ${plural(moved, 'cut', 'cuts')} onto the beat` : 'Moved no cuts'
  return [head, ...rest].join(' · ')
}

/**
 * Guided "cut to the beat": rewrite `scene.add` durations onto the beat grid (total length kept), then append one
 * `trim.cutToBeat` op so clip cuts and any leftover scene joins snap when Apply runs. Empty beats = unchanged.
 */
export function withGuidedCutToBeat(parts: Batch[], beats: readonly number[], beatsPerBar: number, fps: number): Batch[] {
  if (beats.length === 0 || parts.length === 0) return parts
  const out: Batch[] = parts.map((b) => ({ ...b, ops: b.ops.map((o) => ({ ...o, args: { ...o.args } })) }))
  const sceneOps = out.flatMap((b) => b.ops.filter((o) => o.op === 'scene.add'))
  if (sceneOps.length) {
    const durs = sceneOps.map((o) => Number(o.args.duration) || 0)
    const aligned = alignSceneDurations(durs, beatGrid(beats, [], beatsPerBar, 1), fps)
    sceneOps.forEach((o, i) => {
      o.args.duration = aligned[i]
    })
  }
  const last = out[out.length - 1]!
  const cut = {
    id: `o${last.ops.length + 1}`,
    op: 'trim.cutToBeat',
    args: {
      step: '1',
      strength: 1,
      tolerance: 0,
      beats: secs(beats),
      beatsPerBar
    }
  }
  last.ops = [...last.ops, cut]
  if (!/cut to beat/i.test(last.label)) last.label = `${last.label} + cut to beat`
  return out
}

/** Runs the operation. Returns the message to show: what moved, or why nothing did. */
export function runCutToBeat(s: CutToBeatSettings, beats: readonly number[], beatsPerBar: number): string {
  if (beats.length === 0) return NO_BEATS_REASON
  let sceneIds: string[] | undefined
  if (s.scope === 'selection') {
    sceneIds = selectedSceneIds()
    if (sceneIds.length === 0) return 'Select a clip first, or choose All scenes.'
  }
  const list = secs(beats)
  // L16: the operation takes at most CUT_TO_BEAT_MAX_CHARS of beat text; say so instead of a generic refusal.
  if (list.length > CUT_TO_BEAT_MAX_CHARS) return tooManyBeats(beats.length)
  const args: Record<string, unknown> = {
    step: String(s.step),
    strength: s.strength,
    tolerance: s.tolerance,
    beats: list,
    beatsPerBar,
    ...(sceneIds ? { sceneIds } : {})
  }
  const r = applyProjectOps({ v: OPS_VERSION, label: 'Cut to beat', ops: [{ id: 'c1', op: 'trim.cutToBeat', args }] }, 'user')
  if (!r.ok) return r.error || 'Could not cut to the beat.'
  return cutToBeatNote(r.plan.outcomes[0]?.effect?.facts?.[0])
}
