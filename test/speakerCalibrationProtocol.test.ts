import test from 'node:test'
import assert from 'node:assert/strict'
import { MONITOR_CALIBRATION_PROTOCOL, MONITOR_SPEAKERS_PROTOCOL, requiredVersion } from '../src/shared/audioProtocol'
import { validateMonitorRequest } from '../src/shared/monitorProtocol'
import { defaultCalibration, calibrationWire } from '../src/shared/speakerCalibration'
import { applyMonitorPatch, cleanMonitorPatch, defaultMonitorState, monitorRequests } from '../src/main/audio/monitorControl'

const base = () => {
  const w = calibrationWire(defaultCalibration('5.1')!)
  return { type: 'monitorCalibration', id: 1, outs: w.outs, trims: w.trims, delays: w.delays } as Record<string, unknown>
}

test('monitorCalibration needs the next protocol, above monitorSpeakers', () => {
  assert.equal(requiredVersion('monitorCalibration', base()), MONITOR_CALIBRATION_PROTOCOL)
  assert.ok(MONITOR_CALIBRATION_PROTOCOL > MONITOR_SPEAKERS_PROTOCOL)
  assert.equal(requiredVersion('monitorSpeakers'), MONITOR_SPEAKERS_PROTOCOL)
})

test('validate: good request passes; counts, ranges and tone caps are enforced', () => {
  assert.equal(validateMonitorRequest(base()), null)
  assert.ok(validateMonitorRequest({ ...base(), delays: [0, 0] }))
  assert.ok(validateMonitorRequest({ ...base(), outs: [0, 64, 2, 3, 4, 5] }))
  assert.ok(validateMonitorRequest({ ...base(), trims: [1, 1, 1, 1, 1, 9] }))
  assert.equal(validateMonitorRequest({ ...base(), tone: { speaker: 2, levelDb: -30, seconds: 2 } }), null)
  assert.ok(validateMonitorRequest({ ...base(), tone: { speaker: 2, levelDb: -10, seconds: 2 } }), 'louder than -20 dBFS refused')
  assert.ok(validateMonitorRequest({ ...base(), tone: { speaker: 2, levelDb: -30, seconds: 11 } }), 'longer than 10 s refused')
  assert.ok(validateMonitorRequest({ ...base(), tone: { speaker: 6, levelDb: -30, seconds: 2 } }), 'speaker out of range')
})

test('a stereo or empty state sends no monitorCalibration (request list unchanged); a 5.1 calibration sends one', () => {
  const none = monitorRequests(defaultMonitorState())
  assert.ok(!none.some((r) => r.type === 'monitorCalibration'))
  const stereo = applyMonitorPatch(defaultMonitorState(), cleanMonitorPatch({ calibration: defaultCalibration('2.0') })!)
  assert.deepEqual(monitorRequests(stereo), none)
  const surround = applyMonitorPatch(defaultMonitorState(), cleanMonitorPatch({ calibration: defaultCalibration('5.1') })!)
  const reqs = monitorRequests(surround)
  assert.equal(reqs.filter((r) => r.type === 'monitorCalibration').length, 1)
  assert.ok(!reqs.some((r) => r.type === 'monitorSpeakers'), 'the calibration replaces the stereo speaker stage')
  assert.equal(cleanMonitorPatch({ calibration: { layoutId: 'nope' } }), null)
})

test('test tone: capped, targets one speaker, stops on null, is never sent for stereo, is cleared with the calibration', () => {
  const s5 = applyMonitorPatch(defaultMonitorState(), cleanMonitorPatch({ calibration: defaultCalibration('5.1') })!)
  const on = applyMonitorPatch(s5, cleanMonitorPatch({ tone: { role: 'C', levelDbfs: -3, seconds: 99 } })!)
  const cal = monitorRequests(on).find((r) => r.type === 'monitorCalibration') as unknown as Record<string, unknown>
  const tone = cal['tone'] as { speaker: number; levelDb: number; seconds: number }
  assert.equal(tone.levelDb, -20)
  assert.equal(tone.seconds, 10)
  assert.equal(validateMonitorRequest({ ...cal, id: 1 }), null)
  const off = applyMonitorPatch(on, cleanMonitorPatch({ tone: null })!)
  assert.ok(!('tone' in (monitorRequests(off).find((r) => r.type === 'monitorCalibration') as object)))
  assert.equal(applyMonitorPatch(s5, cleanMonitorPatch({ tone: { role: 'nope' } })!).calibrationTone, null)
  assert.equal(applyMonitorPatch(defaultMonitorState(), cleanMonitorPatch({ tone: { role: 'L' } })!).calibrationTone, null)
  assert.equal(applyMonitorPatch(on, { calibration: null }).calibrationTone, null)
})
