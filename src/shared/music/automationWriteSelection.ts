/**
 * Write automation to a selection (1.6.14). Write current values across a selected sample range, snapshot strip
 * parameters into automation, or apply a relative (trim) offset over a range. Pure TypeScript, Electron-free, never
 * on the RT thread.
 *
 * Plans return ordinary automation point commands as one `batch` (one undo). Playback and Mix as WAV already read the
 * same curves, so live and offline agree. Neutral names only. Patent-safe form: range write / snapshot / relative
 * offset of automation points (pre-2010 DAW).
 */
import { automationAtSample, automationRange, type AutomationCurve, type AutomationProp } from './automation'
import { findLane, newLaneCommand, staticValue, type LaneRef } from './automationControl'
import { posAtSample } from './automationLane'
import type { AutomationCommand } from './automationOps'
import type { MusicCommand, MusicSection } from './model'
import type { TempoMap } from './timebase'

/** Labs gate id (LABS_FLAGS row; default off). */
export const AUTOMATION_WRITE_SELECTION_LABS_ID = 'labs.automationWriteSelection' as const

export const WRITE_SELECTION_UNDO = 'Write automation to selection'
export const SNAPSHOT_SELECTION_UNDO = 'Snapshot automation to selection'
export const RELATIVE_WRITE_UNDO = 'Relative-write automation selection'

export interface SampleRange {
  /** Inclusive start sample. */
  startSample: number
  /** Exclusive end sample. */
  endSample: number
}

/** True when the range is a usable half-open interval of whole samples. */
export function isValidSampleRange(r: SampleRange): boolean {
  return (
    Number.isSafeInteger(r.startSample) &&
    Number.isSafeInteger(r.endSample) &&
    r.startSample >= 0 &&
    r.endSample > r.startSample
  )
}

/**
 * Resolve the write target range: prefer an enabled loop, else a selected audio clip's span, else null.
 */
export function resolveWriteRange(
  section: Pick<MusicSection, 'loop' | 'tracks'>,
  selectedClipId?: string | null
): SampleRange | null {
  const loop = section.loop
  if (loop && loop.enabled && Number.isSafeInteger(loop.start) && Number.isSafeInteger(loop.end) && loop.end > loop.start) {
    return { startSample: loop.start, endSample: loop.end }
  }
  if (selectedClipId) {
    for (const t of section.tracks) {
      const clip = (t.clips ?? []).find((c) => c.id === selectedClipId)
      if (clip) {
        const startSample = Math.max(0, Math.round(clip.start))
        const endSample = Math.max(startSample, startSample + Math.max(0, Math.round(clip.length)))
        if (endSample > startSample) return { startSample, endSample }
      }
    }
  }
  return null
}

function clampV(prop: AutomationProp, v: number): number {
  const { min, max } = automationRange(prop)
  return Math.min(max, Math.max(min, v))
}

function endsForRange(
  curveShape: Pick<AutomationCurve, 'anchor'>,
  range: SampleRange,
  tempo?: TempoMap
): { lo: number; hi: number } | null {
  const lo = posAtSample(curveShape as AutomationCurve, range.startSample, tempo)
  // Inclusive end point at the last sample inside the half-open range.
  const hi = posAtSample(curveShape as AutomationCurve, Math.max(range.startSample, range.endSample - 1), tempo)
  if (lo === null || hi === null || hi < lo) return null
  return { lo, hi }
}

/**
 * Replace points inside the range with a flat hold of `value` (start + end). Creates the lane when missing.
 * Same structure as recording a constant gesture (`recordCommand`).
 */
export function planWriteCurrentValue(
  section: MusicSection,
  lane: LaneRef,
  range: SampleRange,
  value: number,
  opts: { curveId?: string; tempo?: TempoMap; newCurveId?: () => string }
): MusicCommand | null {
  if (!isValidSampleRange(range)) return null
  const existing = findLane(section, lane)
  const curveId = existing?.id ?? opts.curveId ?? (opts.newCurveId ? opts.newCurveId() : null)
  if (!curveId) return null
  const anchor = existing?.anchor ?? (opts.tempo ? 'musical' : 'absolute')
  const ends = endsForRange({ anchor }, range, opts.tempo)
  if (!ends) return null
  const v = clampV(lane.prop, value)
  const cmds: AutomationCommand[] = []
  const have = new Set((existing?.points ?? []).map((p) => p.pos))
  let first = !existing
  for (const pos of [ends.lo, ends.hi]) {
    if (have.has(pos)) cmds.push({ op: 'automationSetPoint', curveId, pos, v, e: { k: 'linear' } })
    else {
      const create = first
        ? { target: lane.target, prop: lane.prop, anchor, ...(lane.param ? { param: { ...lane.param } } : {}) }
        : undefined
      cmds.push({ op: 'automationAddPoint', curveId, pos, v, e: { k: 'linear' }, ...(create ? { create } : {}) })
      first = false
      have.add(pos)
    }
  }
  for (const p of existing?.points ?? []) {
    if (p.pos > ends.lo && p.pos < ends.hi) cmds.push({ op: 'automationRemovePoint', curveId, pos: p.pos })
  }
  // When lo === hi (very short range), one point is enough — drop the duplicate add/set.
  const dedup: AutomationCommand[] = []
  const seenPos = new Set<string>()
  for (const c of cmds) {
    const key = `${c.op}:${c.pos}${'to' in c ? `:${(c as { to?: number }).to}` : ''}`
    if (c.op === 'automationAddPoint' || c.op === 'automationSetPoint') {
      const pk = `${c.op}:${c.pos}`
      if (seenPos.has(`point:${c.pos}`)) continue
      seenPos.add(`point:${c.pos}`)
      dedup.push(c)
      continue
    }
    if (seenPos.has(key)) continue
    seenPos.add(key)
    dedup.push(c)
  }
  if (!dedup.length) return null
  return { op: 'batch', label: WRITE_SELECTION_UNDO, commands: dedup }
}

/** Default strip lanes written by "write current" / snapshot when the user has not picked a subset. */
export const DEFAULT_SNAPSHOT_LANES = (trackId: string): LaneRef[] => [
  { target: trackId, prop: 'volume' },
  { target: trackId, prop: 'pan' }
]

/**
 * Write the current static value of each lane across the range (creates missing volume/pan lanes).
 */
export function planWriteCurrentValues(
  section: MusicSection,
  trackId: string,
  range: SampleRange,
  opts: { lanes?: LaneRef[]; tempo?: TempoMap; newCurveId?: () => string }
): MusicCommand | null {
  const lanes = opts.lanes ?? DEFAULT_SNAPSHOT_LANES(trackId)
  const commands: MusicCommand[] = []
  let n = 0
  for (const lane of lanes) {
    if (lane.target !== trackId && lane.target !== 'master') continue
    const v = staticValue(section, lane)
    const one = planWriteCurrentValue(section, lane, range, v, {
      tempo: opts.tempo,
      newCurveId: opts.newCurveId ? () => opts.newCurveId!() : undefined
    })
    if (one && one.op === 'batch') {
      commands.push(...one.commands)
      n++
    }
  }
  if (!commands.length) return null
  return { op: 'batch', label: WRITE_SELECTION_UNDO, commands }
}

/**
 * Snapshot: for each lane (default volume+pan, plus every existing lane on the track), write the value that plays at
 * the range start as a flat hold across the range.
 */
export function planSnapshotSelection(
  section: MusicSection,
  trackId: string,
  range: SampleRange,
  opts: { tempo?: TempoMap; newCurveId?: () => string }
): MusicCommand | null {
  const lanes: LaneRef[] = [...DEFAULT_SNAPSHOT_LANES(trackId)]
  for (const c of section.automation ?? []) {
    if (c.target !== trackId) continue
    const ref: LaneRef = { target: c.target, prop: c.prop, ...(c.param ? { param: { ...c.param } } : {}) }
    if (!lanes.some((l) => l.prop === ref.prop && (l.param?.slot ?? '') === (ref.param?.slot ?? '') && (l.param?.id ?? -1) === (ref.param?.id ?? -1))) {
      lanes.push(ref)
    }
  }
  const commands: MusicCommand[] = []
  for (const lane of lanes) {
    const existing = findLane(section, lane)
    const v = existing
      ? automationAtSample(existing, range.startSample, staticValue(section, lane), opts.tempo)
      : staticValue(section, lane)
    const one = planWriteCurrentValue(section, lane, range, v, {
      tempo: opts.tempo,
      newCurveId: opts.newCurveId ? () => opts.newCurveId!() : undefined
    })
    if (one && one.op === 'batch') commands.push(...one.commands)
  }
  if (!commands.length) return null
  return { op: 'batch', label: SNAPSHOT_SELECTION_UNDO, commands }
}

/**
 * Relative (trim) write: add `delta` to every point whose position lies inside the range on the given curve, and
 * ensure boundary points so the offset is held for the selection. Null when the curve is missing or the range is bad.
 */
export function planRelativeWrite(
  section: MusicSection,
  curveId: string,
  range: SampleRange,
  delta: number,
  opts: { tempo?: TempoMap }
): MusicCommand | null {
  if (!isValidSampleRange(range) || !Number.isFinite(delta) || delta === 0) return null
  const curve = (section.automation ?? []).find((c) => c.id === curveId)
  if (!curve) return null
  const ends = endsForRange(curve, range, opts.tempo)
  if (!ends) return null
  const cmds: AutomationCommand[] = []
  const { min, max } = automationRange(curve.prop)
  const inside = curve.points.filter((p) => p.pos >= ends.lo && p.pos <= ends.hi)
  const have = new Set(curve.points.map((p) => p.pos))
  const bump = (v: number): number => Math.min(max, Math.max(min, v + delta))

  // Ensure start/end hold the offset relative to what the curve plays there now.
  for (const pos of [ends.lo, ends.hi]) {
    const sample = pos === ends.lo ? range.startSample : Math.max(range.startSample, range.endSample - 1)
    const cur = automationAtSample(curve, sample, curve.points[0]?.v ?? 0, opts.tempo)
    const v = bump(cur)
    if (have.has(pos)) cmds.push({ op: 'automationSetPoint', curveId, pos, v, e: { k: 'linear' } })
    else cmds.push({ op: 'automationAddPoint', curveId, pos, v, e: { k: 'linear' } })
  }
  for (const p of inside) {
    if (p.pos === ends.lo || p.pos === ends.hi) continue
    cmds.push({ op: 'automationSetPoint', curveId, pos: p.pos, v: bump(p.v) })
  }
  if (!cmds.length) return null
  return { op: 'batch', label: RELATIVE_WRITE_UNDO, commands: cmds }
}

/** Convenience: relative-write the volume lane of a track when it exists, else create via newLane then relative. */
export function planRelativeWriteVolume(
  section: MusicSection,
  trackId: string,
  range: SampleRange,
  deltaDb: number,
  opts: { tempo?: TempoMap; newCurveId?: () => string }
): MusicCommand | null {
  const lane: LaneRef = { target: trackId, prop: 'volume' }
  let curve = findLane(section, lane)
  if (!curve) {
    const id = opts.newCurveId ? opts.newCurveId() : null
    if (!id) return null
    const create = newLaneCommand(section, lane, id, 0, range.startSample, opts.tempo)
    if (!create || create.op !== 'automationAddPoint' || !create.create) return null
    // Apply create conceptually: plan relative against a synthetic section that already has the lane.
    const seeded: MusicSection = {
      ...section,
      automation: [...(section.automation ?? []), {
        id,
        prop: 'volume',
        target: trackId,
        anchor: create.create.anchor,
        points: [{ pos: create.pos, v: 0, e: { k: 'linear' as const } }]
      }]
    }
    const rel = planRelativeWrite(seeded, id, range, deltaDb, { tempo: opts.tempo })
    if (!rel || rel.op !== 'batch') return null
    return { op: 'batch', label: RELATIVE_WRITE_UNDO, commands: [create, ...rel.commands] }
  }
  return planRelativeWrite(section, curve.id, range, deltaDb, { tempo: opts.tempo })
}
