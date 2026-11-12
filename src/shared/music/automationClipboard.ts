/**
 * Clipboard between video keyframes and audio automation (SE-5 cp4). Both use the shared `KeyClip` (seconds relative to the
 * earliest key), so volume keys copied from a clip paste onto a track's volume curve and back. Time goes through the tempo map
 * for musical curves (ticks <-> samples <-> seconds); absolute curves use samples directly. Pure: the renderer sends the
 * resulting commands as one batch (one undo step).
 */
import type { Easing } from '../montage/keyframes'
import type { ClipKey, KeyClip } from '../montage/keyClipboard'
import { AUTOMATION_CAPS, type AutomationCurve } from './automation'
import { automationRange, type AutomationCommand } from './automationOps'
import type { TempoMap } from './timebase'

const round3 = (n: number): number => Math.round(n * 1000) / 1000
const cloneEasing = (e: Easing): Easing => ({ ...e, ...(e.b ? { b: [...e.b] as [number, number, number, number] } : {}) })

const posToSample = (c: AutomationCurve, pos: number, tempo?: TempoMap): number | null => (c.anchor === 'absolute' ? pos : tempo ? tempo.ticksToSamples(pos) : null)
const sampleToPos = (c: AutomationCurve, sample: number, tempo?: TempoMap): number | null => (c.anchor === 'absolute' ? Math.max(0, Math.round(sample)) : tempo ? Math.max(0, Math.round(tempo.samplesToTicks(Math.max(0, sample)))) : null)

/** Copies the points at `positions` of a curve; null when none match or a musical curve has no tempo map. */
export function copyAutomationPoints(c: AutomationCurve, positions: readonly number[], sr: number, tempo?: TempoMap): KeyClip | null {
  const want = new Set(positions)
  const picked = c.points.filter((p) => want.has(p.pos))
  if (!picked.length || sr <= 0) return null
  const secs: number[] = []
  for (const p of picked) {
    const s = posToSample(c, p.pos, tempo)
    if (s === null) return null
    secs.push(s / sr)
  }
  const t0 = Math.min(...secs)
  const keys: ClipKey[] = picked.map((p, i) => ({ prop: c.prop as ClipKey['prop'], dt: round3(secs[i] - t0), v: p.v, e: cloneEasing(p.e) }))
  return { keys }
}

export interface AutomationPastePlan {
  commands: AutomationCommand[]
  /** Keys not pasted: another property than the curve's, or the curve is full. */
  skipped: number
}

/** Plans pasting `clip` onto `curve` with its first key at sample `atSample`. Same property only; the rest is counted as skipped. */
export function planAutomationPaste(clip: KeyClip, curve: AutomationCurve, atSample: number, sr: number, tempo?: TempoMap): AutomationPastePlan {
  const commands: AutomationCommand[] = []
  const used = new Set(curve.points.map((p) => p.pos))
  let count = curve.points.length
  let skipped = 0
  const r = automationRange(curve.prop)
  for (const k of clip.keys) {
    if (k.prop !== curve.prop) {
      skipped++
      continue
    }
    const pos = sampleToPos(curve, atSample + k.dt * sr, tempo)
    if (pos === null) {
      skipped++
      continue
    }
    const v = Math.min(r.max, Math.max(r.min, k.v))
    if (used.has(pos)) {
      // Replacing an existing point (or one just planned): the later one wins.
      const i = commands.findIndex((c) => (c.op === 'automationAddPoint' || c.op === 'automationSetPoint') && c.pos === pos)
      const cmd: AutomationCommand = i !== -1 && commands[i].op === 'automationAddPoint' ? { op: 'automationAddPoint', curveId: curve.id, pos, v, e: cloneEasing(k.e) } : { op: 'automationSetPoint', curveId: curve.id, pos, v, e: cloneEasing(k.e) }
      if (i !== -1) commands[i] = cmd
      else commands.push(cmd)
      continue
    }
    if (count >= AUTOMATION_CAPS.points) {
      skipped++
      continue
    }
    used.add(pos)
    count++
    commands.push({ op: 'automationAddPoint', curveId: curve.id, pos, v, e: cloneEasing(k.e) })
  }
  return { commands, skipped }
}
