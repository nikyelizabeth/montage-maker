import test from 'node:test'
import assert from 'node:assert/strict'
import { moveDrumCursor, nextDrumProbability, nextDrumRatchet, stepDrumVelocity } from '../src/shared/music/drumPattern'

test('P cycles probability 0, 25, 50, 75, 100 and wraps; off-cycle values move to the next step', () => {
  const seen: number[] = []
  let p = 0
  for (let i = 0; i < 6; i++) { p = nextDrumProbability(p); seen.push(p) }
  assert.deepEqual(seen, [25, 50, 75, 100, 0, 25])
  assert.equal(nextDrumProbability(60), 75)
})

test('R cycles ratchet 1 to 4 and back to 1', () => {
  assert.deepEqual([1, 2, 3, 4].map(nextDrumRatchet), [2, 3, 4, 1])
})

test('Shift+arrow velocity steps by 8 and stays within 1..127', () => {
  assert.equal(stepDrumVelocity(100, 1), 108)
  assert.equal(stepDrumVelocity(100, -1), 92)
  assert.equal(stepDrumVelocity(127, 1), 127)
  assert.equal(stepDrumVelocity(3, -1), 1)
})

test('arrows, Home and End move the cursor inside the grid; other keys are not handled', () => {
  const start = { row: 1, step: 0 }
  assert.deepEqual(moveDrumCursor(start, 'ArrowLeft', 3, 16), { row: 1, step: 0 })
  assert.deepEqual(moveDrumCursor(start, 'ArrowRight', 3, 16), { row: 1, step: 1 })
  assert.deepEqual(moveDrumCursor(start, 'ArrowUp', 3, 16), { row: 0, step: 0 })
  assert.deepEqual(moveDrumCursor({ row: 2, step: 5 }, 'ArrowDown', 3, 16), { row: 2, step: 5 })
  assert.deepEqual(moveDrumCursor({ row: 0, step: 5 }, 'End', 3, 16), { row: 0, step: 15 })
  assert.deepEqual(moveDrumCursor({ row: 0, step: 5 }, 'Home', 3, 16), { row: 0, step: 0 })
  assert.equal(moveDrumCursor(start, 'a', 3, 16), null)
})
