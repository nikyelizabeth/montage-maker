import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseToolPins, pinsFirst, toggleToolPin, HUB_TOOL_PIN_IDS } from '../src/shared/hubToolPins'

test('parseToolPins: drops unknown / empty / duplicates', () => {
  assert.deepEqual(parseToolPins(null), [])
  assert.deepEqual(parseToolPins('{"x":1}'), [])
  assert.deepEqual(parseToolPins(JSON.stringify(['library', 'nope', 'library', 'jobs'])), ['library', 'jobs'])
})

test('toggleToolPin + pinsFirst: pin order then catalogue', () => {
  let list: string[] = []
  list = toggleToolPin(list, 'jobs')
  list = toggleToolPin(list, 'library')
  assert.deepEqual(list, ['jobs', 'library'])
  list = toggleToolPin(list, 'jobs')
  assert.deepEqual(list, ['library'])
  assert.deepEqual(pinsFirst([...HUB_TOOL_PIN_IDS], ['jobs', 'player']), [
    'jobs',
    'player',
    'library',
    'browser',
    'convert',
    'split'
  ])
  assert.deepEqual(toggleToolPin([], 'not-a-tool'), [])
})
