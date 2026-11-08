import test from 'node:test'
import assert from 'node:assert/strict'
import { jobPercent } from '../src/shared/jobs'

const base = { total: 0, done: 0, skipped: 0 }

test('convert/split: finished units over total', () => {
  assert.equal(jobPercent({ ...base, type: 'convert', total: 4, done: 1 }), 25)
  assert.equal(jobPercent({ ...base, type: 'split', total: 4, done: 2, skipped: 1 }), 75)
  assert.equal(jobPercent({ ...base, type: 'audio-render', total: 2, done: 2 }), 100)
})

test('unknown total is null, never a fake number', () => {
  assert.equal(jobPercent({ ...base, type: 'convert' }), null)
})

test('render uses its measured fraction, clamped; null without it', () => {
  const render = (fraction: number) => ({ batchIndex: 0, batchCount: 1, stage: 'compose', fraction, segmentsDone: 0, segmentsTotal: 0, segmentsCached: 0, encodeTime: 0, encodeDuration: 0, elapsed: 0, eta: null }) as never
  assert.equal(jobPercent({ ...base, type: 'render', total: 3, done: 1, render: render(0.426) }), 43)
  assert.equal(jobPercent({ ...base, type: 'render', render: render(1.7) }), 100)
  assert.equal(jobPercent({ ...base, type: 'render', total: 3, done: 1 }), null)
})

test('extract uses bytes when the total is known', () => {
  const extract = (bytes: number, totalBytes: number | null) => ({ stage: 'downloading', bytes, totalBytes, convert: false, destination: '', items: [] }) as never
  assert.equal(jobPercent({ ...base, type: 'extract', extract: extract(50, 200) }), 25)
  assert.equal(jobPercent({ ...base, type: 'extract', extract: extract(50, null) }), null)
})
