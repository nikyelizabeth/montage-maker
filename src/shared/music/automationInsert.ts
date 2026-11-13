/**
 * Built-in effect automation lanes (3589g). An `insertParam` lane names a built-in insert by its stable id and one parameter by
 * its key; an `insertMix` lane names an insert's dry/wet. Lane values are 0..1 (see `paramToNorm` / `normToParam` in
 * audioInserts.ts). When the insert is gone, cannot run in this build, or the key is not one of its automatable parameters, the
 * lane is KEPT unchanged and simply not applied, with a notice (never deleted, never retargeted). Pure: no UI, no IO.
 */
import { INSERT_PARAMS, insertParamIndex, insertUnavailable, normToParam, paramAutomatable, type MusicInsert, type ParamSpec } from '../audioInserts'
import { isInsertAutomationProp, type AutomationCurve } from './automation'
import type { AutomationCommand } from './automationOps'
import type { MusicSection } from './model'

export const INSERT_LANE_NOTICE = {
  insertGone: 'The effect of this lane was removed. The lane is kept but not played; delete the lane if you no longer need it.',
  unavailable: 'The effect of this lane was made with a newer version. The lane is kept but not played.',
  paramGone: 'This effect has no automatable parameter of that name. The lane is kept but not played.'
} as const

export interface InsertLaneState {
  /** True when the engine may apply the lane. */
  applied: boolean
  /** Shown in the lane when not applied. */
  notice: string | null
  insert: MusicInsert | null
  /** Position of the insert in its chain (the engine address), -1 when not found. */
  pos: number
  /** insertParam: index of the parameter in the type's table (the engine address), -1 otherwise. */
  index: number
  spec: ParamSpec | null
}

/** The chain a lane target names (`master` or a music track id); empty when the target or its chain is missing. */
export function chainOfTarget(s: MusicSection, target: string): readonly MusicInsert[] {
  if (target === 'master') return s.master.inserts ?? []
  return s.tracks.find((t) => t.id === target)?.inserts ?? []
}

/** Whether a built-in effect lane can be applied, and its engine address. Other lanes are always applied. */
export function insertLaneState(s: MusicSection, c: AutomationCurve): InsertLaneState {
  const none = { insert: null, pos: -1, index: -1, spec: null }
  if (!isInsertAutomationProp(c.prop)) return { applied: true, notice: null, ...none }
  const chain = chainOfTarget(s, c.target)
  const pos = chain.findIndex((x) => x.id === c.param?.slot)
  if (pos < 0) return { applied: false, notice: INSERT_LANE_NOTICE.insertGone, ...none }
  const insert = chain[pos]
  if (insertUnavailable(insert)) return { applied: false, notice: INSERT_LANE_NOTICE.unavailable, ...none, insert, pos }
  if (c.prop === 'insertMix') return { applied: true, notice: null, insert, pos, index: -1, spec: null }
  const index = insertParamIndex(insert.type, c.param?.key ?? '')
  const spec = index >= 0 ? INSERT_PARAMS[insert.type][index] : null
  if (!spec || !paramAutomatable(spec)) return { applied: false, notice: INSERT_LANE_NOTICE.paramGone, insert, pos, index: -1, spec: null }
  return { applied: true, notice: null, insert, pos, index, spec }
}

/** Built-in effect lanes of a section that are kept but not played (their insert or parameter is gone). */
export const orphanInsertLanes = (s: MusicSection): AutomationCurve[] =>
  (s.automation ?? []).filter((c) => isInsertAutomationProp(c.prop) && !insertLaneState(s, c).applied)

/** Commands that delete a whole lane (removing its last point removes the curve); run them as one undo step. */
export const removeLaneCommands = (c: AutomationCurve): AutomationCommand[] =>
  c.points.map((p) => ({ op: 'automationRemovePoint' as const, curveId: c.id, pos: p.pos }))

/** Lane value 0..1 -> the value the engine plays (the parameter's unit; insertMix stays 0..1). */
export const insertLaneValue = (st: InsertLaneState, n: number): number => (st.spec ? normToParam(st.spec, n) : Math.min(1, Math.max(0, n)))

/** Lane title: "<Effect type> · <parameter label>" / "<Effect type> · Dry/wet". */
export function insertLaneLabel(c: AutomationCurve, st: InsertLaneState): string {
  const fx = st.insert ? st.insert.type : 'Effect'
  if (c.prop === 'insertMix') return `${fx} · Dry/wet`
  return `${fx} · ${st.spec?.label ?? c.param?.key ?? '?'}`
}
