import { test } from 'node:test'
import assert from 'node:assert/strict'
import { favouritesFirst, parseFavourites, toggleFavourite } from '../src/shared/hubFavourites'

test('parseFavourites repairs bad input', () => {
  assert.deepEqual(parseFavourites(null), [])
  assert.deepEqual(parseFavourites('not json'), [])
  assert.deepEqual(parseFavourites('{"a":1}'), [])
  assert.deepEqual(parseFavourites('["a",3,"","a","b"]'), ['a', 'b'])
})

test('toggleFavourite adds and removes', () => {
  assert.deepEqual(toggleFavourite(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(toggleFavourite(['a', 'b'], 'a'), ['b'])
})

test('favouritesFirst keeps order inside each group', () => {
  assert.deepEqual(favouritesFirst(['x', 'y', 'z'], ['z', 'x']), ['x', 'z', 'y'])
})
