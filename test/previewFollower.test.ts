import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { TransportState } from '../src/shared/audioProtocol'
import { DEFAULT_DRIFT_POLICY } from '../src/shared/music/transportDrift'
import { TempoMap, defaultSync, type SyncModel } from '../src/shared/music/timebase'
import { TransportFollower, type FollowContext } from '../src/renderer/src/preview/follower'

interface Case {
  name: string
  sampleRate: number; seconds: number; warmupMs: number; reportHz: number; delayMs: number; jitterMs: number
  followerPpm: number; devicePpm: number; seed: number
  outage?: [number, number]
  jump?: { atMs: number; bySec: number }
  tol: { maxDriftMs: number; maxSeeks: number; recoverMs?: number }
}
const fx = JSON.parse(readFileSync(new URL('./fixtures/transportDrift.json', import.meta.url), 'utf8')) as { defaults: Omit<Case, 'name' | 'tol'>; cases: Case[] }

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const ctxFor = (sr: number, sync: SyncModel = defaultSync(), durationSec = 3600): FollowContext => ({
  tempo: new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, sr),
  sync,
  fps: { num: 30, den: 1 },
  durationSec,
})

const report = (o: Partial<TransportState> & { samplePosition: number; seq: number; ns: number; sampleRate: number }): TransportState => ({
  hostTimeNs: o.ns, reportTimeNs: o.ns, outputLatencySamples: 0, inputLatencySamples: 0, playing: true, xruns: 0,
  clockSource: 'null', master: 'audio', syncState: 'fallback', ...o,
})

/**
 * Same simulation as test/transportDrift.test.ts, but the video follower is the preview adapter: its position is in
 * video seconds, it is stepped every 16 ms (one displayed frame) and it plays at the rate the adapter returns.
 * Service time = true time; the master's heard position runs at sr*(1+devicePpm), the follower's clock at (1+followerPpm).
 */
function simulate(c: Case) {
  const sr = c.sampleRate, rand = rng(c.seed)
  const ctx = ctxFor(sr)
  const jumpSamples = c.jump ? Math.round(c.jump.bySec * sr) : 0
  const master = (ms: number) => Math.round((ms / 1000) * sr * (1 + c.devicePpm * 1e-6)) + (c.jump && ms >= c.jump.atMs ? jumpSamples : 0) + 10 * sr
  const fRate = 1 + c.followerPpm * 1e-6
  const reportEvery = 1000 / c.reportHz
  const pending: { arrive: number; rep: TransportState }[] = []
  const f = new TransportFollower()
  let nextReport = 0, seq = 0
  let follower = master(0) / sr, playing = true, rate = 1, seeks = 0, maxDriftMs = 0, maxSlew = 0
  let recoveredAt: number | null = null
  for (let ms = 0; ms <= c.seconds * 1000; ms++) {
    if (ms >= nextReport) {
      nextReport += reportEvery
      const lost = c.outage && ms >= c.outage[0] && ms < c.outage[1]
      if (!lost) pending.push({ arrive: ms + c.delayMs + rand() * c.jitterMs, rep: report({ samplePosition: master(ms), seq: ++seq, ns: ms * 1e6, sampleRate: sr }) })
    }
    // The follower's own clock reads `ms * fRate`; arrival times are stamped on it.
    while (pending.length && pending[0]!.arrive <= ms) {
      const p = pending.shift()!
      f.onReport(p.rep, p.arrive * fRate)
    }
    follower += (1 / 1000) * fRate * rate
    if (ms % 16 === 0) {
      const s = f.step(ms * fRate, follower, playing, ctx)
      if (s.kind === 'seek' || s.kind === 'start') { follower = s.seekSec; rate = 1; seeks++; playing = true }
      else if (s.kind === 'stop') { follower = s.seekSec; playing = false }
      else if (s.kind === 'rate') rate = s.rate
      maxSlew = Math.max(maxSlew, Math.abs(rate - 1))
    }
    const driftMs = (follower - master(ms) / sr) * 1000
    const inJump = c.jump && ms >= c.jump.atMs && recoveredAt === null
    if (inJump && Math.abs(driftMs) <= c.tol.maxDriftMs) recoveredAt = ms - c.jump!.atMs
    if (ms >= c.warmupMs && !inJump) maxDriftMs = Math.max(maxDriftMs, Math.abs(driftMs))
  }
  return { seeks, maxDriftMs, maxSlew, recoveredAt }
}

// Measured in the app (r13-transport-follower harness, null device): reports every 43-95 ms with 0-50 ms delivery jitter.
const appCases = [
  { name: 'in-app delivery: 15 Hz reports, 0-50 ms jitter, +100 ppm', reportHz: 15, jitterMs: 50, followerPpm: 100, tol: { maxDriftMs: 25, maxSeeks: 0 } },
  { name: 'in-app delivery: 15 Hz reports, 0-50 ms jitter, -1000 ppm', reportHz: 15, jitterMs: 50, followerPpm: -1000, tol: { maxDriftMs: 25, maxSeeks: 0 } },
]

for (const raw of [...fx.cases, ...appCases]) {
  const c: Case = { ...fx.defaults, ...raw } as Case
  test(`preview follower fixture: ${c.name}`, () => {
    const r = simulate(c)
    console.log(`# ${c.name}: maxDrift ${r.maxDriftMs.toFixed(2)} ms (tol ${c.tol.maxDriftMs}), seeks ${r.seeks} (max ${c.tol.maxSeeks}), max slew ${(r.maxSlew * 100).toFixed(2)} %${c.jump ? `, recovered in ${r.recoveredAt} ms (tol ${c.tol.recoverMs})` : ''}`)
    assert.ok(r.maxDriftMs <= c.tol.maxDriftMs, `max drift ${r.maxDriftMs} ms > ${c.tol.maxDriftMs}`)
    assert.ok(r.seeks <= c.tol.maxSeeks, `seeks ${r.seeks} > ${c.tol.maxSeeks}`)
    assert.ok(r.maxSlew <= DEFAULT_DRIFT_POLICY.maxSlew + 1e-12)
    if (c.jump) {
      assert.equal(r.seeks, 1, 'a master jump is one seek')
      assert.ok(r.recoveredAt !== null && r.recoveredAt <= c.tol.recoverMs!, `recovered in ${r.recoveredAt} ms`)
    }
  })
}

test('no report, foreign master or stale report: nothing to do', () => {
  const f = new TransportFollower()
  const ctx = ctxFor(48000)
  assert.deepEqual(f.step(0, 0, true, ctx), { kind: 'none', stale: false })
  f.onReport(report({ samplePosition: 48000, seq: 1, ns: 0, sampleRate: 48000, master: 'video' }), 0)
  assert.equal(f.step(10, 0, true, ctx).kind, 'none')
  f.onReport(report({ samplePosition: 48000, seq: 2, ns: 0, sampleRate: 48000 }), 0)
  assert.deepEqual(f.step(300, 0, true, ctx), { kind: 'none', stale: true })
  assert.equal(f.step(10, 1, true, null).kind, 'none')
})

test('master plays and the picture is paused: start at the heard position (output latency removed, sync offset applied)', () => {
  const f = new TransportFollower()
  const sync = { ...defaultSync(), videoOffsetSamples: 4800 }
  f.onReport(report({ samplePosition: 96000, seq: 1, ns: 0, sampleRate: 48000, outputLatencySamples: 480 }), 100)
  const s = f.step(110, 0, false, ctxFor(48000, sync))
  assert.equal(s.kind, 'start')
  // heard = 96000 + 10 ms (480) - 480 = 96000; video = (96000 - 4800) / 48000 = 1.9 s
  assert.ok(s.kind === 'start' && Math.abs(s.seekSec - 1.9) < 1e-9)
})

test('a picture paused by the person while the master plays stays paused until the master starts again', () => {
  const f = new TransportFollower()
  const ctx = ctxFor(48000)
  f.onReport(report({ samplePosition: 48000, seq: 1, ns: 0, sampleRate: 48000 }), 0)
  assert.equal(f.step(0, 0, false, ctx).kind, 'start')
  assert.equal(f.step(16, 1, true, ctx).kind, 'rate')
  assert.equal(f.step(32, 1, false, ctx).kind, 'none') // paused by the person
  f.onReport(report({ samplePosition: 50000, seq: 2, ns: 40e6, sampleRate: 48000, playing: false }), 40)
  assert.equal(f.step(48, 1, false, ctx).kind, 'stop')
  f.onReport(report({ samplePosition: 50000, seq: 3, ns: 60e6, sampleRate: 48000 }), 60)
  assert.equal(f.step(64, 1, false, ctx).kind, 'start')
})

test('never starts past the last video frame', () => {
  const f = new TransportFollower()
  f.onReport(report({ samplePosition: 48000 * 20, seq: 1, ns: 0, sampleRate: 48000 }), 0)
  assert.equal(f.step(5, 0, false, ctxFor(48000, defaultSync(), 10)).kind, 'none')
})

test('master stopped: pause and seek to the exact position once per report', () => {
  const f = new TransportFollower()
  const ctx = ctxFor(48000)
  f.onReport(report({ samplePosition: 72000, seq: 5, ns: 0, sampleRate: 48000, playing: false }), 0)
  assert.deepEqual(f.step(20, 1.4, true, ctx), { kind: 'stop', seekSec: 1.5 })
  // A stopped report does not extrapolate and is acted on once: the user may scrub the paused picture afterwards.
  assert.deepEqual(f.step(40, 0.2, false, ctx), { kind: 'none', stale: false })
})

test('M1: stopped heartbeats with new seq and the same position give exactly one stop; a stopped locate gives one more', () => {
  const f = new TransportFollower()
  const ctx = ctxFor(48000)
  const kinds: string[] = []
  for (let i = 0; i < 5; i++) {
    f.onReport(report({ samplePosition: 72000, seq: 10 + i, ns: i * 250e6, sampleRate: 48000, playing: false }), i * 250)
    kinds.push(f.step(i * 250 + 5, i === 0 ? 1.4 : 0.2, false, ctx).kind)
  }
  assert.deepEqual(kinds, ['stop', 'none', 'none', 'none', 'none'])
  f.onReport(report({ samplePosition: 96000, seq: 20, ns: 1500e6, sampleRate: 48000, playing: false }), 1500)
  assert.deepEqual(f.step(1505, 0.2, false, ctx), { kind: 'stop', seekSec: 2 })
  f.onReport(report({ samplePosition: 96000, seq: 21, ns: 1750e6, sampleRate: 48000, playing: false }), 1750)
  assert.equal(f.step(1755, 0.7, false, ctx).kind, 'none')
  // playing -> stopped at the same place as before is a new edge: acted on.
  f.onReport(report({ samplePosition: 96000, seq: 22, ns: 2000e6, sampleRate: 48000 }), 2000)
  assert.equal(f.step(2005, 0.7, false, ctx).kind, 'start')
  f.onReport(report({ samplePosition: 96000, seq: 23, ns: 2250e6, sampleRate: 48000, playing: false }), 2250)
  assert.equal(f.step(2255, 2.25, true, ctx).kind, 'stop')
})

test('L1: during pre-roll (master before video time 0) the picture is held at 0 once, then starts at 0', () => {
  const f = new TransportFollower()
  const ctx = ctxFor(48000, { ...defaultSync(), videoOffsetSamples: 48000 })
  f.onReport(report({ samplePosition: 24000, seq: 1, ns: 0, sampleRate: 48000 }), 0)
  assert.deepEqual(f.step(5, 0, true, ctx), { kind: 'stop', seekSec: 0 })
  const later: string[] = []
  for (let i = 1; i <= 5; i++) later.push(f.step(5 + i * 16, 0, false, ctx).kind)
  assert.deepEqual(later, ['none', 'none', 'none', 'none', 'none'], 'no per-frame re-seek in pre-roll')
  f.onReport(report({ samplePosition: 48000 + 480, seq: 2, ns: 510e6, sampleRate: 48000 }), 510)
  const s = f.step(510, 0, false, ctx)
  assert.ok(s.kind === 'start' && Math.abs(s.seekSec - 0.01) < 1e-9, JSON.stringify(s))
})

test('L3: one stale gap does not restart a picture the person paused while the music plays', () => {
  const f = new TransportFollower()
  const ctx = ctxFor(48000)
  f.onReport(report({ samplePosition: 48000, seq: 1, ns: 0, sampleRate: 48000 }), 0)
  assert.equal(f.step(0, 0, false, ctx).kind, 'start')
  assert.equal(f.step(16, 1, true, ctx).kind, 'rate')
  assert.equal(f.step(32, 1, false, ctx).kind, 'none') // paused by the person
  assert.deepEqual(f.step(400, 1, false, ctx), { kind: 'none', stale: true }) // one late report
  f.onReport(report({ samplePosition: 48000 * 2, seq: 2, ns: 1000e6, sampleRate: 48000 }), 1000)
  assert.equal(f.step(1000, 1, false, ctx).kind, 'none', 'still paused')
})

test('playing: small drift holds at rate 1, larger drift slews within 5 %, 80 ms seeks', () => {
  const f = new TransportFollower()
  const ctx = ctxFor(48000)
  f.onReport(report({ samplePosition: 48000, seq: 1, ns: 0, sampleRate: 48000 }), 0)
  const hold = f.step(0, 1.005, true, ctx)
  assert.ok(hold.kind === 'rate' && hold.rate === 1)
  const slew = f.step(0, 1.03, true, ctx)
  assert.ok(slew.kind === 'rate' && slew.rate < 1 && slew.rate >= 0.95 && Math.abs(slew.driftMs - 30) < 1e-6)
  assert.deepEqual(f.step(0, 1.2, true, ctx), { kind: 'seek', seekSec: 1 })
})

test('going stale while correcting returns the rate to 1 once', () => {
  const f = new TransportFollower()
  const ctx = ctxFor(48000)
  f.onReport(report({ samplePosition: 48000, seq: 1, ns: 0, sampleRate: 48000 }), 0)
  assert.ok((f.step(0, 1.03, true, ctx) as { rate: number }).rate < 1)
  assert.deepEqual(f.step(400, 1.5, true, ctx), { kind: 'rate', rate: 1, driftMs: 0 })
  assert.deepEqual(f.step(420, 1.5, true, ctx), { kind: 'none', stale: true })
})

test('a report at another rate than the project is ignored (no drift from mixed rates)', () => {
  const f = new TransportFollower()
  f.onReport(report({ samplePosition: 44100, seq: 1, ns: 0, sampleRate: 44100 }), 0)
  assert.equal(f.step(0, 0, false, ctxFor(48000)).kind, 'none')
})

test('older reports are ignored; a restarted service (seq from 1 again) is taken after the stale time', () => {
  const f = new TransportFollower()
  const ctx = ctxFor(48000)
  f.onReport(report({ samplePosition: 48000, seq: 10, ns: 0, sampleRate: 48000 }), 0)
  f.onReport(report({ samplePosition: 480000, seq: 9, ns: 0, sampleRate: 48000 }), 5)
  assert.ok(f.step(5, 1, true, ctx).kind === 'rate')
  f.onReport(report({ samplePosition: 480000, seq: 1, ns: 0, sampleRate: 48000 }), 1000)
  assert.deepEqual(f.step(1000, 1, true, ctx), { kind: 'seek', seekSec: 10 })
})
