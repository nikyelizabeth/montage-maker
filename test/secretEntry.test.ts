import test from 'node:test'
import assert from 'node:assert/strict'
import { DigitEntry, takeFieldBytes, textFromSecret } from '../src/renderer/src/components/secretEntry'

const text = (b: Uint8Array): string => new TextDecoder().decode(b)

test('DigitEntry builds ASCII digit bytes, rejects non-digits and stops at the maximum', () => {
  const e = new DigitEntry(6)
  for (const d of ['4', '8', '2', '9', '1', '3']) assert.equal(e.push(d), true)
  assert.equal(e.length, 6)
  assert.equal(e.push('7'), false, 'full')
  assert.equal(text(e.take()), '482913')
  assert.equal(e.push('x' as string), false)
  e.pop()
  assert.equal(e.push(7), true, 'numbers 0-9 are accepted too')
  assert.equal(text(e.take()), '482917')
  assert.equal(e.push(10), false)
  assert.equal(e.push('12'), false, 'one character at a time')
})

test('DigitEntry: take() is a copy, pop() and clear() zero the bytes', () => {
  const e = new DigitEntry(8)
  for (const d of '135792') e.push(d)
  const copy = e.take()
  copy.fill(0)
  assert.equal(text(e.take()), '135792', 'zeroing the copy leaves the entry alone')
  e.pop()
  assert.equal(text(e.take()), '13579')
  e.clear()
  assert.equal(e.length, 0)
  assert.equal(e.take().length, 0)
  e.push('5')
  assert.equal(text(e.take()), '5', 'cleared bytes are not resurrected')
})

test('takeFieldBytes reads raw UTF-8 once and empties the field (no NFKC here: main normalises)', () => {
  const field = { value: 'Ｐass wörd' }
  const bytes = takeFieldBytes(field)
  assert.equal(field.value, '')
  assert.equal(text(bytes), 'Ｐass wörd', 'raw, not normalised')
  assert.ok(bytes.length > 'Pass word'.length, 'multi-byte characters stay multi-byte')
})

test('textFromSecret returns the text and zeroes the bytes', () => {
  const b = new TextEncoder().encode('browser pw')
  assert.equal(textFromSecret(b), 'browser pw')
  assert.ok(b.every((x) => x === 0))
})
