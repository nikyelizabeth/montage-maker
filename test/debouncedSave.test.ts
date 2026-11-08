import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { createDebouncedSave } from '../src/renderer/src/store/debouncedSave'

test('an edit followed by a lock within the delay is written once, immediately', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let saves = 0
    const d = createDebouncedSave(() => saves++, 1000)
    d.schedule()
    mock.timers.tick(400)
    assert.equal(saves, 0)
    d.flush() // the lock engages
    assert.equal(saves, 1)
    mock.timers.tick(5000) // the dropped timer must not save again
    assert.equal(saves, 1)
    d.flush() // nothing pending: no second write
    assert.equal(saves, 1)
  } finally {
    mock.timers.reset()
  }
})

test('rapid edits still debounce to one write, and cancel drops the pending save', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let saves = 0
    const d = createDebouncedSave(() => saves++, 1000)
    d.schedule()
    mock.timers.tick(600)
    d.schedule()
    mock.timers.tick(600)
    assert.equal(saves, 0)
    mock.timers.tick(400)
    assert.equal(saves, 1)
    d.schedule()
    d.cancel()
    d.flush()
    mock.timers.tick(2000)
    assert.equal(saves, 1)
  } finally {
    mock.timers.reset()
  }
})
