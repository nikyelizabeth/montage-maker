// PIN dots / auto-enter / keypad digit order for the unlock card (src/renderer/src/components/pinEntry.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  FIXED_DIGIT_ORDER,
  cleanPin,
  digitOrderForPad,
  keypadKeys,
  pinDotCount,
  pinProgressText,
  shouldAutoSubmit,
  shuffleOrder
} from '../src/renderer/src/components/pinEntry'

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

test('keypad digits: off = fixed layout; on = permutation of all 10 digits; ⌫/✓ stay in place', () => {
  assert.deepEqual(digitOrderForPad(false), [...FIXED_DIGIT_ORDER])
  const seq = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  let i = 0
  const first = digitOrderForPad(true, (max) => {
    const v = seq[i++] ?? 0
    return v % max
  })
  i = 0
  const secondSeed = [1, 0, 2, 0, 3, 0, 1, 0, 2]
  let j = 0
  const second = digitOrderForPad(true, (max) => {
    const v = secondSeed[j++] ?? 0
    return v % max
  })
  assert.equal(first.length, 10)
  assert.equal(second.length, 10)
  assert.deepEqual([...first].sort(), [...FIXED_DIGIT_ORDER].sort(), 'first shuffle keeps all digits')
  assert.deepEqual([...second].sort(), [...FIXED_DIGIT_ORDER].sort(), 'second shuffle keeps all digits')
  assert.notDeepEqual(first, second, 'different random draws change order')
  const keys = keypadKeys(first, '⌫', '✓')
  assert.equal(keys.length, 12)
  assert.equal(keys[9], '⌫', 'delete stays bottom-left')
  assert.equal(keys[11], '✓', 'enter stays bottom-right')
  assert.equal(keys[10], first[9])
})

test('shuffleOrder: controlled RNG permutes without dropping items', () => {
  const out = shuffleOrder(['a', 'b', 'c', 'd'], () => 0)
  assert.deepEqual(out.sort(), ['a', 'b', 'c', 'd'].sort())
  assert.equal(out.length, 4)
})
