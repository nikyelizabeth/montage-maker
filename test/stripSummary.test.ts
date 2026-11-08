import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sendBars, stripChips, stripSummary } from '../src/shared/mixerView'

test('stripSummary reports real insert and send state', () => {
  assert.deepEqual(stripSummary({}), { effects: '–', eq: '–', dyn: '–', sends: '–' })
  const s = stripSummary({ inserts: [{ type: 'eq', bypass: false }, { type: 'compressor', bypass: true }, { type: 'reverb', bypass: false }, { type: 'delay', bypass: false }], sends: [1] })
  assert.deepEqual(s, { effects: '2 on', eq: 'On', dyn: 'Off', sends: '1' })
})

test('stripChips shows real inserts, pads empty slots and folds the overflow', () => {
  assert.deepEqual(stripChips({}), [null, null, null])
  assert.deepEqual(stripChips({ inserts: [{ type: 'eq', bypass: false }, { type: 'gate', bypass: true }] }), [{ label: 'EQ', bypass: false }, { label: 'Gate', bypass: true }, null])
  const many = stripChips({ inserts: ['eq', 'compressor', 'limiter', 'delay', 'reverb'].map((type) => ({ type, bypass: false })) })
  assert.equal(many.length, 3)
  assert.deepEqual(many[2], { label: '+3', bypass: false, more: 3 })
})

test('sendBars: none without sends, fill follows the level in dB', () => {
  assert.deepEqual(sendBars({}, (x) => x), [])
  const bars = sendBars({ sends: [{ id: 'a', to: 'r1', level: -12 }, { id: 'b', to: 'r2', level: -90 }, { id: 'c', to: 'r3', level: 6 }] }, (x) => x.toUpperCase())
  assert.deepEqual(bars.map((b) => [b.key, b.name, b.fill]), [['a', 'R1', 0.8], ['b', 'R2', 0], ['c', 'R3', 1]])
})
