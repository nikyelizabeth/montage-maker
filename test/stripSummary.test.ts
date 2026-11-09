import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SEND_SLOTS, sendBars, sendSlots, stripChips, stripSummary } from '../src/shared/mixerView'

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

test('sendSlots: always SEND_SLOTS rows (aligned strips), real bars only, overflow folded into "+n"', () => {
  assert.equal(SEND_SLOTS, 2)
  assert.deepEqual(sendSlots([]), [null, null])
  const one = { key: 'a', name: 'Rev', fill: 0.8 }
  assert.deepEqual(sendSlots([one]), [one, null])
  const three = [one, { key: 'b', name: 'Dly', fill: 0.5 }, { key: 'c', name: 'Grp', fill: 0.2 }]
  const s = sendSlots(three)
  assert.equal(s.length, 2)
  assert.deepEqual(s[0], one)
  assert.deepEqual(s[1], { key: 'more', more: 2, names: ['Dly', 'Grp'] })
})
