import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_TIMECODE_SYNC_SETTINGS as D, loadTimecodeSyncSettings, timecodeSyncActive, validateTimecodeSyncSettings } from '../src/shared/timecodeSyncSettings'

test('ST6a clock leader settings: Off by default, additive on load, strict when present, counts as active', () => {
  assert.equal(D.clockLeader, false)
  assert.equal(D.clockOutputId, null)
  assert.equal(timecodeSyncActive(D), false)
  assert.equal(timecodeSyncActive({ ...D, clockLeader: true }), true)
  // an older stored value without the new keys keeps working and the clock stays Off
  const { clockLeader: _a, clockOutputId: _b, ...older } = D
  assert.deepEqual(loadTimecodeSyncSettings(older).settings.clockLeader, false)
  assert.equal(validateTimecodeSyncSettings(older)?.clockLeader, false)
  const on = validateTimecodeSyncSettings({ ...D, clockLeader: true, clockOutputId: 'out-1' })
  assert.deepEqual([on?.clockLeader, on?.clockOutputId], [true, 'out-1'])
  assert.equal(validateTimecodeSyncSettings({ ...D, clockLeader: 'yes' }), null)
  assert.equal(validateTimecodeSyncSettings({ ...D, clockOutputId: '' }), null)
  assert.equal(validateTimecodeSyncSettings({ ...D, clockOutputId: 5 }), null)
})
