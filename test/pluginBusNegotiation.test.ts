// DAW-E3: bus/channel-layout negotiation table (src/shared/plugins/busNegotiation.ts). Headless, no device.
import assert from 'node:assert/strict'
import test from 'node:test'
import { negotiateBus, type BusPlan } from '../src/shared/plugins/busNegotiation'
import { discreteLayout, getStandardLayout, type Layout } from '../src/shared/music/channelLayout'
import type { BusLayout } from '../src/shared/plugins/scan'

const L = (id: string): Layout => getStandardLayout(id)!
const fx = (...counts: number[]): BusLayout[] => counts.map((c) => ({ inputs: [c], outputs: [c] }))
const plan = (r: ReturnType<typeof negotiateBus>): BusPlan => { assert.equal(r.ok, true, r.ok ? '' : r.message); return r as BusPlan }

/** Every track channel is either processed (input route) or passed through; nothing vanishes. */
function assertNoChannelDropped(track: Layout, p: BusPlan): void {
  const n = track.kind === 'discrete' ? track.count : track.channels.length
  const carried = new Set([...(p.input?.routes.map((r) => r.from) ?? []), ...p.passThrough])
  for (let i = 0; i < n; i++) assert.ok(carried.has(i), `track channel ${i} dropped`)
  const back = new Set(p.output.routes.map((r) => r.from))
  for (let i = 0; i < p.pluginChannels; i++) assert.ok(back.has(i), `plugin output ${i} dropped`)
}

test('stereo track + stereo plugin: exact, no notice', () => {
  const p = plan(negotiateBus(L('2.0'), 'effect', fx(2)))
  assert.equal(p.mode, 'exact')
  assert.equal(p.pluginChannels, 2)
  assert.equal(p.notice, null)
  assert.deepEqual(p.passThrough, [])
})

test('track 5.1 with stereo-only plugin => stereo fallback reported, other channels pass through', () => {
  const t = L('5.1')
  const p = plan(negotiateBus(t, 'effect', fx(2), 'Echo'))
  assert.equal(p.mode, 'subset')
  assert.equal(p.pluginChannels, 2)
  assert.equal(p.pluginLayout.id, '2.0')
  assert.deepEqual(p.input!.routes, [{ from: 0, to: 0, gain: 1 }, { from: 1, to: 1, gain: 1 }])
  assert.deepEqual(p.passThrough, [2, 3, 4, 5])
  assert.match(p.notice!, /Echo runs as Stereo \(2\.0\), adapted from 5\.1: C, LFE, Ls, Rs pass through unprocessed/)
  assertNoChannelDropped(t, p)
})

test('track 7.1 with 5.1-capable plugin => 5.1 reported (most channels processed wins over stereo)', () => {
  const t = L('7.1')
  const p = plan(negotiateBus(t, 'effect', fx(2, 6)))
  assert.equal(p.mode, 'subset')
  assert.equal(p.pluginLayout.id, '5.1')
  assert.equal(p.layoutIndex, 1)
  // 5.1 Ls/Rs land on 7.1 side surrounds (Lss/Rss); rear surrounds pass through
  assert.deepEqual(p.passThrough, [6, 7])
  assert.match(p.notice!, /runs as 5\.1, adapted from 7\.1: Lrs, Rrs pass through/)
  assertNoChannelDropped(t, p)
})

test('no accepted layout => insert refused', () => {
  const r = negotiateBus(L('2.0'), 'effect', [])
  assert.equal(r.ok, false)
  assert.equal(r.ok ? '' : r.reason, 'no-layouts')
  // an effect whose only layout has mismatched in/out is not offered automatically
  const r2 = negotiateBus(L('2.0'), 'effect', [{ inputs: [1], outputs: [2] }])
  assert.equal(r2.ok, false)
})

test('upmix that would lose a plugin output channel (LFE into stereo) => refused, no channel dropped', () => {
  const r = negotiateBus(L('2.0'), 'effect', fx(6), 'Surround Verb')
  assert.equal(r.ok, false)
  assert.equal(r.ok ? '' : r.reason, 'no-lossless-layout')
  assert.match(r.ok ? '' : r.message, /Surround Verb accepts 5\.1, which cannot carry every channel of Stereo \(2\.0\)/)
})

test('mono track + stereo-only plugin => upmix, folded back, reported', () => {
  const t = L('mono')
  const p = plan(negotiateBus(t, 'effect', fx(2)))
  assert.equal(p.mode, 'upmix')
  assert.equal(p.pluginChannels, 2)
  assert.match(p.notice!, /folded back to Mono/)
  assertNoChannelDropped(t, p)
})

test('stereo track + mono-only plugin => refused (would need a split or a downmix the user confirms)', () => {
  const r = negotiateBus(L('2.0'), 'effect', fx(1))
  assert.equal(r.ok, false)
})

test('discrete 3-channel track + stereo plugin => channels 0,1 processed, channel 2 passes through', () => {
  const t = discreteLayout('d3', '3 channels', 3)
  const p = plan(negotiateBus(t, 'effect', fx(2)))
  assert.equal(p.mode, 'subset')
  assert.deepEqual(p.passThrough, [2])
  assertNoChannelDropped(t, p)
})

test('instrument: no input bus; stereo instrument on 5.1 track => other channels stay silent, reported', () => {
  const t = L('5.1')
  const p = plan(negotiateBus(t, 'instrument', [{ inputs: [], outputs: [2] }]))
  assert.equal(p.input, null)
  assert.equal(p.mode, 'subset')
  assert.match(p.notice!, /stay silent/)
  const exact = plan(negotiateBus(L('2.0'), 'instrument', [{ inputs: [], outputs: [2] }]))
  assert.equal(exact.mode, 'exact')
  assert.equal(exact.input, null)
})

test('sidechain bus present: plan works, notice says the auxiliary bus is not connected', () => {
  const p = plan(negotiateBus(L('2.0'), 'effect', [{ inputs: [2, 2], outputs: [2] }]))
  assert.equal(p.mode, 'exact')
  assert.match(p.notice!, /sidechain\/auxiliary buses are not connected/)
})
