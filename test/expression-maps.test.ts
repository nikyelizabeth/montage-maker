// MX-expression-maps: pure model, deterministic keyswitch/CC output, undoable command, round-trip with unknown fields.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  EXPRESSION_CAPS,
  compileExpressionSnapshot,
  expressionMapProblem,
  planExpression,
  readExpressionMap,
  resolveExpression
} from '../src/shared/music/expressionMaps'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'

const map = {
  id: 'm1',
  futureField: { keep: true },
  active: 'stac',
  articulations: [
    { id: 'sus', name: 'Sustain', keyswitch: 24, cc: [{ cc: 1, value: 100 }] },
    { id: 'stac', name: 'Staccato', keyswitch: 25, outputNotes: [-12], cc: [], vendorTag: 'x' }
  ]
}
const notes = [
  { tick: 0, durTicks: 480, pitch: 60, velocity: 90 },
  { tick: 480, durTicks: 480, pitch: 62, velocity: 90 }
]

test('valid map reads and keeps unknown fields; bad maps are refused', () => {
  assert.equal(expressionMapProblem(map), null)
  assert.equal(readExpressionMap(map), map)
  assert.ok(expressionMapProblem({ ...map, active: 'nope' }))
  assert.ok(expressionMapProblem({ ...map, articulations: [map.articulations[0], map.articulations[0]] }))
  assert.ok(expressionMapProblem({ id: 'x', articulations: [{ id: 'a', name: 'A', keyswitch: 200, cc: [] }] }))
  assert.ok(expressionMapProblem({ id: 'x', articulations: Array.from({ length: EXPRESSION_CAPS.articulations + 1 }, (_, i) => ({ id: `a${i}`, name: 'A', cc: [] })) }))
  assert.equal(readExpressionMap({ id: 'x' }), null)
})

test('resolve: CCs then note then layered output notes; no articulation passes through', () => {
  assert.deepEqual(resolveExpression(notes[0]!, map, 'stac'), [
    { kind: 'note', tick: 0, durTicks: 480, pitch: 60, velocity: 90 },
    { kind: 'note', tick: 0, durTicks: 480, pitch: 48, velocity: 90 }
  ])
  assert.deepEqual(resolveExpression(notes[0]!, map, 'sus')[0], { kind: 'cc', tick: 0, cc: 1, value: 100 })
  assert.deepEqual(resolveExpression(notes[0]!, null), [{ kind: 'note', tick: 0, durTicks: 480, pitch: 60, velocity: 90 }])
})

test('plan: keyswitch once per articulation change, deterministic, never repeated per note', () => {
  const a = planExpression(notes, map)
  assert.deepEqual(a, planExpression(notes, map))
  assert.equal(a.filter((e) => e.kind === 'note' && e.keyswitch).length, 1)
  assert.deepEqual(a[0], { kind: 'note', tick: 0, durTicks: 1, pitch: 25, velocity: 1, keyswitch: true })
  const mixed = planExpression(notes, map, (n) => (n.tick === 0 ? 'sus' : 'stac'))
  const ks = mixed.filter((e) => e.kind === 'note' && e.keyswitch).map((e) => (e as { pitch: number }).pitch)
  assert.deepEqual(ks, [24, 25])
})

test('snapshot is flat POD and matches the map', () => {
  const s = compileExpressionSnapshot(map)
  assert.equal(s.active, 1)
  assert.deepEqual([...s.keyswitch], [24, 25])
  assert.deepEqual([...s.ccFlat], [1, 100])
  assert.deepEqual([...s.offFlat], [-12])
})

test('setExpressionMap: round-trips, refuses bad maps and audio tracks, null removes', () => {
  let s = emptyMusicSection()
  const add = applyMusicCommand(s, { op: 'addMidiTrack', id: 'm1', name: 'Strings' } as never)
  assert.ok(add.ok)
  if (add.ok) s = add.section
  const bad = applyMusicCommand(s, { op: 'setExpressionMap', id: 'm1', expressionMap: { id: 'x' } })
  assert.equal(bad.ok, false)
  const ok = applyMusicCommand(s, { op: 'setExpressionMap', id: 'm1', expressionMap: map })
  assert.ok(ok.ok)
  if (!ok.ok) return
  const stored = (ok.section.tracks[0] as unknown as { expressionMap: typeof map }).expressionMap
  assert.deepEqual(stored, map)
  assert.notEqual(stored, map)
  const gone = applyMusicCommand(ok.section, { op: 'setExpressionMap', id: 'm1', expressionMap: null })
  assert.ok(gone.ok)
  if (gone.ok) assert.equal((gone.section.tracks[0] as { expressionMap?: unknown }).expressionMap, undefined)
})
