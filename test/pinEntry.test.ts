// PIN dots / auto-enter rules for the unlock card (src/renderer/src/components/pinEntry.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanPin, pinDotCount, pinProgressText, shouldAutoSubmit } from '../src/renderer/src/components/pinEntry'

test('dots: at least 4, one per typed digit up to 8, or the known length', () => {
  assert.equal(pinDotCount(0), 4)
  assert.equal(pinDotCount(3), 4)
  assert.equal(pinDotCount(6), 6)
  assert.equal(pinDotCount(12), 8)
  assert.equal(pinDotCount(2, 6), 6)
  assert.equal(pinDotCount(2, 3), 4, 'an impossible length is ignored')
})

test('auto-enter: only at exactly the known length, never when the length is unknown', () => {
  for (let n = 0; n <= 8; n++) assert.equal(shouldAutoSubmit(n), false, `unknown length, ${n} digits`)
  assert.equal(shouldAutoSubmit(5, 6), false, 'no submit before the length')
  assert.equal(shouldAutoSubmit(6, 6), true, 'submit once the length is reached')
  assert.equal(shouldAutoSubmit(7, 6), false)
  assert.equal(shouldAutoSubmit(2, 2), false, 'lengths outside 4-8 are ignored')
  assert.equal(shouldAutoSubmit(6, 6, false), false, 'setting off: never by itself')
  assert.equal(shouldAutoSubmit(6, 6, true), true)
})

test('live text and cleaning', () => {
  assert.equal(pinProgressText(2), '2 of 4 to 8 digits entered')
  assert.equal(pinProgressText(2, 6), '2 of 6 digits entered')
  assert.equal(cleanPin('12a3-456789'), '12345678')
})
