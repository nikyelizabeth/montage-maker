import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AUTOMATION_PROPS, OBJECT_AUTOMATION_PROPS, automationAtSample, automationRange, validateAutomation, type AutomationCurve } from '../src/shared/music/automation'
import { DEFAULT_OBJECT, OBJECT_RANGES, objectWithLanes, type MusicObject } from '../src/shared/music/objectAudio'

// IMM-objects-native-ui checkpoint 1: object automation lanes (target = object id).
const base: MusicObject = { id: 'o1', trackId: 't1', name: 'Obj', ...DEFAULT_OBJECT }
const lane = (prop: AutomationCurve['prop'], v0: number, v1: number): AutomationCurve => ({
  id: `c-${prop}`, prop, target: 'o1', anchor: 'absolute',
  points: [{ pos: 0, v: v0, e: { k: 'linear' } }, { pos: 48000, v: v1, e: { k: 'linear' } }]
})

test('object lanes are automatable, 0..1, and validate against an object id target', () => {
  for (const p of OBJECT_AUTOMATION_PROPS) {
    assert.ok((AUTOMATION_PROPS as readonly string[]).includes(p))
    assert.deepEqual(automationRange(p), { min: 0, max: 1 })
  }
  const curves = OBJECT_AUTOMATION_PROPS.map((p) => lane(p, 0, 1))
  assert.equal(validateAutomation(curves).length, 5)
  assert.throws(() => validateAutomation([lane('objectSize', 0, 1.5)]), /out of range/)
})

test('lane value at a sample boundary equals objectWithLanes', () => {
  const curves = [lane('objectAzimuth', 0.25, 0.75), lane('objectDistance', 0, 1)]
  const at = (c: AutomationCurve, s: number): number => automationAtSample(c, s, 0)
  for (const s of [0, 1, 24000, 47999, 48000]) {
    const az = at(curves[0], s)
    const di = at(curves[1], s)
    const o = objectWithLanes(base, { azimuth: az, distance: di })
    assert.equal(o.azimuth, OBJECT_RANGES.azimuth.min + (OBJECT_RANGES.azimuth.max - OBJECT_RANGES.azimuth.min) * az)
    assert.equal(o.distance, OBJECT_RANGES.distance.min + (OBJECT_RANGES.distance.max - OBJECT_RANGES.distance.min) * di)
    assert.equal(o.elevation, base.elevation, 'a lane-less parameter keeps the stored value')
  }
})
