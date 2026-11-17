import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recTrackArmPayload } from '../src/renderer/src/store/musicRecord'
import { DEFAULT_RECORD_ON_SIGNAL, sanitizeRecordOnSignal } from '../src/shared/music/recordSafe'

test('Labs off: arm payload is armed only', () => {
  assert.deepEqual(
    recTrackArmPayload(true, { recordSafe: true, recordOnSignal: { enabled: true, thresholdDb: -12, preRollSamples: 100 } }, false),
    { armed: true }
  )
  assert.deepEqual(recTrackArmPayload(false, { recordSafe: true }, false), { armed: false })
})

test('Labs on + disarm: armed false only (no settings mid-take)', () => {
  assert.deepEqual(
    recTrackArmPayload(false, { recordSafe: true, recordOnSignal: { enabled: true, thresholdDb: -18, preRollSamples: 200 } }, true),
    { armed: false }
  )
})

test('Labs on + arm: absent settings → recordSafe false, recordOnSignal enabled false', () => {
  const p = recTrackArmPayload(true, {}, true)
  assert.equal(p.armed, true)
  assert.equal(p.recordSafe, false)
  assert.deepEqual(p.recordOnSignal, sanitizeRecordOnSignal(undefined))
  assert.equal(p.recordOnSignal?.enabled, false)
  assert.equal(p.recordOnSignal?.thresholdDb, DEFAULT_RECORD_ON_SIGNAL.thresholdDb)
})

test('Labs on + arm: invalid recordOnSignal sanitized to enabled false', () => {
  // enabled not true → false; out-of-range threshold clamped; bad pre-roll → default
  const p = recTrackArmPayload(true, { recordSafe: false, recordOnSignal: { enabled: 'yes', thresholdDb: 99, preRollSamples: -1 } }, true)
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
    true
  )
  assert.deepEqual(p, {
    armed: true,
    recordSafe: true,
    recordOnSignal: { enabled: true, thresholdDb: -30, preRollSamples: 2400 }
  })
})

test('Labs on + arm with null track: still sends enabled false (never silent drop)', () => {
  const p = recTrackArmPayload(true, null, true)
  assert.equal(p.armed, true)
  assert.equal(p.recordSafe, false)
  assert.equal(p.recordOnSignal?.enabled, false)
})
