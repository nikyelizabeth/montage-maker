import { test } from 'node:test'
import assert from 'node:assert/strict'
import { waitingForSignalArmReason } from '../src/renderer/src/components/music/Mixer'

test('waitingForSignalArmReason: Labs off never shows the strip reason', () => {
  assert.equal(waitingForSignalArmReason(false, true), null)
  assert.equal(waitingForSignalArmReason(false, false), null)
  assert.equal(waitingForSignalArmReason(false, undefined), null)
})

test('waitingForSignalArmReason: Labs on shows only when status waitingForSignal is true', () => {
  assert.equal(waitingForSignalArmReason(true, true), 'Waiting for signal')
  assert.equal(waitingForSignalArmReason(true, false), null)
  assert.equal(waitingForSignalArmReason(true, undefined), null)
})
