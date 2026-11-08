import test from 'node:test'
import assert from 'node:assert/strict'
import { sliceAuditionWindow, sliceRanges } from '../src/shared/music/sampleSlices'

test('audition window converts a slice range to seconds at the file rate', () => {
  const ranges = sliceRanges([12000, 24000], 48000)
  assert.equal(ranges.length, 3)
  assert.deepEqual(sliceAuditionWindow(ranges[1]!, 48000), { startSec: 0.25, endSec: 0.5 })
  assert.deepEqual(sliceAuditionWindow(ranges[2]!, 48000), { startSec: 0.5, endSec: 1 })
})

test('audition window rejects bad rates and empty or negative ranges', () => {
  assert.equal(sliceAuditionWindow({ startSample: 0, endSample: 10 }, 0), null)
  assert.equal(sliceAuditionWindow({ startSample: 0, endSample: 10 }, NaN), null)
  assert.equal(sliceAuditionWindow({ startSample: 10, endSample: 10 }, 48000), null)
  assert.equal(sliceAuditionWindow({ startSample: -1, endSample: 10 }, 48000), null)
})
