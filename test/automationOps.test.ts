import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AUTOMATION_CAPS } from '../src/shared/music/automation'
import { planAutomationMove, valueToY, yToValue } from '../src/shared/music/automationLane'
import { TempoMap } from '../src/shared/music/timebase'
import { applyMusicCommand, commandLabel, type MusicCommand, type MusicSection } from '../src/shared/music/model'

function base(): MusicSection {
  const a = applyMusicCommand(undefined, { op: 'addTrack', id: 't1', name: 'Bass' })
  assert.ok(a.ok)
  return a.section
}
function run(s: MusicSection, cmd: MusicCommand): MusicSection {
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section
}
const create = { target: 't1', prop: 'volume' as const, anchor: 'absolute' as const }
const points = (s: MusicSection) => s.automation?.find((c) => c.id === 'c1')?.points

test('add creates the curve, keeps points sorted, clamps the value, refuses a duplicate position', () => {
  let s = run(base(), { op: 'automationAddPoint', curveId: 'c1', pos: 48000, v: 0, create })
  s = run(s, { op: 'automationAddPoint', curveId: 'c1', pos: 0, v: 9999, e: { k: 'hold' } })
  assert.deepEqual(points(s)?.map((p) => p.pos), [0, 48000])
  assert.ok((points(s)?.[0].v ?? 0) < 9999, 'value clamped into the property range')
  assert.equal(points(s)?.[0].e.k, 'hold')
  const dup = applyMusicCommand(s, { op: 'automationAddPoint', curveId: 'c1', pos: 0, v: 1 })
  assert.equal(dup.ok, false)
  assert.equal(applyMusicCommand(s, { op: 'automationAddPoint', curveId: 'nope', pos: 5, v: 1 }).ok, false)
})

test('set changes value and easing; move re-sorts; remove drops the curve with its last point', () => {
  let s = run(base(), { op: 'automationAddPoint', curveId: 'c1', pos: 100, v: -6, create })
  s = run(s, { op: 'automationAddPoint', curveId: 'c1', pos: 200, v: 0 })
  s = run(s, { op: 'automationSetPoint', curveId: 'c1', pos: 100, v: -12, e: { k: 'inOut' } })
  assert.equal(points(s)?.[0].v, -12)
  assert.equal(points(s)?.[0].e.k, 'inOut')
  assert.equal(applyMusicCommand(s, { op: 'automationSetPoint', curveId: 'c1', pos: 100 }).ok, false, 'nothing to change')
  s = run(s, { op: 'automationMovePoint', curveId: 'c1', pos: 100, to: 300 })
  assert.deepEqual(points(s)?.map((p) => p.pos), [200, 300])
  assert.equal(applyMusicCommand(s, { op: 'automationMovePoint', curveId: 'c1', pos: 200, to: 300 }).ok, false, 'collision refused')
  s = run(s, { op: 'automationRemovePoint', curveId: 'c1', pos: 200 })
  s = run(s, { op: 'automationRemovePoint', curveId: 'c1', pos: 300 })
  assert.equal(s.automation?.length, 0)
  assert.equal(applyMusicCommand(s, { op: 'automationRemovePoint', curveId: 'c1', pos: 300 }).ok, false)
})

test('the input is never changed (one command = one undo step) and labels exist', () => {
  const s0 = run(base(), { op: 'automationAddPoint', curveId: 'c1', pos: 10, v: 0, create })
  const snap = JSON.stringify(s0)
  run(s0, { op: 'automationMovePoint', curveId: 'c1', pos: 10, to: 20, v: -3 })
  assert.equal(JSON.stringify(s0), snap)
  assert.equal(commandLabel({ op: 'automationRemovePoint', curveId: 'c1', pos: 10 }), 'Remove automation point')
})

test('caps and bad input are refused', () => {
  let s = run(base(), { op: 'automationAddPoint', curveId: 'c1', pos: 0, v: 0, create })
  const withMany: MusicSection = { ...s, automation: [{ ...s.automation![0], points: Array.from({ length: AUTOMATION_CAPS.points }, (_, i) => ({ pos: i, v: 0, e: { k: 'linear' as const } })) }] }
  assert.equal(applyMusicCommand(withMany, { op: 'automationAddPoint', curveId: 'c1', pos: AUTOMATION_CAPS.points + 5, v: 0 }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'automationAddPoint', curveId: 'c1', pos: 1.5, v: 0 }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'automationAddPoint', curveId: 'c1', pos: -1, v: 0 }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'automationAddPoint', curveId: 'c9', pos: 1, v: 0, create: { ...create, target: 'missing' } }).ok, false)
  s = run(s, { op: 'automationAddPoint', curveId: 'p1', pos: 0, v: 5, create: { target: 't1', prop: 'pan', anchor: 'musical' } })
  assert.equal(s.automation?.find((c) => c.id === 'p1')?.points[0].v, 1, 'pan clamped to +1')
})

test('lane helpers: moves keep order, y <-> value round trips, musical moves follow the tempo map', () => {
  let s = run(base(), { op: 'automationAddPoint', curveId: 'c1', pos: 48000, v: -6, create })
  s = run(s, { op: 'automationAddPoint', curveId: 'c1', pos: 96000, v: -12 })
  const curve = s.automation![0]
  // Move both later by 1 s: the rightmost goes first so nothing collides.
  const cmds = planAutomationMove(curve, [48000, 96000], 1, 48000)
  assert.deepEqual(cmds.map((c) => (c.op === 'automationMovePoint' ? [c.pos, c.to] : null)), [[96000, 144000], [48000, 96000]])
  for (const c of cmds) s = run(s, c)
  assert.deepEqual(points(s)?.map((p) => p.pos), [96000, 144000])
  assert.ok(Math.abs(yToValue('volume', valueToY('volume', -20, 40), 40) - -20) < 0.5)
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)
  const musical = { ...curve, anchor: 'musical' as const, points: [{ pos: 960, v: 0, e: { k: 'linear' as const } }] }
  const m = planAutomationMove(musical, [960], 0.5, 48000, tempo)
  assert.equal(m[0].op === 'automationMovePoint' ? m[0].to : -1, 960 + 480, 'half a second at 120 bpm is one quarter note (480 ticks)')
})

test('a locked track refuses automation edits', () => {
  let s = run(base(), { op: 'automationAddPoint', curveId: 'c1', pos: 0, v: 0, create })
  s = run(s, { op: 'setTrack', id: 't1', locked: true })
  const r = applyMusicCommand(s, { op: 'automationAddPoint', curveId: 'c1', pos: 5, v: 0 })
  assert.equal(r.ok, false)
})
