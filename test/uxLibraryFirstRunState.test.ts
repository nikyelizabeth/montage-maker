import assert from 'node:assert/strict'
import { test } from 'node:test'
import { libraryNonePhase } from '../src/shared/emptyStates'

test('libraryNonePhase: first-run create (no Library yet, folder absence expected)', () => {
  assert.equal(libraryNonePhase({ exists: false, rootMissing: false }), 'create')
  assert.equal(libraryNonePhase({ exists: false }), 'create')
})

test('libraryNonePhase: remembered folder missing → reconnect copy', () => {
  assert.equal(libraryNonePhase({ exists: false, rootMissing: true }), 'missing')
})

test('libraryNonePhase: open Library is not a NoLibrary surface', () => {
  assert.equal(libraryNonePhase({ exists: true, rootMissing: true }), null)
  assert.equal(libraryNonePhase({ exists: true, rootMissing: false }), null)
})
