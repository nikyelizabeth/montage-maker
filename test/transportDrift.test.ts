import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { audiblePositionAt, serviceNowNs, type TransportState } from '../src/shared/audioProtocol'
import { DEFAULT_DRIFT_POLICY, correctDrift } from '../src/shared/music/transportDrift'
import { RESEEK_THRESHOLD_SAMPLES } from '../src/shared/music/transportAuthority'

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

/** Service time = true time. The master's heard position runs at sr*(1+devicePpm) per service second; the follower's clock at (1+followerPpm). */
function simulate(c: Case) {
  const sr = c.sampleRate, rand = rng(c.seed)
  const jumpSamples = c.jump ? Math.round(c.jump.bySec * sr) : 0
  const master = (ms: number) => Math.round((ms / 1000) * sr * (1 + c.devicePpm * 1e-6)) + (c.jump && ms >= c.jump.atMs ? jumpSamples : 0) + 10 * sr
  const fRate = 1 + c.followerPpm * 1e-6
  const reportEvery = 1000 / c.reportHz
  const pending: { arrive: number; rep: TransportState }[] = []
  let latest: { arrive: number; rep: TransportState } | null = null
  let nextReport = 0, seq = 0
  let follower = master(0), rate = 1, correcting = false, seeks = 0, maxDriftMs = 0, maxSlew = 0
  let recoveredAt: number | null = null
  for (let ms = 0; ms <= c.seconds * 1000; ms++) {
    if (ms >= nextReport) {
      nextReport += reportEvery
      const lost = c.outage && ms >= c.outage[0] && ms < c.outage[1]
      if (!lost) {
        const rep: TransportState = {
          samplePosition: master(ms), hostTimeNs: ms * 1e6, reportTimeNs: ms * 1e6, outputLatencySamples: 0, inputLatencySamples: 0, sampleRate: sr,
          playing: true, xruns: 0, seq: ++seq, clockSource: 'device', master: 'audio', syncState: 'locked',
        }
        pending.push({ arrive: ms + c.delayMs + rand() * c.jitterMs, rep })
      }
    }
    while (pending.length && pending[0]!.arrive <= ms) {
      const p = pending.shift()!
      if (!latest || p.rep.seq > latest.rep.seq) latest = p
    }
    follower += (sr / 1000) * fRate * rate
    if (latest && ms % 16 === 0) {
      const age = (ms - latest.arrive) * fRate
      const est = audiblePositionAt(latest.rep, serviceNowNs(latest.rep, age))
      const d = correctDrift({ followerSample: follower, masterSample: est, sampleRate: sr, masterPlaying: true, reportAgeMs: age, correcting })
      correcting = d.correcting
      rate = d.rate
      maxSlew = Math.max(maxSlew, Math.abs(rate - 1))
      if (d.action === 'seek') { follower = d.seekTo!; seeks++ }
    }
    const driftMs = ((follower - master(ms)) / sr) * 1000
    const inJump = c.jump && ms >= c.jump.atMs && recoveredAt === null
    if (inJump && Math.abs(driftMs) <= c.tol.maxDriftMs) recoveredAt = ms - c.jump!.atMs
    if (ms >= c.warmupMs && !inJump) maxDriftMs = Math.max(maxDriftMs, Math.abs(driftMs))
  }
  return { seeks, maxDriftMs, maxSlew, recoveredAt }
}

for (const raw of fx.cases) {
  const c: Case = { ...fx.defaults, ...raw } as Case
  test(`drift fixture: ${c.name}`, () => {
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

const base = { sampleRate: 48000, masterPlaying: true, reportAgeMs: 10, correcting: false }

test('policy: reseek threshold equals RESEEK_THRESHOLD_SAMPLES; engage > release (hysteresis)', () => {
  for (const sr of [44100, 48000, 96000]) assert.equal(Math.round(DEFAULT_DRIFT_POLICY.reseekSec * sr), RESEEK_THRESHOLD_SAMPLES(sr))
  assert.ok(DEFAULT_DRIFT_POLICY.engageSec > DEFAULT_DRIFT_POLICY.releaseSec)
})

test('decisions: hold inside engage, slew with sign, release below 2 ms, seek at 80 ms', () => {
  assert.equal(correctDrift({ ...base, followerSample: 400, masterSample: 0 }).action, 'hold') // 8.3 ms
  const ahead = correctDrift({ ...base, followerSample: 960, masterSample: 0 }) // 20 ms ahead -> slow down
  assert.equal(ahead.action, 'slew')
  assert.ok(ahead.rate < 1 && ahead.rate >= 0.95)
  assert.ok(Math.abs(ahead.rate - (1 - 0.02 / 0.5)) < 1e-12)
  const behind = correctDrift({ ...base, followerSample: 0, masterSample: 960 })
  assert.ok(behind.rate > 1)
  assert.equal(correctDrift({ ...base, correcting: true, followerSample: 400, masterSample: 0 }).action, 'slew') // still above release
  assert.equal(correctDrift({ ...base, correcting: true, followerSample: 90, masterSample: 0 }).action, 'hold') // 1.9 ms: released
  const s = correctDrift({ ...base, followerSample: 0, masterSample: 3840 })
  assert.deepEqual([s.action, s.seekTo, s.rate, s.correcting], ['seek', 3840, 1, false])
  assert.equal(correctDrift({ ...base, followerSample: 0, masterSample: 3839 }).action, 'slew')
})

test('slew is clamped to +-5 %', () => {
  assert.ok(Math.abs(correctDrift({ ...base, followerSample: 3800, masterSample: 0 }).rate - 0.95) < 1e-12)
  assert.ok(Math.abs(correctDrift({ ...base, followerSample: 0, masterSample: 3800 }).rate - 1.05) < 1e-12)
})

test('stale report: hold at rate 1, never seek; master stopped: seek to the exact position when off', () => {
  const st = correctDrift({ ...base, reportAgeMs: 300, followerSample: 0, masterSample: 48000 })
  assert.deepEqual([st.action, st.rate, st.stale], ['hold', 1, true])
  const stopped = correctDrift({ ...base, masterPlaying: false, followerSample: 200, masterSample: 0 })
  assert.deepEqual([stopped.action, stopped.seekTo], ['seek', 0])
  assert.equal(correctDrift({ ...base, masterPlaying: false, followerSample: 50, masterSample: 0 }).action, 'hold')
})
