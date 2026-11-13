// Built-in effect automation lanes (3589g cp1): addressing by insert id + parameter key, orphans kept, plugin lanes unchanged.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INSERT_PARAMS, insertParamIndex, newInsert, normToParam, paramAutomatable, paramLogScaled, paramToNorm, type MusicInsert } from '../src/shared/audioInserts'
import { validateAutomation, type AutomationCurve } from '../src/shared/music/automation'
import { INSERT_LANE_NOTICE, insertLaneState, orphanInsertLanes, removeLaneCommands } from '../src/shared/music/automationInsert'
import { SNAPSHOT_TESS_SAMPLES, buildAutomationSnapshot, snapshotProblem, snapshotValueAt } from '../src/shared/music/automationSnapshot'
import { automationPartProblem, toWireLanes, wireLanesProblem } from '../src/shared/music/automationWire'
import { applyMusicCommand, emptyMusicSection, type MusicCommand, type MusicSection } from '../src/shared/music/model'

function run(s: MusicSection, cmd: MusicCommand): MusicSection {
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}

const lane = (id: string, prop: 'insertParam' | 'insertMix', slot: string, key?: string, pts: [number, number][] = [[0, 0], [48000, 1]]): MusicCommand[] =>
  pts.map(([pos, v], i) => ({
    op: 'automationAddPoint',
    curveId: id,
    pos,
    v,
    e: { k: 'linear' },
    ...(i === 0 ? { create: { target: 't1', prop, anchor: 'absolute', param: { slot, ...(key ? { key } : {}) } } } : {})
  }) as MusicCommand)

function base(): MusicSection {
  let s = emptyMusicSection()
  s = run(s, { op: 'addTrack', id: 't1', name: 'Bass' })
  const chain: MusicInsert[] = [newInsert('fxA', 'compressor'), newInsert('fxB', 'parametricEq'), newInsert('fxC', 'reverb')]
  s = run(s, { op: 'setInserts', target: 't1', inserts: chain })
  for (const c of [...lane('gain', 'insertParam', 'fxB', 'b2gain'), ...lane('mix', 'insertMix', 'fxC')]) s = run(s, c)
  return s
}

test('mapping: ends exact, log for Hz/ms decades, choices snap, round trip', () => {
  const peq = INSERT_PARAMS.parametricEq
  const freq = peq[insertParamIndex('parametricEq', 'b1freq')]
  assert.ok(paramLogScaled(freq))
  assert.equal(normToParam(freq, 0), 20)
  assert.equal(normToParam(freq, 1), 20000)
  assert.ok(Math.abs(normToParam(freq, 0.5) - Math.sqrt(20 * 20000)) < 1e-9)
  const gain = peq[insertParamIndex('parametricEq', 'b2gain')]
  assert.ok(!paramLogScaled(gain))
  assert.equal(normToParam(gain, 0.5), 0)
  assert.equal(normToParam(gain, 0.75), 12)
  for (const v of [20, 440, 1234.5, 20000]) assert.ok(Math.abs(normToParam(freq, paramToNorm(freq, v)) - v) < 1e-6)
  const shape = peq[insertParamIndex('parametricEq', 'b1shape')]
  assert.equal(normToParam(shape, 0.6), 2)
  // mode switches and latency choices are not automatable; continuous 1.6.10 parameters are
  assert.equal(paramAutomatable(INSERT_PARAMS.compressor[insertParamIndex('compressor', 'keySource')]), false)
  assert.equal(paramAutomatable(INSERT_PARAMS.gate[insertParamIndex('gate', 'lookahead')]), false)
  assert.equal(paramAutomatable(INSERT_PARAMS.compressor[insertParamIndex('compressor', 'threshold')]), true)
})

test('validation: insert lanes need slot (+ key for insertParam), values 0..1; plugin lane rules unchanged', () => {
  const ok: AutomationCurve[] = [
    { id: 'a', prop: 'insertParam', target: 't1', anchor: 'absolute', param: { slot: 'fxB', key: 'b2gain' }, points: [{ pos: 0, v: 0.5, e: { k: 'linear' } }] },
    { id: 'b', prop: 'insertMix', target: 't1', anchor: 'absolute', param: { slot: 'fxC' }, points: [] },
    { id: 'c', prop: 'pluginParam', target: 't1', anchor: 'absolute', param: { slot: 'p1', id: 7 }, points: [{ pos: 0, v: 1, e: { k: 'linear' } }] }
  ]
  assert.doesNotThrow(() => validateAutomation(ok))
  const bad = (c: Partial<AutomationCurve> & Record<string, unknown>): void => assert.throws(() => validateAutomation([{ ...ok[0], ...c }]))
  bad({ param: { slot: 'fxB' } })
  bad({ param: { slot: 'fxB', key: '3x' } })
  bad({ param: { slot: 'fxB', key: 'gain', id: 1 } })
  bad({ prop: 'insertMix' })
  bad({ points: [{ pos: 0, v: 1.5, e: { k: 'linear' } }] })
  assert.throws(() => validateAutomation([{ ...ok[2], param: { slot: 'p1', id: 7, key: 'x' } }]))
  assert.throws(() => validateAutomation([{ ...ok[2], param: { slot: 'p1' } }]))
})

test('(a) a lane follows its insert when the chain is reordered', () => {
  let s = base()
  const before = buildAutomationSnapshot(s, { gen: 1 })
  const g0 = before.lanes.find((l) => l.kind === 'insertParam')!
  assert.equal(g0.pos, 1)
  assert.equal(g0.param, insertParamIndex('parametricEq', 'b2gain'))
  const chain = s.tracks[0].inserts!
  s = run(s, { op: 'setInserts', target: 't1', inserts: [chain[2], chain[0], chain[1]] })
  const after = buildAutomationSnapshot(s, { gen: 2 })
  const g1 = after.lanes.find((l) => l.kind === 'insertParam')!
  const m1 = after.lanes.find((l) => l.kind === 'insertMix')!
  assert.equal(g1.pos, 2)
  assert.equal(m1.pos, 0)
  assert.deepEqual(g1.pts, g0.pts)
  assert.equal(s.automation!.length, 2)
})

test('(b) deleting the insert keeps the lane as a removable orphan', () => {
  let s = base()
  const chain = s.tracks[0].inserts!
  s = run(s, { op: 'setInserts', target: 't1', inserts: [chain[0], chain[2]] })
  assert.equal(s.automation!.length, 2)
  const orphans = orphanInsertLanes(s)
  assert.deepEqual(orphans.map((c) => c.id), ['gain'])
  assert.equal(insertLaneState(s, orphans[0]).notice, INSERT_LANE_NOTICE.insertGone)
  assert.equal(buildAutomationSnapshot(s, { gen: 1 }).lanes.some((l) => l.kind === 'insertParam'), false)
  // the user removes it explicitly: one command per point, the curve goes with its last point
  for (const c of removeLaneCommands(orphans[0])) s = run(s, c)
  assert.deepEqual(s.automation!.map((c) => c.id), ['mix'])
  // a key the type does not have is kept but not played as well
  const odd = run(base(), lane('odd', 'insertParam', 'fxA', 'nosuchkey')[0])
  assert.equal(insertLaneState(odd, odd.automation!.find((c) => c.id === 'odd')!).notice, INSERT_LANE_NOTICE.paramGone)
})

test('snapshot values are in the parameter unit; log params ramp every 64 samples; wire round trip', () => {
  let s = base()
  for (const c of lane('fq', 'insertParam', 'fxB', 'b3freq')) s = run(s, c)
  const snap = buildAutomationSnapshot(s, { gen: 3 })
  assert.equal(snapshotProblem(snap), null)
  const gain = snap.lanes.find((l) => l.kind === 'insertParam' && l.param === insertParamIndex('parametricEq', 'b2gain'))!
  assert.deepEqual(gain.pts, [0, -24, 0, 48000, 24, 0])
  const fq = snap.lanes.find((l) => l.kind === 'insertParam' && l.param === insertParamIndex('parametricEq', 'b3freq'))!
  assert.equal(fq.pts.length / 3, Math.ceil(48000 / SNAPSHOT_TESS_SAMPLES) + 1)
  const mid = snapshotValueAt(fq.pts, 24000)
  assert.ok(Math.abs(mid - Math.sqrt(20 * 20000)) < 1e-6)
  const { lanes, dropped } = toWireLanes(snap, () => null)
  assert.equal(dropped, 0)
  assert.equal(wireLanesProblem(lanes), null)
  for (const l of lanes) assert.equal(automationPartProblem({ gen: 3, part: 0, parts: 1, lanes: [l] }), null)
  assert.ok(automationPartProblem({ gen: 3, part: 0, parts: 1, lanes: [{ ...lanes[0], pos: 6 }] }))
  assert.ok(automationPartProblem({ gen: 3, part: 0, parts: 1, lanes: [{ ...lanes[0], param: 32 }] }))
})

test('modes: off and a live touch override leave built-in lanes out, like volume lanes', () => {
  const s = base()
  assert.equal(buildAutomationSnapshot(s, { gen: 1, modeOf: () => 'off' }).lanes.length, 0)
  const touched = buildAutomationSnapshot(s, { gen: 1, overridden: new Set(['gain']) })
  assert.deepEqual(touched.lanes.map((l) => l.kind), ['insertMix'])
})

test('(c) plugin lanes are compiled exactly as before', () => {
  let s = base()
  s = run(s, { op: 'automationAddPoint', curveId: 'pl', pos: 0, v: 0.25, e: { k: 'linear' }, create: { target: 't1', prop: 'pluginMix', anchor: 'absolute', param: { slot: 'slotX' } } })
  const snap = buildAutomationSnapshot(s, { gen: 1 })
  // the plugin slot is not in the chain, so the lane is kept but not applied (the DAW-E7b rule), and nothing else changes
  assert.equal(snap.lanes.some((l) => l.kind === 'pluginMix'), false)
  const wire = toWireLanes({ gen: 1, lanes: [{ track: 't1', kind: 'pluginParam', slot: 'slotX', param: 9, pts: [0, 0.5, 0] }] }, () => 2)
  assert.deepEqual(wire.lanes, [{ i: 0, track: 't1', kind: 'pluginParam', pos: 2, param: 9, pts: [0, 0.5, 0] }])
})
