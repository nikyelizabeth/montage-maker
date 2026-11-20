import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_GR_POSITIONS, sanitizeInsertGr, sanitizePluginGr } from '../src/shared/audioProtocol'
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

test('MX5d: sanitizePluginGr accepts null (none), 0 and negative dB; a positive value or bad entry refuses the whole array', () => {
  assert.deepEqual(sanitizePluginGr([null, -6, 0]), [null, -6, 0])
  assert.equal(sanitizePluginGr([-3, 2]), null, 'a positive value is refused')
  assert.equal(sanitizePluginGr([null, NaN]), null)
  assert.equal(sanitizePluginGr(['-3']), null)
  assert.equal(sanitizePluginGr([null, null]), null, 'no slot reports anything')
  assert.equal(sanitizePluginGr([]), null)
  assert.equal(sanitizePluginGr(new Array(MAX_GR_POSITIONS + 1).fill(-1)), null)
})

test('MX5d: a strip shows the deepest of built-in and plugin-reported reduction; a plugin with none adds nothing', () => {
  const t = (extra: object) => ({ id: 't', peakL: 0.1, peakR: 0.1, rmsL: 0.1, rmsR: 0.1, ...extra })
  const [m] = sanitizeTrackMeters([t({ gr: [-2], pgr: [null, -6] })])
  assert.deepEqual(m!.pgr, [null, -6])
  assert.equal(nextStripLevel(SILENT_LEVEL, m!, 1).grDb, -6)
  assert.equal(nextStripLevel(SILENT_LEVEL, t({ gr: [-9], pgr: [-6] }), 1).grDb, -9)
  assert.equal(nextStripLevel(SILENT_LEVEL, t({ pgr: [null] }), 1).grDb, 0)
  assert.equal(sanitizeTrackMeters([t({ pgr: [4] })])[0]!.pgr, undefined, 'a positive plugin value is dropped, the entry kept')
})
