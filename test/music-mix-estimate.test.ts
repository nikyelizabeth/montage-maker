import test from 'node:test'
import assert from 'node:assert/strict'
import { estimateMixdown } from '../src/shared/music/mixEstimate'

const mk = (len: number) => ({ sampleRate: 48000, tracks: [{ id: 't', clips: [{ id: 'c', start: 0, length: len }] }], comps: [] }) as never

test('no section or empty arrangement gives no estimate', () => {
  assert.equal(estimateMixdown(null), null)
  assert.equal(estimateMixdown({ sampleRate: 48000, tracks: [], comps: [] } as never), null)
})

test('range grows with duration and low < high', () => {
  const a = estimateMixdown(mk(48000 * 60))
  const b = estimateMixdown(mk(48000 * 600))
  assert.ok(a && b)
  assert.equal(a.seconds, 60)
  assert.ok(a.time.low < a.time.high)
  assert.ok(b.time.high > a.time.high)
})
