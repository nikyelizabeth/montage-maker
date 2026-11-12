import { test } from 'node:test'
import assert from 'node:assert/strict'
import { markUnlockedOnce, pickerAlreadyShown, resetLockSession } from '../src/renderer/src/store/lockSession'

test('first unlock screen follows the picker (no second chooser); a later lock shows the chooser', () => {
  resetLockSession()
  assert.equal(pickerAlreadyShown(), true)
  markUnlockedOnce()
  assert.equal(pickerAlreadyShown(), false)
  resetLockSession()
})
