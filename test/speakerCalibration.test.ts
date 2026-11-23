import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyCalibrationPatch, calibrationWire, cleanTestTone, defaultCalibration, delaysFromDistances, fromLegacySpeakerMap, parseCalibration,
  TEST_TONE_MAX_DBFS, TEST_TONE_MAX_SECONDS, toLegacySpeakerMap, validateCalibration
} from '../src/shared/speakerCalibration'
import { applySpeakerMapPatch, defaultSpeakerMaps, isIdentitySpeakerMap, speakerWire } from '../src/shared/monitorSpeakers'

test('default calibration: speaker i -> output i for every registry layout; unknown layout is null', () => {
  const c = defaultCalibration('7.1.4')!
  assert.equal(c.speakers.length, 12)
  assert.deepEqual(c.speakers.map((s) => s.out), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  assert.ok(c.speakers.every((s) => s.trimDb === 0 && s.delayMs === 0))
  assert.equal(defaultCalibration('nope'), null)
  assert.equal(defaultCalibration('11.1.8')!.speakers.length, 20)
})

test('old stereo maps convert unchanged and back; default map stays an identity bypass', () => {
  const m = defaultSpeakerMaps().main
  const c = fromLegacySpeakerMap(m)
  assert.deepEqual(c, defaultCalibration('2.0'))
  assert.deepEqual(toLegacySpeakerMap(c, m), m)
  assert.ok(isIdentitySpeakerMap(toLegacySpeakerMap(c, m)))
  assert.deepEqual(speakerWire(m), { outs: [0, 1, -1], trims: [1, 1, 1], delays: [0, 0, 0], bass: false, crossoverHz: 80 })
  const custom = applySpeakerMapPatch(defaultSpeakerMaps(), { set: 'main', left: { out: 2, trimDb: -3, delayMs: 2 }, sub: { out: 4 }, bassManagement: true }).main
  const back = toLegacySpeakerMap(fromLegacySpeakerMap(custom), custom)
  assert.deepEqual(back, custom, 'Sub and bass management survive the round trip')
})

test('parse: roles come from the registry, numbers clamped, bad output ignored, extras dropped', () => {
  const c = parseCalibration({
    layoutId: '5.1',
    speakers: [
      { role: 'L', out: 5, trimDb: 99, delayMs: -4 },
      { role: 'C', out: 64, trimDb: NaN },
      { role: 'Ltf', out: 3 }, // not in 5.1
      { role: 'L', out: 9 }, // duplicate role ignored
      'junk'
    ]
  })!
  assert.equal(c.speakers.length, 6)
  assert.deepEqual(c.speakers[0], { role: 'L', out: 5, trimDb: 12, delayMs: 0 })
  assert.equal(c.speakers[2].role, 'C')
  assert.equal(c.speakers[2].out, 2, 'out of range keeps the default output')
  assert.equal(c.speakers[2].trimDb, 0)
  assert.equal(parseCalibration(null), null)
  assert.equal(parseCalibration({ layoutId: 7 }), null)
  assert.equal(parseCalibration({ layoutId: 'unknown' }), null)
})

test('validate: duplicate outputs flagged unless explicitly allowed; nothing played flagged', () => {
  let c = defaultCalibration('5.1')!
  assert.deepEqual(validateCalibration(c), [])
  c = applyCalibrationPatch(c, 'Rs', { out: 0 })!
  const issues = validateCalibration(c)
  assert.equal(issues.length, 1)
  assert.equal(issues[0].code, 'duplicate-output')
  assert.deepEqual(issues[0].roles, ['L', 'Rs'])
  assert.deepEqual(validateCalibration(c, ['L', 'Rs']), [])
  const none = { ...c, speakers: c.speakers.map((s) => ({ ...s, out: -1 })) }
  assert.equal(validateCalibration(none)[0].code, 'no-speaker-played')
})

test('patch: unknown role or bad body is rejected, values clamp, others untouched', () => {
  const c = defaultCalibration('5.1')!
  assert.equal(applyCalibrationPatch(c, 'Ltf', { out: 1 }), null)
  assert.equal(applyCalibrationPatch(c, 'L', 'x'), null)
  const n = applyCalibrationPatch(c, 'C', { trimDb: -50, delayMs: 99, out: 7 })!
  assert.deepEqual(n.speakers[2], { role: 'C', out: 7, trimDb: -24, delayMs: 20 })
  assert.deepEqual(n.speakers[0], c.speakers[0])
})

test('wire: linear trims, delays and outputs in layout order', () => {
  const c = applyCalibrationPatch(defaultCalibration('5.1')!, 'C', { trimDb: -6, delayMs: 1.5 })!
  const w = calibrationWire(c)
  assert.equal(w.channels, 6)
  assert.ok(Math.abs(w.trims[2] - Math.pow(10, -6 / 20)) < 1e-9)
  assert.equal(w.delays[2], 1.5)
  assert.deepEqual(w.outs, [0, 1, 2, 3, 4, 5])
})

test('distance compensation: farthest speaker 0 ms, nearer ones wait, clamped to 20 ms', () => {
  const d = delaysFromDistances({ L: 3.43, R: 2.43, C: -1 })
  assert.equal(d['L'], 0, 'farthest valid speaker')
  assert.ok(Math.abs(d['R'] - 1000 / 343) < 1e-9, '1 m nearer = about 2.9 ms')
  assert.equal(d['C'], 0, 'negative distance ignored')
  assert.equal(delaysFromDistances({ L: 100, R: 1 })['R'], 20, 'clamped to the 20 ms limit')
})

test('test tone: level capped, duration capped, silent or missing speaker refused', () => {
  const c = applyCalibrationPatch(defaultCalibration('5.1')!, 'Rs', { out: -1 })!
  const t = cleanTestTone(c, { role: 'L', levelDbfs: 0, seconds: 999 })!
  assert.equal(t.levelDbfs, TEST_TONE_MAX_DBFS)
  assert.equal(t.seconds, TEST_TONE_MAX_SECONDS)
  assert.equal(cleanTestTone(c, { role: 'L', levelDbfs: NaN })!.levelDbfs, -30)
  assert.equal(cleanTestTone(c, { role: 'Rs' }), null, 'a speaker that is not played has no tone')
  assert.equal(cleanTestTone(c, { role: 'Ltf' }), null)
  assert.equal(cleanTestTone(c, null), null)
})
