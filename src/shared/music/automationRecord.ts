/**
 * Automation recording (DAW-E7b cp3). Feeds UI gestures (touch / move / release, transport start/stop) through the pure mode
 * state machine (`automationModes.ts`) and collects the values that `applyMode` marks for recording. A gesture ends when
 * recording stops (touch: release; write / latch: transport stop) and becomes ONE `batch` music command, so one undo step.
 * Pure: no UI, no IO, nothing here mutates the project.
 */
import { automationRange, type AutomationAnchor, type AutomationCurve, type AutomationParamRef, type AutomationProp } from './automation'
import { applyMode, initialModeState, stepMode, type AutomationMode, type ModeEvent, type ModeOutput, type ModeState } from './automationModes'
import { posAtSample } from './automationLane'
import type { AutomationCommand } from './automationOps'
import type { MusicCommand } from './model'
import type { TempoMap } from './timebase'

/** At most this many points per recorded gesture (thinned evenly before that). */
export const RECORD_MAX_POINTS = 1024

export interface RecordedPoint { sample: number; v: number }
export interface RecordedGesture { mode: AutomationMode; points: RecordedPoint[] }

/**
 * One lane's recorder. `push` runs an event at a timeline sample with the lane's read value there; it returns what the lane
 * contributes now and, when a gesture just ended, the recorded gesture.
 */
export class AutomationRecorder {
  private s: ModeState
  private pts: RecordedPoint[] = []
  private recording = false
  private readonly prop: AutomationProp
  private readonly minSpacing: number

  constructor(mode: AutomationMode, prop: AutomationProp, minSpacing: number) {
    this.s = initialModeState(mode)
    this.prop = prop
    this.minSpacing = minSpacing
  }

  get state(): ModeState {
    return this.s
  }

  push(e: ModeEvent, sample: number, read: number): { out: ModeOutput; done: RecordedGesture | null } {
    this.s = stepMode(this.s, e)
    const { min, max } = automationRange(this.prop)
    const out = applyMode(this.s, read, min, max)
    if (out.record && Number.isFinite(sample) && sample >= 0) {
      this.recording = true
      this.add({ sample: Math.round(sample), v: out.value })
      return { out, done: null }
    }
    if (!this.recording) return { out, done: null }
    this.recording = false
    const done: RecordedGesture = { mode: this.s.mode, points: thin(this.pts) }
    this.pts = []
    return { out, done: done.points.length ? done : null }
  }

  /** Keeps the first point of a gesture; a point closer than `minSpacing` to the last one replaces it (the latest value wins). */
  private add(p: RecordedPoint): void {
    const last = this.pts[this.pts.length - 1]
    if (last && p.sample <= last.sample) {
      if (p.sample === last.sample && this.pts.length > 1) last.v = p.v
      return
    }
    if (last && this.pts.length > 1 && p.sample - this.pts[this.pts.length - 2].sample < this.minSpacing) {
      this.pts[this.pts.length - 1] = p
      return
    }
    this.pts.push(p)
  }
}

/** Drops points whose value equals both neighbours (flat runs keep their ends) and caps the count evenly. */
function thin(pts: readonly RecordedPoint[]): RecordedPoint[] {
  const out = pts.filter((p, i) => i === 0 || i === pts.length - 1 || !(pts[i - 1].v === p.v && pts[i + 1].v === p.v))
  if (out.length <= RECORD_MAX_POINTS) return out
  const step = (out.length - 1) / (RECORD_MAX_POINTS - 1)
  return Array.from({ length: RECORD_MAX_POINTS }, (_, k) => out[Math.round(k * step)])
}

export interface RecordTarget {
  curveId: string
  /** The lane's curve now; null when the gesture creates it. */
  curve: AutomationCurve | null
  /** Needed when `curve` is null. */
  create?: { target: string; prop: AutomationProp; anchor: AutomationAnchor; param?: AutomationParamRef }
}

/**
 * The ONE command for a recorded gesture: the existing points inside the gesture's time range are replaced by the recorded
 * ones (set where a position already holds a point, add the others, then remove the rest of the range), so the curve is never
 * empty in between. Null when nothing was recorded or a musical curve has no tempo map.
 */
export function recordCommand(target: RecordTarget, g: RecordedGesture, tempo?: TempoMap): MusicCommand | null {
  const anchor = target.curve?.anchor ?? target.create?.anchor
  if (!anchor || g.points.length === 0) return null
  const shape = { anchor } as AutomationCurve
  const byPos = new Map<number, number>()
  for (const p of g.points) {
    const pos = posAtSample(shape, p.sample, tempo)
    if (pos === null) return null
    byPos.set(pos, p.v)
  }
  const positions = [...byPos.keys()].sort((a, b) => a - b)
  const lo = positions[0]
  const hi = positions[positions.length - 1]
  const existing = new Set((target.curve?.points ?? []).map((p) => p.pos))
  const cmds: AutomationCommand[] = []
  let first = !target.curve
  for (const pos of positions) {
    const v = byPos.get(pos)!
    if (existing.has(pos)) cmds.push({ op: 'automationSetPoint', curveId: target.curveId, pos, v, e: { k: 'linear' } })
    else {
      cmds.push({ op: 'automationAddPoint', curveId: target.curveId, pos, v, e: { k: 'linear' }, ...(first && target.create ? { create: { ...target.create } } : {}) })
      first = false
    }
  }
  for (const p of target.curve?.points ?? []) if (p.pos >= lo && p.pos <= hi && !byPos.has(p.pos)) cmds.push({ op: 'automationRemovePoint', curveId: target.curveId, pos: p.pos })
  const prop = target.curve?.prop ?? target.create?.prop ?? 'volume'
  return { op: 'batch', label: `Record ${prop === 'pluginMix' ? 'dry/wet' : prop === 'pluginParam' ? 'plugin' : prop} automation (${g.mode})`, commands: cmds }
}
