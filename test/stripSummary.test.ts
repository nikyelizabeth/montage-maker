import assert from 'node:assert/strict'
import { test } from 'node:test'
import { stripSummary } from '../src/shared/mixerView'

test('stripSummary reports real insert and send state', () => {
  assert.deepEqual(stripSummary({}), { effects: '–', eq: '–', dyn: '–', sends: '–' })
  const s = stripSummary({ inserts: [{ type: 'eq', bypass: false }, { type: 'compressor', bypass: true }, { type: 'reverb', bypass: false }, { type: 'delay', bypass: false }], sends: [1] })
  assert.deepEqual(s, { effects: '2 on', eq: 'On', dyn: 'Off', sends: '1' })
})
