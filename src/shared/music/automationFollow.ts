/**
 * Automation follows clips (1.6.14). When a clip moves, copies or duplicates, the automation points that sit under it
 * on its track move or copy with it. Pure TypeScript, Electron-free, never on the RT thread.
 *
 * Control plane only: planners return ordinary music commands (`moveClip` / `duplicateClip` / MIDI place + automation
 * point ops) as one `batch` so one user gesture is one undo step. Playback and Mix as WAV already read the same
 * `MusicSection.automation` curves, so offline and live stay in agreement.
 *
 * Neutral name only. Patent-safe form: clip-linked automation moves with the clip on its track (pre-2010 DAW).
 */
import { automationAtSample, type AutomationCurve, type AutomationPoint } from './automation'
import { curvesForTrack, planAutomationMove, pointSample, posAtSample } from './automationLane'
import type { AutomationCommand } from './automationOps'
import type { MusicClip, MusicCommand, MusicSection } from './model'
import type { TempoMap } from './timebase'

/** Labs gate id (LABS_FLAGS row; default off). */
export const AUTOMATION_FOLLOW_LABS_ID = 'labs.automationFollow' as const

/** Preference key (localStorage). Absent = on (feature default). */
export const AUTOMATION_FOLLOW_PREF_KEY = 'montage.music.automationFollow' as const

export const AUTOMATION_FOLLOW_UNDO_MOVE = 'Move clip with automation'
export const AUTOMATION_FOLLOW_UNDO_DUPLICATE = 'Duplicate clip with automation'
export const AUTOMATION_FOLLOW_UNDO_MIDI_MOVE = 'Move MIDI clip with automation'
export const AUTOMATION_FOLLOW_UNDO_MIDI_DUPLICATE = 'Duplicate MIDI clip with automation'

/** True when the preference is on. Absent / anything other than the string "0" means on. */
export function automationFollowPrefOn(raw: string | null | undefined): boolean {
  return raw !== '0'
}

export interface ClipSpan {
  trackId: string
  /** Inclusive start sample on the project timeline. */
  startSample: number
  /** Exclusive end sample. */
  endSample: number
}

/** Audio clip span in samples (MusicClip.start / length are samples). */
export function audioClipSpan(trackId: string, clip: Pick<MusicClip, 'start' | 'length'>): ClipSpan {
  const startSample = Math.max(0, Math.round(clip.start))
  const endSample = Math.max(startSample, startSample + Math.max(0, Math.round(clip.length)))
  return { trackId, startSample, endSample }
}

/** MIDI clip span: tick range → samples through the tempo map. Null when the map is missing. */
export function midiClipSpan(
  trackId: string,
  startTick: number,
  lengthTicks: number,
  tempo: TempoMap | undefined
): ClipSpan | null {
  if (!tempo || !Number.isSafeInteger(startTick) || startTick < 0 || !Number.isSafeInteger(lengthTicks) || lengthTicks <= 0) return null
  const startSample = tempo.ticksToSamples(startTick)
  const endSample = tempo.ticksToSamples(startTick + lengthTicks)
  if (endSample <= startSample) return null
  return { trackId, startSample, endSample }
}

export interface PointUnderClip {
  curve: AutomationCurve
  point: AutomationPoint
  sample: number
}

/** Points on curves targeting `span.trackId` whose timeline sample lies in [start, end). */
export function pointsUnderSpan(
  section: Pick<MusicSection, 'automation'>,
  span: ClipSpan,
  tempo?: TempoMap
): PointUnderClip[] {
  const out: PointUnderClip[] = []
  for (const curve of curvesForTrack(section.automation, span.trackId)) {
    for (const point of curve.points) {
      const sample = pointSample(curve, point.pos, tempo)
      if (sample === null) continue
      if (sample >= span.startSample && sample < span.endSample) out.push({ curve, point, sample })
    }
  }
  return out
}

function cloneEasing(e: AutomationPoint['e']): AutomationPoint['e'] {
  return { ...e, ...(e.b ? { b: [...e.b] as [number, number, number, number] } : {}) }
}

function laneCreate(c: AutomationCurve): NonNullable<Extract<AutomationCommand, { op: 'automationAddPoint' }>['create']> {
  return {
    target: c.target,
    prop: c.prop,
    anchor: c.anchor,
    ...(c.param ? { param: { ...c.param } } : {})
  }
}

/**
 * Same-track move: shift points under the clip by `deltaSec`. Clears destination collisions outside the moved set first.
 */
export function planFollowSameTrackMove(
  curve: AutomationCurve,
  positions: readonly number[],
  deltaSec: number,
  sr: number,
  tempo?: TempoMap
): AutomationCommand[] {
  if (deltaSec === 0 || positions.length === 0 || sr <= 0) return []
  const want = new Set(positions)
  const moves = planAutomationMove(curve, positions, deltaSec, sr, tempo)
  const collide: AutomationCommand[] = []
  for (const m of moves) {
    if (m.op !== 'automationMovePoint') continue
    if (want.has(m.to)) continue
    if (curve.points.some((p) => p.pos === m.to)) collide.push({ op: 'automationRemovePoint', curveId: curve.id, pos: m.to })
  }
  return [...collide, ...moves]
}

/**
 * Cross-track or duplicate: copy points under the span onto `destTrackId` at `deltaSec`, optionally removing the source points
 * (move). Creates the destination lane on the first add when needed.
 */
export function planFollowCopyPoints(
  section: Pick<MusicSection, 'automation'>,
  under: readonly PointUnderClip[],
  destTrackId: string,
  deltaSec: number,
  sr: number,
  opts: { removeSource: boolean; tempo?: TempoMap; newCurveId: (from: AutomationCurve) => string }
): AutomationCommand[] {
  if (under.length === 0 || sr <= 0) return []
  const cmds: AutomationCommand[] = []
  const byCurve = new Map<string, PointUnderClip[]>()
  for (const u of under) {
    const list = byCurve.get(u.curve.id) ?? []
    list.push(u)
    byCurve.set(u.curve.id, list)
  }
  /** Local view of destination lanes (existing + ones this plan creates) so matching props share one curve id. */
  const destLanes: AutomationCurve[] = (section.automation ?? [])
    .filter((c) => c.target === destTrackId)
    .map((c) => ({ ...c, points: [...c.points] }))
  const matchDest = (src: AutomationCurve): AutomationCurve | undefined =>
    destLanes.find(
      (c) =>
        c.prop === src.prop &&
        (c.param?.slot ?? '') === (src.param?.slot ?? '') &&
        (c.param?.id ?? -1) === (src.param?.id ?? -1) &&
        (c.param?.key ?? '') === (src.param?.key ?? '')
    )
  for (const [, group] of byCurve) {
    const src = group[0]!.curve
    let dest = matchDest(src)
    const destId = dest?.id ?? opts.newCurveId(src)
    let laneReady = !!dest
    const used = new Set((dest?.points ?? []).map((p) => p.pos))
    // Place later points first when shifting later so add/set order stays valid if we ever collide within the group.
    const ordered = [...group].sort((a, b) => (deltaSec >= 0 ? b.sample - a.sample : a.sample - b.sample))
    for (const u of ordered) {
      const toPos = posAtSample(src, u.sample + deltaSec * sr, opts.tempo)
      if (toPos === null) continue
      if (used.has(toPos)) {
        cmds.push({ op: 'automationSetPoint', curveId: destId, pos: toPos, v: u.point.v, e: cloneEasing(u.point.e) })
      } else {
        cmds.push({
          op: 'automationAddPoint',
          curveId: destId,
          pos: toPos,
          v: u.point.v,
          e: cloneEasing(u.point.e),
          ...(!laneReady ? { create: { ...laneCreate(src), target: destTrackId } } : {})
        })
        laneReady = true
        used.add(toPos)
      }
    }
    if (opts.removeSource) {
      for (const u of group) cmds.push({ op: 'automationRemovePoint', curveId: src.id, pos: u.point.pos })
    }
    if (!dest) {
      destLanes.push({
        id: destId,
        prop: src.prop,
        target: destTrackId,
        anchor: src.anchor,
        points: [...used].map((pos) => ({ pos, v: 0, e: { k: 'linear' as const } })),
        ...(src.param ? { param: { ...src.param } } : {})
      })
    } else {
      dest.points = [...dest.points]
      for (const pos of used) if (!dest.points.some((p) => p.pos === pos)) dest.points.push({ pos, v: 0, e: { k: 'linear' } })
    }
  }
  return cmds
}

/**
 * Same-track moves of one gesture, merged per curve and delta. A grouped move plans each curve ONCE over the union of
 * every moved point, so a point on one clip's boundary is not taken for a collision by the neighbouring moved clip.
 * A curve moved by several deltas is planned once by `planFollowSameTrackMultiDelta`.
 */
type SameTrackAcc = Map<string, { curve: AutomationCurve; positions: Set<number>; deltaSec: number }>

function addSameTrack(acc: SameTrackAcc, under: readonly PointUnderClip[], deltaSec: number): void {
  for (const u of under) {
    const key = `${u.curve.id}\u0000${deltaSec}`
    const row = acc.get(key) ?? { curve: u.curve, positions: new Set<number>(), deltaSec }
    row.positions.add(u.point.pos)
    acc.set(key, row)
  }
}

/**
 * One curve moved by DIFFERENT deltas in one gesture (e.g. a non-grouped multi-select with snapping). Every move is planned
 * against the curve as the earlier commands of this plan leave it, so no command meets a point an earlier one removed or a
 * position another moved point still holds:
 * 1. a point under two moved clips keeps the first delta; two points landing on one position keep the first, the other is removed;
 * 2. points that are not moved and sit on a destination are removed;
 * 3. moves run in an order where each destination is free; a cycle (points trading places) is broken by removing one point
 *    and adding it back at its destination after the others moved (the curve never empties: a cycle holds 2+ points).
 */
export function planFollowSameTrackMultiDelta(
  curve: AutomationCurve,
  rows: readonly { positions: readonly number[]; deltaSec: number }[],
  sr: number,
  tempo?: TempoMap
): AutomationCommand[] {
  if (sr <= 0) return []
  const byPos = new Map(curve.points.map((p) => [p.pos, p] as const))
  const dest = new Map<number, number>()
  for (const row of rows) {
    if (row.deltaSec === 0) continue
    for (const pos of row.positions) {
      if (dest.has(pos) || !byPos.has(pos)) continue
      const s = pointSample(curve, pos, tempo)
      const to = s === null ? null : posAtSample(curve, s + row.deltaSec * sr, tempo)
      if (to !== null && to !== pos) dest.set(pos, to)
    }
  }
  if (dest.size === 0) return []
  const out: AutomationCommand[] = []
  const occ = new Set(byPos.keys())
  const remove = (pos: number): void => {
    out.push({ op: 'automationRemovePoint', curveId: curve.id, pos })
    occ.delete(pos)
  }
  const claimed = new Set<number>()
  for (const [pos, to] of [...dest]) {
    if (claimed.has(to)) {
      dest.delete(pos)
      remove(pos)
    } else claimed.add(to)
  }
  for (const to of claimed) if (occ.has(to) && !dest.has(to)) remove(to)
  const pending = [...dest]
  const readd: { to: number; p: AutomationPoint }[] = []
  while (pending.length) {
    let progressed = false
    for (let i = 0; i < pending.length; ) {
      const [pos, to] = pending[i]!
      if (occ.has(to)) {
        i++
        continue
      }
      out.push({ op: 'automationMovePoint', curveId: curve.id, pos, to })
      occ.delete(pos)
      occ.add(to)
      pending.splice(i, 1)
      progressed = true
    }
    if (!progressed) {
      const [pos, to] = pending.shift()!
      readd.push({ to, p: byPos.get(pos)! })
      remove(pos)
    }
  }
  for (const { to, p } of readd) out.push({ op: 'automationAddPoint', curveId: curve.id, pos: to, v: p.v, e: cloneEasing(p.e) })
  return out
}

function flushSameTrack(acc: SameTrackAcc, sr: number, tempo: TempoMap | undefined): AutomationCommand[] {
  const perCurve = new Map<string, { curve: AutomationCurve; rows: { positions: number[]; deltaSec: number }[] }>()
  for (const row of acc.values()) {
    const entry = perCurve.get(row.curve.id) ?? { curve: row.curve, rows: [] }
    entry.rows.push({ positions: [...row.positions], deltaSec: row.deltaSec })
    perCurve.set(row.curve.id, entry)
  }
  const out: AutomationCommand[] = []
  for (const { curve, rows } of perCurve.values()) {
    if (rows.length === 1) out.push(...planFollowSameTrackMove(curve, rows[0]!.positions, rows[0]!.deltaSec, sr, tempo))
    else out.push(...planFollowSameTrackMultiDelta(curve, rows, sr, tempo))
  }
  return out
}

function locateAudioClip(
  section: MusicSection,
  clipId: string
): { trackId: string; clip: MusicClip } | null {
  for (const t of section.tracks) {
    const clip = (t.clips ?? []).find((c) => c.id === clipId)
    if (clip) return { trackId: t.id, clip }
  }
  return null
}

function followCmdsForAudioMove(
  section: MusicSection,
  clipId: string,
  newStart: number,
  destTrackId: string | undefined,
  tempo: TempoMap | undefined,
  newCurveId: (from: AutomationCurve) => string,
  same: SameTrackAcc
): AutomationCommand[] {
  const at = locateAudioClip(section, clipId)
  if (!at) return []
  const span = audioClipSpan(at.trackId, at.clip)
  const under = pointsUnderSpan(section, span, tempo)
  if (!under.length) return []
  const sr = section.sampleRate
  const deltaSec = (newStart - at.clip.start) / sr
  const dest = destTrackId ?? at.trackId
  if (dest === at.trackId) {
    if (deltaSec !== 0) addSameTrack(same, under, deltaSec)
    return []
  }
  return planFollowCopyPoints(section, under, dest, deltaSec, sr, { removeSource: true, tempo, newCurveId })
}

function followCmdsForAudioDuplicate(
  section: MusicSection,
  clipId: string,
  newStart: number,
  destTrackId: string | undefined,
  tempo: TempoMap | undefined,
  newCurveId: (from: AutomationCurve) => string
): AutomationCommand[] {
  const at = locateAudioClip(section, clipId)
  if (!at) return []
  const span = audioClipSpan(at.trackId, at.clip)
  const under = pointsUnderSpan(section, span, tempo)
  if (!under.length) return []
  const dest = destTrackId ?? at.trackId
  const deltaSec = (newStart - at.clip.start) / section.sampleRate
  return planFollowCopyPoints(section, under, dest, deltaSec, section.sampleRate, {
    removeSource: false,
    tempo,
    newCurveId
  })
}

function followCmdsForMidiMove(
  section: MusicSection,
  trackId: string,
  startTick: number,
  lengthTicks: number,
  newStartTick: number,
  destTrackId: string | undefined,
  tempo: TempoMap | undefined,
  newCurveId: (from: AutomationCurve) => string,
  same: SameTrackAcc
): AutomationCommand[] {
  if (!tempo) return []
  const span = midiClipSpan(trackId, startTick, lengthTicks, tempo)
  if (!span) return []
  const under = pointsUnderSpan(section, span, tempo)
  if (!under.length) return []
  const dest = destTrackId ?? trackId
  const deltaSec = (tempo.ticksToSamples(newStartTick) - span.startSample) / section.sampleRate
  if (dest === trackId) {
    if (deltaSec !== 0) addSameTrack(same, under, deltaSec)
    return []
  }
  return planFollowCopyPoints(section, under, dest, deltaSec, section.sampleRate, { removeSource: true, tempo, newCurveId })
}

function followCmdsForMidiDuplicate(
  section: MusicSection,
  trackId: string,
  startTick: number,
  lengthTicks: number,
  newStartTick: number,
  destTrackId: string | undefined,
  tempo: TempoMap | undefined,
  newCurveId: (from: AutomationCurve) => string
): AutomationCommand[] {
  if (!tempo) return []
  const span = midiClipSpan(trackId, startTick, lengthTicks, tempo)
  if (!span) return []
  const under = pointsUnderSpan(section, span, tempo)
  if (!under.length) return []
  const dest = destTrackId ?? trackId
  const deltaSec = (tempo.ticksToSamples(newStartTick) - span.startSample) / section.sampleRate
  return planFollowCopyPoints(section, under, dest, deltaSec, section.sampleRate, {
    removeSource: false,
    tempo,
    newCurveId
  })
}

function midiClipMeta(
  section: MusicSection,
  clipId: string
): { trackId: string; startTick: number; lengthTicks: number } | null {
  const clip = section.midi?.clips.find((c) => c.id === clipId)
  if (!clip) return null
  return { trackId: clip.trackId, startTick: clip.startTick, lengthTicks: clip.lengthTicks }
}

/**
 * Expand a clip place command (or a batch of them) with automation follow commands when `enabled`.
 * Returns the original command when follow is off or nothing under the clip(s).
 */
export function attachAutomationFollow(
  section: MusicSection,
  cmd: MusicCommand,
  opts: {
    enabled: boolean
    tempo?: TempoMap
    /** Stable-enough ids for new destination lanes (tests pass a counter; UI uses crypto.randomUUID). */
    newCurveId?: (from: AutomationCurve) => string
  }
): MusicCommand {
  if (!opts.enabled) return cmd
  const newCurveId = opts.newCurveId ?? ((c) => `${c.id}-follow-${Math.random().toString(36).slice(2, 10)}`)
  const tempo = opts.tempo
  // Same-track moves of the whole command (a batch may move many clips) are planned together after the walk.
  const same: SameTrackAcc = new Map()

  const expandOne = (c: MusicCommand): MusicCommand[] => {
    if (c.op === 'moveClip') {
      const auto = followCmdsForAudioMove(section, c.id, c.start, c.trackId, tempo, newCurveId, same)
      return auto.length ? [c, ...auto] : [c]
    }
    if (c.op === 'duplicateClip') {
      const auto = followCmdsForAudioDuplicate(section, c.id, c.start, c.trackId, tempo, newCurveId)
      return auto.length ? [c, ...auto] : [c]
    }
    if (c.op === 'moveMidiClip') {
      const meta = midiClipMeta(section, c.id)
      if (!meta) return [c]
      const auto = followCmdsForMidiMove(section, meta.trackId, meta.startTick, meta.lengthTicks, c.startTick, c.trackId, tempo, newCurveId, same)
      return auto.length ? [c, ...auto] : [c]
    }
    if (c.op === 'duplicateMidiClip') {
      const meta = midiClipMeta(section, c.id)
      if (!meta) return [c]
      const auto = followCmdsForMidiDuplicate(section, meta.trackId, meta.startTick, meta.lengthTicks, c.startTick, c.trackId, tempo, newCurveId)
      return auto.length ? [c, ...auto] : [c]
    }
    if (c.op === 'batch') {
      return c.commands.flatMap(expandOne)
    }
    return [c]
  }

  const parts = [...expandOne(cmd), ...flushSameTrack(same, section.sampleRate, tempo)]
  const hasAuto = parts.some((p) => p.op.startsWith('automation'))
  if (!hasAuto) return cmd
  if (parts.length === 1) return parts[0]!
  const label =
    cmd.op === 'duplicateClip' || cmd.op === 'duplicateMidiClip' || (cmd.op === 'batch' && /[Dd]uplicate/.test(cmd.label))
      ? cmd.op === 'duplicateMidiClip' || (cmd.op === 'batch' && /MIDI/.test(cmd.label))
        ? AUTOMATION_FOLLOW_UNDO_MIDI_DUPLICATE
        : AUTOMATION_FOLLOW_UNDO_DUPLICATE
      : cmd.op === 'moveMidiClip' || (cmd.op === 'batch' && /MIDI/.test(cmd.label))
        ? AUTOMATION_FOLLOW_UNDO_MIDI_MOVE
        : cmd.op === 'batch'
          ? cmd.label.includes('grouped')
            ? 'Move grouped clips with automation'
            : AUTOMATION_FOLLOW_UNDO_MOVE
          : AUTOMATION_FOLLOW_UNDO_MOVE
  return { op: 'batch', label, commands: parts }
}

/** Read-only: evaluated automation value at a sample (for tests / write-selection helpers). */
export function valueUnderClipAt(curve: AutomationCurve, sample: number, tempo?: TempoMap): number {
  return automationAtSample(curve, sample, curve.points[0]?.v ?? 0, tempo)
}
