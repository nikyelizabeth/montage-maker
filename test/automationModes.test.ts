import assert from 'node:assert/strict'
import { test } from 'node:test'
import { automationAtSample, validateAutomation, type AutomationCurve } from '../src/shared/music/automation'
import { applyMode, initialModeState, laneReadsCurve, renderLaneBlock, stepMode, type ModeEvent, type ModeState } from '../src/shared/music/automationModes'

const run = (s: ModeState, ...ev: ModeEvent[]): ModeState => ev.reduce(stepMode, s)

test('read and off: curve value; off ignores the curve', () => {
  assert.deepEqual(applyMode(initialModeState('read'), -6, -60, 12), { value: -6, record: false })
  assert.equal(laneReadsCurve('off'), false)
  assert.equal(laneReadsCurve('read'), true)
})

test('write records the live value only while the transport runs', () => {
  let s = run(initialModeState('write'), { t: 'value', v: -3 })
  assert.deepEqual(applyMode(s, -6, -60, 12), { value: -6, record: false }, 'stopped: nothing written')
  s = run(s, { t: 'transport', running: true }, { t: 'value', v: -3 })
  assert.deepEqual(applyMode(s, -6, -60, 12), { value: -3, record: true })
})

test('touch returns to read on release', () => {
  let s = run(initialModeState('touch'), { t: 'transport', running: true }, { t: 'touch' }, { t: 'value', v: 4 })
  assert.deepEqual(applyMode(s, -6, -60, 12), { value: 4, record: true })
  s = run(s, { t: 'release' })
  assert.deepEqual(applyMode(s, -6, -60, 12), { value: -6, record: false })
})

test('latch holds the last value after release until the transport stops', () => {
  let s = run(initialModeState('latch'), { t: 'transport', running: true }, { t: 'value', v: 1 }, { t: 'touch' }, { t: 'value', v: 5 }, { t: 'release' })
  assert.deepEqual(applyMode(s, -6, -60, 12), { value: 5, record: true })
  s = run(s, { t: 'transport', running: false })
  assert.deepEqual(applyMode(s, -6, -60, 12), { value: -6, record: false })
})

test('trim adds an offset to the read value, clamps, records nothing', () => {
  const s = run(initialModeState('trim'), { t: 'value', v: 3 })
  assert.deepEqual(applyMode(s, -6, -60, 12), { value: -3, record: false })
  assert.equal(applyMode(run(s, { t: 'value', v: 50 }), 10, -60, 12).value, 12)
})

test('non-finite live values and unknown modes are ignored', () => {
  const s = initialModeState('write')
  assert.equal(stepMode(s, { t: 'value', v: NaN }), s)
  assert.equal(stepMode(s, { t: 'mode', mode: 'bogus' as never }), s)
})

test('sample-accurate: a linear ramp over known samples renders per-sample values exactly', () => {
  const c: AutomationCurve = { id: 'c1', prop: 'volume', target: 't1', anchor: 'absolute', points: [{ pos: 100, v: 0, e: { k: 'linear' } }, { pos: 164, v: -32, e: { k: 'linear' } }] }
  const out = new Float64Array(200)
  renderLaneBlock(out, 0, (n) => automationAtSample(c, n, 0), -60, 12)
  for (let i = 0; i < 200; i++) {
    const expected = i <= 100 ? 0 : i >= 164 ? -32 : -((i - 100) / 64) * 32
    assert.equal(out[i], expected, `sample ${i}`)
  }
  // a block split at an arbitrary boundary gives the same samples (not one value per block)
  const a = new Float64Array(37)
  const b = new Float64Array(163)
  renderLaneBlock(a, 0, (n) => automationAtSample(c, n, 0), -60, 12)
  renderLaneBlock(b, 37, (n) => automationAtSample(c, n, 0), -60, 12)
  assert.deepEqual([...a, ...b], [...out])
})

test('render clamps an out-of-range value into the range', () => {
  const out = new Float64Array(2)
  renderLaneBlock(out, 0, (n) => (n === 0 ? 999 : NaN), -60, 12)
  assert.deepEqual([...out], [12, 0])
})

test('save and reopen: lanes unchanged, a lane for a missing plugin parameter is kept', () => {
  const lanes: AutomationCurve[] = [
    { id: 'c1', prop: 'volume', target: 't1', anchor: 'absolute', points: [{ pos: 0, v: 0, e: { k: 'linear' } }] },
    { id: 'c2', prop: 'pan', target: 't1', anchor: 'musical', points: [{ pos: 0, v: -1, e: { k: 'hold' } }] }
  ]
  const reopened = validateAutomation(JSON.parse(JSON.stringify(lanes)))
  assert.deepEqual(reopened, lanes)
})
