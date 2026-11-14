import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_GR_POSITIONS, sanitizeInsertGr } from '../src/shared/audioProtocol'
import { nextStripLevel, sanitizeTrackMeters, SILENT_LEVEL } from '../src/shared/trackMeters'

test('MX5a: sanitizeInsertGr accepts zero and negative dB only', () => {
  assert.deepEqual(sanitizeInsertGr([0, -4.5, -12]), [0, -4.5, -12])
  assert.equal(sanitizeInsertGr([0, 3]), null, 'a positive value refuses the whole array')
  assert.equal(sanitizeInsertGr([NaN]), null)
  assert.equal(sanitizeInsertGr([-Infinity]), null)
  assert.equal(sanitizeInsertGr(['-3']), null)
  assert.equal(sanitizeInsertGr([]), null)
  assert.equal(sanitizeInsertGr('x'), null)
  assert.equal(sanitizeInsertGr(new Array(MAX_GR_POSITIONS + 1).fill(-1)), null)
})

test('MX5a: meters track entries carry gr; malformed gr is dropped, the rest of the entry kept', () => {
  const [a, b, c] = sanitizeTrackMeters([
    { id: 't1', peakL: 0.5, peakR: 0.5, rmsL: 0.1, rmsR: 0.1, gr: [-4.5, 0] },
    { id: 't2', peakL: 0.5, peakR: 0.5, rmsL: 0.1, rmsR: 0.1, gr: [2] },
    { id: 't3', peakL: 0.5, peakR: 0.5, rmsL: 0.1, rmsR: 0.1 }
  ])
  assert.deepEqual(a!.gr, [-4.5, 0])
  assert.equal(b!.gr, undefined)
  assert.equal(c!.gr, undefined)
})

test('MX5a: a strip shows the deepest reduction and 0 without any compressor', () => {
  const t = (gr?: number[]) => ({ id: 't', peakL: 0.1, peakR: 0.1, rmsL: 0.1, rmsR: 0.1, ...(gr ? { gr } : {}) })
  assert.equal(nextStripLevel(SILENT_LEVEL, t([-2, -6.5, 0]), 1).grDb, -6.5)
  assert.equal(nextStripLevel(SILENT_LEVEL, t(), 1).grDb, 0)
  assert.equal(nextStripLevel(SILENT_LEVEL, null, 1).grDb, 0)
})
