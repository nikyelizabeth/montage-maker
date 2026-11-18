import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recTrackArmPayload, recTrackLiveSettingsPayload } from '../src/renderer/src/store/musicRecord'
import { DEFAULT_RECORD_ON_SIGNAL, sanitizeRecordOnSignal } from '../src/shared/music/recordSafe'

test('Labs off: arm payload is armed only', () => {
  assert.deepEqual(
    recTrackArmPayload(true, { recordSafe: true, recordOnSignal: { enabled: true, thresholdDb: -12, preRollSamples: 100 } }, false, false),
    { armed: true }
  )
  assert.deepEqual(recTrackArmPayload(false, { recordSafe: true }, false, false), { armed: false })
})

test('Labs on + disarm: armed false only (no settings mid-take)', () => {
  assert.deepEqual(
    recTrackArmPayload(false, { recordSafe: true, recordOnSignal: { enabled: true, thresholdDb: -18, preRollSamples: 200 } }, true, false),
    { armed: false }
  )
})

test('Labs on + arm: absent settings → recordSafe false, recordOnSignal enabled false', () => {
  const p = recTrackArmPayload(true, {}, true, false)
  assert.equal(p.armed, true)
  assert.equal(p.recordSafe, false)
  assert.deepEqual(p.recordOnSignal, sanitizeRecordOnSignal(undefined))
  assert.equal(p.recordOnSignal?.enabled, false)
  assert.equal(p.recordOnSignal?.thresholdDb, DEFAULT_RECORD_ON_SIGNAL.thresholdDb)
})

test('Labs on + arm: invalid recordOnSignal sanitized to enabled false', () => {
  // enabled not true → false; out-of-range threshold clamped; bad pre-roll → default
  const p = recTrackArmPayload(true, { recordSafe: false, recordOnSignal: { enabled: 'yes', thresholdDb: 99, preRollSamples: -1 } }, true, false)
  assert.equal(p.armed, true)
  assert.equal(p.recordSafe, false)
  assert.equal(p.recordOnSignal?.enabled, false)
  assert.equal(p.recordOnSignal?.thresholdDb, 0) // MAX_SIGNAL_THRESHOLD_DB
  assert.equal(p.recordOnSignal?.preRollSamples, DEFAULT_RECORD_ON_SIGNAL.preRollSamples)
})

test('Labs on + arm: enabled settings and recordSafe pass through sanitized', () => {
  const p = recTrackArmPayload(
    true,
    { recordSafe: true, recordOnSignal: { enabled: true, thresholdDb: -30, preRollSamples: 2400 } },
    true,
    false
  )
  assert.deepEqual(p, {
    armed: true,
    recordSafe: true,
    recordOnSignal: { enabled: true, thresholdDb: -30, preRollSamples: 2400 }
  })
})

test('Labs on + arm with null track: still sends enabled false (never silent drop)', () => {
  const p = recTrackArmPayload(true, null, true, false)
  assert.equal(p.armed, true)
  assert.equal(p.recordSafe, false)
  assert.equal(p.recordOnSignal?.enabled, false)
})

test('L2: Labs on + arm while recording omits recordOnSignal (service would refuse it)', () => {
  const p = recTrackArmPayload(
    true,
    { recordSafe: false, recordOnSignal: { enabled: true, thresholdDb: -20, preRollSamples: 100 } },
    true,
    true
  )
  assert.deepEqual(p, { armed: true, recordSafe: false })
  assert.equal('recordOnSignal' in p, false)
})

test('M1: safe on while armed → live payload is recordSafe true (service disarms)', () => {
  const live = recTrackLiveSettingsPayload(
    { recordSafe: true, recordOnSignal: { enabled: true, thresholdDb: -24, preRollSamples: 480 } },
    false
  )
  assert.equal(live.recordSafe, true)
  assert.deepEqual(live.recordOnSignal, { enabled: true, thresholdDb: -24, preRollSamples: 480 })
  // Mid-take: still send recordSafe (disarm) but never recordOnSignal
  const mid = recTrackLiveSettingsPayload({ recordSafe: true, recordOnSignal: { enabled: true, thresholdDb: -24, preRollSamples: 480 } }, true)
  assert.deepEqual(mid, { recordSafe: true })
})
