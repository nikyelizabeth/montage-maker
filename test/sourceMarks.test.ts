import test from 'node:test'
import assert from 'node:assert/strict'
import { clearIn, clearMarks, clearOut, markedRange, readMarks, setIn, setOut, withMarks } from '../src/shared/montage/sourceMarks'

test('set In and Out snap to frames and clamp to the clip', () => {
  assert.deepEqual(setIn(undefined, 1.01, 30, 10), { in: 1 })
  assert.deepEqual(setOut({ in: 1 }, 99, 30, 10), { in: 1, out: 10 })
  assert.deepEqual(setIn(undefined, -5, 30, 10), { in: 0 })
})

test('In after Out clears the Out, Out before In clears the In', () => {
  assert.deepEqual(setIn({ in: 1, out: 3 }, 4, 30, 10), { in: 4 })
  assert.deepEqual(setOut({ in: 5, out: 8 }, 2, 30, 10), { out: 2 })
})

test('clear one, clear both, and nothing left removes marks', () => {
  assert.deepEqual(clearIn({ in: 1, out: 3 }), { out: 3 })
  assert.deepEqual(clearOut({ in: 1, out: 3 }), { in: 1 })
  assert.equal(clearOut({ out: 3 }), undefined)
  assert.equal(clearMarks(), undefined)
})

test('old project (no marks) and bad stored values open safely', () => {
  assert.equal(readMarks(undefined, 10), undefined)
  assert.equal(readMarks('x', 10), undefined)
  assert.equal(readMarks({ in: -1, out: NaN }, 10), undefined)
  assert.deepEqual(readMarks({ in: 2, out: 50 }, 10), { in: 2, out: 10 })
  assert.deepEqual(readMarks({ in: 5, out: 4 }, 10), { in: 5 })
})

test('marked range defaults to the whole clip', () => {
  assert.deepEqual(markedRange(undefined, 10), { start: 0, end: 10 })
  assert.deepEqual(markedRange({ in: 2 }, 10), { start: 2, end: 10 })
  assert.deepEqual(markedRange({ in: 2, out: 4 }, null), { start: 2, end: 4 })
  assert.equal(markedRange({ in: 2 }, null), null)
})

test('withMarks round-trips through JSON (save and reopen) and removes when cleared', () => {
  const item: { id: string; name: string; marks?: { in?: number; out?: number } } = { id: 'a', name: 'a.mp4' }
  const saved = JSON.parse(JSON.stringify(withMarks(item, { in: 1, out: 2 })))
  assert.deepEqual(readMarks(saved.marks, 10), { in: 1, out: 2 })
  assert.equal('marks' in withMarks(saved, undefined), false)
})
