import { test } from 'node:test'
import assert from 'node:assert/strict'
import { autosaveSecondsFor, autosaveDelayMs } from '../src/shared/autosavePolicy'
import { createDebouncedSave } from '../src/renderer/src/store/debouncedSave'

test('autosave interval defaults to 60 s and clamps to 5..600', () => {
  assert.equal(autosaveSecondsFor(undefined), 60)
  assert.equal(autosaveSecondsFor('x'), 60)
  assert.equal(autosaveSecondsFor(NaN), 60)
  assert.equal(autosaveSecondsFor(1), 5)
  assert.equal(autosaveSecondsFor(9999), 600)
  assert.equal(autosaveSecondsFor(30.7), 30)
  assert.equal(autosaveDelayMs(15), 15000)
})

test('a pending autosave can be flushed before the interval (lock/quit never loses edits)', () => {
  let runs = 0
  const d = createDebouncedSave(() => { runs++ }, autosaveDelayMs(undefined))
  d.schedule()
  d.flush()
  assert.equal(runs, 1)
  assert.equal(d.pending, false)
})
