import { test } from 'node:test'
import assert from 'node:assert/strict'
import { panelsFor, parseViewMode } from '../src/renderer/src/components/music/musicViewMode'

test('view modes only rearrange existing panels', () => {
  assert.deepEqual(panelsFor('arrange'), { arrangement: true, lower: true, mixer: true })
  assert.deepEqual(panelsFor('mix'), { arrangement: false, lower: false, mixer: true })
  assert.deepEqual(panelsFor('edit'), { arrangement: true, lower: true, mixer: false })
})

test('unknown stored value falls back to arrange', () => {
  assert.equal(parseViewMode(null), 'arrange')
  assert.equal(parseViewMode('junk'), 'arrange')
  assert.equal(parseViewMode('mix'), 'mix')
})
