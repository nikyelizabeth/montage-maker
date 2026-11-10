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

test('continuous edits are still written within maxWait of the first unsaved edit (no starvation)', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let saves = 0
    const d = createDebouncedSave(() => saves++, 60_000, { maxWait: 60_000 })
    // An edit every 10 s for 3 minutes: a pure trailing debounce would never write.
    for (let t = 0; t < 180_000; t += 10_000) {
      d.schedule()
      mock.timers.tick(10_000)
    }
    // Written at 60, 120 and 180 s (each window starts at the first edit after a write).
    assert.equal(saves, 3)
    assert.equal(d.pending, false)
    d.schedule()
    mock.timers.tick(30_000)
    d.schedule()
    mock.timers.tick(29_999) // the deadline counts from the first edit, not the last
    assert.equal(saves, 3)
    mock.timers.tick(1)
    assert.equal(saves, 4)
  } finally {
    mock.timers.reset()
  }
})

test('maxWait: a single edit is written after the delay; flush and cancel reset the window', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let saves = 0
    const d = createDebouncedSave(() => saves++, () => 5000, { maxWait: () => 5000 })
    d.schedule()
    mock.timers.tick(4999)
    assert.equal(saves, 0)
    mock.timers.tick(1)
    assert.equal(saves, 1)
    d.schedule()
    mock.timers.tick(3000)
    d.cancel()
    d.schedule() // a new window starts here
    mock.timers.tick(4999)
    assert.equal(saves, 1)
    mock.timers.tick(1)
    assert.equal(saves, 2)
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
