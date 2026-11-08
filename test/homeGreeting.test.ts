import { test } from 'node:test'
import assert from 'node:assert/strict'
import { greetingFor } from '../src/shared/homeGreeting'

test('greeting follows the hour', () => {
  assert.equal(greetingFor(5), 'Good morning')
  assert.equal(greetingFor(11), 'Good morning')
  assert.equal(greetingFor(12), 'Good afternoon')
  assert.equal(greetingFor(17), 'Good afternoon')
  assert.equal(greetingFor(18), 'Good evening')
  assert.equal(greetingFor(2), 'Good evening')
})
