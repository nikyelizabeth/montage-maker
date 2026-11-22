import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  HEALTH_TRANSITION_CAP,
  appendTransition,
  clearOnAirHealth,
  deriveHealthLevel,
  deriveNetworkWarnings,
  estimateBitrateKbps,
  formatHealthMetric,
  idleHealthSnapshot,
  redactHealthText,
  sampleStreamHealth,
  transitionsBetween,
  type SinkHealthCounters
} from '../src/shared/live/streamHealth'
import { LiveStreamHealth, sinkToCounters } from '../src/main/liveStreamHealth'
import { SINK_MAX_PENDING_WRITES, type SinkStatus } from '../src/main/liveNetworkSink'

const KEY = 'live_health_SECRET_key_999'
const counters = (o: Partial<SinkHealthCounters> = {}): SinkHealthCounters => ({
  state: 'live',
  backup: false,
  framesSent: 100,
  framesDropped: 0,
  framesSkipped: 0,
  bytesSent: 50_000,
  encoderPending: 0,
  encoderPendingMax: SINK_MAX_PENDING_WRITES,
  targetKbps: 3500,
  lastError: null,
  ...o
})

test('bitrate estimate needs a usable window; unknown stays null', () => {
  assert.equal(estimateBitrateKbps(1000, 100), null)
  assert.equal(estimateBitrateKbps(125_000, 1000), 1000)
  assert.equal(formatHealthMetric(null, '%'), '—')
  assert.equal(formatHealthMetric(42.6, '%'), '43%')
})

test('dropped vs skipped warnings and levels', () => {
  const ok = sampleStreamHealth({
    nowMs: 2000,
    sink: counters({ bytesSent: 437_500 }), // ~3500 kbps over 1 s
    prev: { atMs: 1000, bytesSent: 0 },
    cpuPercent: 12,
    gpuPercent: null
  })
  assert.equal(ok.level, 'ok')
  assert.equal(ok.bitrateKbps, 3500)
  assert.equal(ok.gpuPercent, null)
  assert.equal(ok.cpuPercent, 12)

  const drops = sampleStreamHealth({
    nowMs: 3000,
    sink: counters({ framesDropped: 20, framesSent: 80, encoderPending: SINK_MAX_PENDING_WRITES, bytesSent: 875_000 }),
    prev: { atMs: 2000, bytesSent: 437_500 },
    cpuPercent: 40,
    gpuPercent: null
  })
  assert.equal(drops.level, 'warn')
  assert.ok(drops.networkWarnings.some((w) => /dropped/i.test(w)))

  const recon = deriveNetworkWarnings(counters({ state: 'reconnecting', backup: true }), null)
  assert.ok(recon.some((w) => /backup/i.test(w)))
  assert.equal(deriveHealthLevel('failed', [], null), 'critical')
  assert.equal(deriveHealthLevel('idle', [], null), 'idle')
})

test('secrets never appear in health strings or snapshots', () => {
  const dirty = `rtmps://ingest.example/live/${KEY} failed for ${KEY}`
  const clean = redactHealthText(dirty, [KEY])
  assert.equal(clean.includes(KEY), false)
  assert.match(clean, /\[hidden\]|ingest|redact|failed/i)

  const snap = sampleStreamHealth({
    nowMs: 1,
    sink: counters({ state: 'failed', lastError: dirty }),
    prev: null,
    cpuPercent: null,
    gpuPercent: null
  }, [KEY])
  assert.equal(JSON.stringify(snap).includes(KEY), false)
  assert.ok(snap.lastError)
  assert.equal(snap.lastError!.includes(KEY), false)
})

test('Stop clears on-air metrics; transitions stay bounded', () => {
  const live = sampleStreamHealth({
    nowMs: 5000,
    sink: counters({ bytesSent: 200_000 }),
    prev: { atMs: 4000, bytesSent: 100_000 },
    cpuPercent: 22,
    gpuPercent: null
  })
  assert.equal(live.onAir, true)
  const cleared = clearOnAirHealth(live, 6000, 'stopped')
  assert.equal(cleared.onAir, false)
  assert.equal(cleared.bitrateKbps, null)
  assert.equal(cleared.cpuPercent, null)
  assert.equal(cleared.encoderLoad, null)
  assert.equal(cleared.networkWarnings.length, 0)
  assert.equal(cleared.framesSent, live.framesSent)
  assert.equal(cleared.level, 'idle')

  let log = transitionsBetween(null, live)
  log = transitionsBetween(live, cleared).reduce((acc, t) => appendTransition(acc, t), log)
  assert.ok(log.some((t) => t.kind === 'state'))
  let many = log
  for (let i = 0; i < HEALTH_TRANSITION_CAP + 10; i++) {
    many = appendTransition(many, { atMs: i, kind: 'adaptive', from: String(i), to: String(i + 1) })
  }
  assert.equal(many.length, HEALTH_TRANSITION_CAP)
})

test('LiveStreamHealth aggregator: sample while live, clear on stop, no secret leak', () => {
  let t = 1000
  const h = new LiveStreamHealth({ nowMs: () => t, gpuPercent: null })
  const liveStatus = (): SinkStatus => ({
    state: 'live', attempt: 0, backup: false, framesSent: 30, framesDropped: 1, framesSkipped: 2,
    bytesSent: 40_000, encoderPending: 1, targetKbps: 2500, lastError: null
  })
  t = 1000
  h.tick(liveStatus())
  t = 2200
  const mid = h.tick({ ...liveStatus(), bytesSent: 40_000 + 30_000 })
  assert.equal(mid.snapshot.onAir, true)
  assert.ok(mid.snapshot.bitrateKbps === null || mid.snapshot.bitrateKbps! > 0)
  assert.equal(mid.snapshot.framesSkipped, 2)
  assert.equal(JSON.stringify(mid).includes(KEY), false)

  t = 3000
  const stopped = h.clearOnAir({
    state: 'stopped', attempt: 0, backup: false, framesSent: 30, framesDropped: 1, framesSkipped: 2,
    bytesSent: 70_000, encoderPending: 0, targetKbps: null, lastError: null
  })
  assert.equal(stopped.snapshot.onAir, false)
  assert.equal(stopped.snapshot.bitrateKbps, null)
  assert.ok(stopped.transitions.length >= 1)

  // Polling while stopped must not grow the log forever.
  const n = stopped.transitions.length
  h.sample({
    state: 'stopped', attempt: 0, backup: false, framesSent: 30, framesDropped: 1, framesSkipped: 2,
    bytesSent: 70_000, encoderPending: 0, targetKbps: null, lastError: null
  })
  h.sample({
    state: 'stopped', attempt: 0, backup: false, framesSent: 30, framesDropped: 1, framesSkipped: 2,
    bytesSent: 70_000, encoderPending: 0, targetKbps: null, lastError: null
  })
  assert.equal(h.view().transitions.length, n)

  const c = sinkToCounters(liveStatus())
  assert.equal(c.encoderPendingMax, SINK_MAX_PENDING_WRITES)
  assert.equal(idleHealthSnapshot().level, 'idle')
})
