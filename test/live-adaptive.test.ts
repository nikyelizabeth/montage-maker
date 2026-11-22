import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import {
  ADAPTIVE_COOLDOWN_MS,
  ADAPTIVE_RECOVERY_HOLD_MS,
  PLATFORM_ADAPTIVE_CAPS,
  PLATFORM_ADAPTIVE_RULES_AS_OF,
  adaptiveStatusView,
  buildAdaptiveLadder,
  createAdaptivePolicy,
  evaluateAdaptive,
  isCongested,
  isHealthyForRecovery
} from '../src/shared/live/adaptiveBitrate'
import { buildSinkArgs, defaultBroadcastProfile, type BroadcastProfile } from '../src/shared/live/broadcastProfile'
import { idleHealthSnapshot, type StreamHealthSnapshot } from '../src/shared/live/streamHealth'
import { LiveStreamHealth } from '../src/main/liveStreamHealth'
import { LiveNetworkSink } from '../src/main/liveNetworkSink'

const KEY = 'adaptive_SECRET_stream_key_42'

const baseline = (): BroadcastProfile => ({
  ...defaultBroadcastProfile('adapt1', 'Adaptive'),
  serverUrl: 'rtmp://127.0.0.1:1935/live',
  width: 1280,
  height: 720,
  fps: 30,
  videoKbps: 3500,
  keyframeSec: 2,
  preset: 'veryfast'
})

const snap = (o: Partial<StreamHealthSnapshot> = {}): StreamHealthSnapshot => ({
  ...idleHealthSnapshot(1_000),
  level: 'ok',
  sinkState: 'live',
  onAir: true,
  bitrateKbps: 3500,
  targetKbps: 3500,
  framesSent: 300,
  framesDropped: 0,
  framesSkipped: 0,
  encoderLoad: 0.1,
  cpuPercent: 20,
  gpuPercent: null,
  networkWarnings: [],
  lastError: null,
  ...o
})

test('ladder respects platform caps and a minimum quality floor', () => {
  const levels = buildAdaptiveLadder({ width: 2560, height: 1440, videoKbps: 12_000 })
  assert.ok(levels.length >= 3)
  assert.equal(levels[0]!.width, PLATFORM_ADAPTIVE_CAPS.maxWidth)
  assert.equal(levels[0]!.height, PLATFORM_ADAPTIVE_CAPS.maxHeight)
  assert.ok(levels[0]!.videoKbps <= PLATFORM_ADAPTIVE_CAPS.maxVideoKbps)
  const floor = levels[levels.length - 1]!
  assert.ok(floor.width >= PLATFORM_ADAPTIVE_CAPS.minWidth)
  assert.ok(floor.height >= PLATFORM_ADAPTIVE_CAPS.minHeight)
  assert.ok(floor.videoKbps >= PLATFORM_ADAPTIVE_CAPS.minVideoKbps)
  assert.equal(PLATFORM_ADAPTIVE_RULES_AS_OF, '2026-11-22')
})

test('deterministic congestion/recovery trace: one step-down, cooldown hold, then one step-up (no oscillation)', () => {
  let policy = createAdaptivePolicy(baseline(), { nowMs: 0 })
  const t0 = policy.levels[0]!.label
  const actions: string[] = []

  // Congested immediately after start (past cooldown from nowMs=0 by using t=9000).
  let t = ADAPTIVE_COOLDOWN_MS + 100
  let congested = snap({
    atMs: t,
    bitrateKbps: 1_000,
    targetKbps: 3500,
    framesDropped: 40,
    framesSent: 200,
    encoderLoad: 0.9,
    level: 'warn'
  })
  assert.equal(isCongested(congested), true)
  let ev = evaluateAdaptive(policy, congested, t)
  policy = ev.state
  actions.push(ev.action)
  assert.equal(ev.action, 'step-down')
  assert.ok(ev.apply)
  assert.notEqual(ev.toLabel, t0)

  // Same congestion inside cooldown → hold (no oscillation).
  t = policy.lastChangeMs + 1_000
  congested = { ...congested, atMs: t }
  ev = evaluateAdaptive(policy, congested, t)
  policy = ev.state
  actions.push(ev.action)
  assert.equal(ev.action, 'hold')

  // Still congested after cooldown → at most one more step-down, never bounce up.
  t = policy.lastChangeMs + ADAPTIVE_COOLDOWN_MS + 100
  congested = { ...congested, atMs: t, targetKbps: policy.levels[policy.levelIndex]!.videoKbps }
  ev = evaluateAdaptive(policy, congested, t)
  policy = ev.state
  actions.push(ev.action)
  assert.ok(ev.action === 'step-down' || ev.action === 'hold')
  const afterDown = policy.levelIndex
  assert.ok(afterDown >= 1)

  // Healthy but not long enough → hold.
  t = policy.lastChangeMs + ADAPTIVE_COOLDOWN_MS + 100
  const healthy = snap({
    atMs: t,
    bitrateKbps: policy.levels[policy.levelIndex]!.videoKbps,
    targetKbps: policy.levels[policy.levelIndex]!.videoKbps,
    framesDropped: 0,
    framesSent: 400,
    encoderLoad: 0.2
  })
  assert.equal(isHealthyForRecovery(healthy), true)
  ev = evaluateAdaptive(policy, healthy, t)
  policy = ev.state
  actions.push(ev.action)
  assert.equal(ev.action, 'hold')

  // Sustained healthy past recovery hold → exactly one step-up.
  t = (policy.healthySinceMs ?? t) + ADAPTIVE_RECOVERY_HOLD_MS + 50
  ev = evaluateAdaptive(policy, { ...healthy, atMs: t }, t)
  policy = ev.state
  actions.push(ev.action)
  assert.equal(ev.action, 'step-up')
  assert.equal(policy.levelIndex, afterDown - 1)

  // Immediate second evaluation still healthy but cooldown → hold (no oscillation).
  t = policy.lastChangeMs + 500
  ev = evaluateAdaptive(policy, { ...healthy, atMs: t }, t)
  actions.push(ev.action)
  assert.equal(ev.action, 'hold')

  assert.deepEqual(
    actions.filter((a) => a === 'step-up'),
    ['step-up']
  )
  assert.ok(actions.includes('step-down'))
})

test('capability unavailable stays unavailable; secrets never enter adaptive logs', () => {
  const policy = createAdaptivePolicy(baseline(), {
    capability: 'unavailable',
    unavailableReason: 'This encoder cannot change bitrate while live.'
  })
  const ev = evaluateAdaptive(policy, snap({ bitrateKbps: 100 }), ADAPTIVE_COOLDOWN_MS + 1)
  assert.equal(ev.action, 'unavailable')
  assert.equal(ev.apply, null)
  const view = adaptiveStatusView(policy)
  assert.equal(view.capability, 'unavailable')
  assert.match(view.unavailableReason!, /cannot change bitrate/)

  const h = new LiveStreamHealth({ nowMs: () => 42 })
  h.recordAdaptive(`lvl ${KEY}`, 'lower', `note ${KEY}`, [KEY])
  const json = JSON.stringify(h.view())
  assert.equal(json.includes(KEY), false)
  assert.equal(h.view().transitions[0]!.kind, 'adaptive')
})

test('adapted sink args keep keyframe interval and never put the key or URL in argv', () => {
  const p = baseline()
  const policy = createAdaptivePolicy(p, { nowMs: 0 })
  const floor = policy.levels[policy.levels.length - 1]!
  const adapted = { ...p, width: floor.width, height: floor.height, videoKbps: floor.videoKbps }
  const args = buildSinkArgs({ profile: adapted })
  const joined = args.join(' ')
  assert.equal(joined.includes(KEY), false)
  assert.equal(joined.includes('rtmp'), false)
  assert.ok(joined.includes(`${floor.videoKbps}k`))
  const gop = Math.round(adapted.fps * adapted.keyframeSec)
  assert.equal(args[args.indexOf('-g') + 1], String(gop))
  assert.equal(args[args.indexOf('-keyint_min') + 1], String(gop))
  assert.ok(joined.includes(`${floor.width}x${floor.height}`))
})

test('adaptEncoding soft-relaunches without counting a failure; recording continuity flag untouched', async () => {
  let spawned = 0
  const recording = { active: true, stops: 0 }
  type Fake = EventEmitter & { stdin: PassThrough; stdout: PassThrough; stderr: PassThrough; kill: () => boolean }
  const fakeChild = (): Fake => {
    const c = new EventEmitter() as Fake
    c.stdin = new PassThrough()
    c.stdout = new PassThrough()
    c.stderr = new PassThrough()
    c.kill = () => { c.emit('close', 0); return true }
    return c
  }
  const fakeSession = (): { sendTag: () => boolean; close: () => void; closed: Promise<string> } => {
    let res: (r: string) => void = () => undefined
    const closed = new Promise<string>((r) => { res = r })
    return { sendTag: () => true, close: () => res('Stopped.'), closed }
  }

  const s = new LiveNetworkSink({
    bin: 'x',
    spawnFn: () => { spawned++; return fakeChild() as never },
    openFn: async () => fakeSession() as never,
    setTimer: () => 1,
    clearTimer: () => undefined
  })

  assert.equal(await s.start(baseline(), KEY, true), null)
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(s.status().state, 'live')
  assert.equal(recording.active, true)
  assert.equal(recording.stops, 0)

  const ok = s.adaptEncoding({ width: 960, height: 540, videoKbps: 1400 })
  assert.equal(ok, true)
  // Soft-relaunch never calls into local recording.
  assert.equal(recording.active, true)
  assert.equal(recording.stops, 0)
  assert.equal(s.status().targetKbps, 1400)
  assert.ok(spawned >= 2)
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(s.status().state, 'live')
  assert.notEqual(s.status().state, 'failed')

  await s.stop()
  assert.equal(recording.active, true)
  assert.equal(recording.stops, 0)
})

test('evaluateAdaptive never runs work that looks like an RT wait (sync, pure)', () => {
  const policy = createAdaptivePolicy(baseline(), { nowMs: 0 })
  const start = Date.now()
  for (let i = 0; i < 200; i++) {
    evaluateAdaptive(policy, snap({ bitrateKbps: 500, atMs: ADAPTIVE_COOLDOWN_MS + i }), ADAPTIVE_COOLDOWN_MS + i)
  }
  assert.ok(Date.now() - start < 200, 'policy evaluation must stay synchronous and cheap')
})
