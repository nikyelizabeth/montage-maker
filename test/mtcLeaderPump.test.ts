import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MtcLeaderPump, MTC_LOOKAHEAD_MS, type MtcLeaderConfig, type TransportSnapshot } from '../src/main/timecodeSyncPump'
import { MtcDecoder, decodeFullFrame, timecodeToFrames, MIDI_QUARTER_FRAME } from '../src/shared/music/midiSync'
import { validateRequest } from '../src/shared/audioProtocol'
import type { LtcRateId } from '../src/shared/ltcProtocol'

type Sent = { bytes: number[]; dueNs: number; cancel: boolean; at: number }

/** Fake service + transport on a simulated host clock (ns). The transport plays at speed 1 from `startAt`. */
function rig(rate: LtcRateId) {
  let t = 5e9
  const sent: Sent[] = []
  const requests: Record<string, unknown>[] = []
  let cfg: MtcLeaderConfig = { on: true, outputId: 'out-1', rate, startOffsetFrames: 0 }
  let tr: { playing: boolean; base: number; at: number } = { playing: false, base: 0, at: t }
  const pump = new MtcLeaderPump({
    nowMs: () => t / 1e6,
    config: () => cfg,
    transport: (): TransportSnapshot => {
      const pos = tr.playing ? tr.base + (t - tr.at) / 1e9 : tr.base
      return { playing: tr.playing, samplePosition: Math.round(pos * 48000), sampleRate: 48000, hostTimeNs: t }
    },
    request: async (m) => {
      assert.equal(validateRequest({ ...m, id: 1 }).ok, true, 'every request is a valid midiOutputSystem')
      requests.push(m)
      for (const p of m['packets'] as Array<{ bytes: number[]; dueNs: number }>) sent.push({ ...p, cancel: m['cancel'] === true, at: t })
      return { type: 'reply', ok: true, result: { queued: (m['packets'] as unknown[]).length, refused: 0, sent: sent.length, nowHostNs: Math.round(t) } }
    },
  })
  const run = async (ms: number) => { for (const end = t + ms * 1e6; t < end; t += 25e6) await pump.tick() }
  return {
    pump, sent, requests, run,
    play: (base: number) => { tr = { playing: true, base, at: t } },
    stop: () => { tr = { playing: false, base: tr.playing ? tr.base + (t - tr.at) / 1e9 : tr.base, at: t } },
    set: (c: Partial<MtcLeaderConfig>) => { cfg = { ...cfg, ...c } },
    now: () => t,
  }
}

for (const [rate, label] of [[2, '25'], [3, '29.97 DF']] as const) {
  test(`MTC leader pump ${label}: a 2 s play gives one full frame then quarter-frame sets the decoder reads, due on time`, async () => {
    const r = rig(rate)
    await r.run(100)
    assert.equal(r.sent.filter(p => p.bytes.length === 10).length, 1, 'stopped: one full frame for the position')
    r.sent.length = 0
    r.play(0)
    await r.run(2000)
    const fulls = r.sent.filter(p => p.bytes.length === 10)
    assert.equal(fulls.length, 1, 'play start: exactly one full frame')
    assert.equal(r.sent[0]!.bytes.length, 10); assert.equal(r.sent[0]!.cancel, true)
    const qf = r.sent.filter(p => p.bytes[0] === MIDI_QUARTER_FRAME)
    const dec = new MtcDecoder()
    const sets: number[] = []
    let last = -Infinity
    for (const p of qf) {
      assert.ok(p.dueNs > last, 'strictly increasing due times')
      assert.ok(p.dueNs >= p.at - 1e6 && p.dueNs <= p.at + MTC_LOOKAHEAD_MS * 1e6 + 1e6, 'queued at most the look-ahead early, never late')
      last = p.dueNs
      const tc = dec.onQuarterFrame(p.bytes[1]!)
      if (tc) sets.push(timecodeToFrames(tc))
    }
    assert.equal(dec.dropped, 0)
    const fps = rate === 2 ? 25 : 30000 / 1001
    assert.ok(Math.abs(sets.length - Math.floor(fps)) <= 2, `${sets.length} sets in 2 s`)
    for (let i = 1; i < sets.length; i++) assert.equal(sets[i]! - sets[i - 1]!, 2, 'consecutive sets')
    // Quarter frames are 1/(4 fps) apart on the host clock.
    const gaps = qf.slice(1).map((p, i) => p.dueNs - qf[i]!.dueNs)
    for (const g of gaps) assert.ok(Math.abs(g - 1e9 / (4 * fps)) < 1e5, `gap ${g}`)
  })
}

test('MTC leader pump: a locate while playing cancels pending quarter frames and sends exactly one full frame', async () => {
  const r = rig(2)
  r.play(0)
  await r.run(500)
  r.sent.length = 0
  r.play(10) // locate to 10 s, still playing
  await r.run(25)
  await r.run(500)
  const fulls = r.sent.filter(p => p.bytes.length === 10)
  assert.equal(fulls.length, 1)
  assert.equal(fulls[0]!.cancel, true)
  const tc = decodeFullFrame(fulls[0]!.bytes)!
  assert.deepEqual([tc.seconds, tc.frames], [10, 0])
  const after = r.sent.filter(p => p.bytes[0] === MIDI_QUARTER_FRAME)
  assert.equal(after[0]!.bytes[1]! >> 4, 0, 'quarter frames resume on piece 0')
})

test('MTC leader pump: stop sends one full frame with cancel; Off cancels and sends nothing more', async () => {
  const r = rig(2)
  r.play(0)
  await r.run(300)
  r.sent.length = 0
  r.stop()
  await r.run(300)
  assert.equal(r.sent.length, 1); assert.equal(r.sent[0]!.bytes.length, 10); assert.equal(r.sent[0]!.cancel, true)
  r.play(1)
  await r.run(100)
  const n = r.requests.length
  r.set({ on: false })
  await r.run(200)
  assert.equal(r.requests.length, n + 1, 'one cancel request, then silence')
  assert.deepEqual([r.requests[n]!['cancel'], (r.requests[n]!['packets'] as unknown[]).length], [true, 0])
  assert.equal(r.pump.status().outputId, null)
})

test('MTC leader pump: a refused output reports a plain reason and keeps trying', async () => {
  let ok = false
  const pump = new MtcLeaderPump({
    nowMs: () => 0,
    config: () => ({ on: true, outputId: 'gone', rate: 2, startOffsetFrames: 0 }),
    transport: () => ({ playing: false, samplePosition: 0, sampleRate: 48000, hostTimeNs: 0 }),
    request: async (m) => ok ? { type: 'reply', ok: true, result: { queued: (m['packets'] as unknown[]).length, refused: 0, sent: 0, nowHostNs: 1 } } : { type: 'reply', ok: false, error: 'MIDI output is not selected' },
  })
  await pump.tick()
  assert.match(pump.status().error!, /MIDI devices/)
  ok = true
  await pump.tick()
  assert.equal(pump.status().error, null)
})
