// These tests run the supervisor against test/fixtures/audio-service-stub.mjs, a NODE STUB that only speaks the protocol.
// It is NOT the audio engine. Tests against the native binary run when native/audio-service is built (not yet: needs
// CMake + MSVC); until then the message below is printed so the gap is visible.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { AudioService, type AudioServiceOptions, type EngineStatus } from '../src/main/audioService'

const NATIVE = path.join(process.cwd(), 'native', 'audio-service', 'build', 'mm-audio-service.exe')
if (!fs.existsSync(NATIVE)) console.log('SKIPPED: toolchain/binary absent -- native audio service tests (native/audio-service not built); supervisor tested with the Node STUB only')

const STUB = path.join(process.cwd(), 'test', 'fixtures', 'audio-service-stub.mjs')
const make = (mode: string, extra: Partial<AudioServiceOptions> = {}): { svc: AudioService; log: EngineStatus[] } => {
  const log: EngineStatus[] = []
  const svc = new AudioService({
    command: process.execPath,
    args: [STUB],
    envExtra: { MM_STUB_MODE: mode },
    startTimeoutMs: 1500,
    requestTimeoutMs: 400,
    pingIntervalMs: 80,
    pingTimeoutMs: 200,
    backoffBaseMs: 20,
    maxRestarts: 2,
    restartWindowMs: 10000,
    eventCoalesceMs: 20,
    onStatus: (s) => log.push(s),
    ...extra
  })
  return { svc, log }
}
const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
const until = async (f: () => boolean, ms = 5000): Promise<void> => {
  const t = Date.now()
  while (!f()) {
    if (Date.now() - t > ms) throw new Error('timed out waiting')
    await new Promise((r) => setTimeout(r, 20))
  }
}

test('not started until asked (lazy)', async () => {
  const { svc } = make('normal')
  assert.equal(svc.status, 'idle')
  assert.equal((await svc.request({ type: 'ping' })).ok, false)
  await svc.stop()
})

test('handshake, ping, getState, selfTest, clean shutdown without orphan', async () => {
  const { svc } = make('normal')
  assert.equal(await svc.ensureStarted(), true)
  assert.equal(svc.status, 'ready')
  const pid = svc.pid!
  assert.equal((await svc.request({ type: 'ping' })).ok, true)
  const st = await svc.request({ type: 'getState' })
  assert.ok(st.ok && st.result['headless'] === true)
  assert.equal((await svc.request({ type: 'selfTest' })).ok, true)
  await svc.stop()
  assert.equal(svc.status, 'stopped')
  await until(() => !alive(pid), 2000)
  assert.equal(await svc.ensureStarted(), false)
})

test('protocol version mismatch makes the engine unavailable (no retry loop)', async () => {
  const { svc } = make('badversion')
  assert.equal(await svc.ensureStarted(), false)
  assert.equal(svc.status, 'unavailable')
  await svc.stop()
})

test('a service that never answers the handshake times out and is unavailable after the backoff limit', async () => {
  const { svc, log } = make('silent', { startTimeoutMs: 150 })
  assert.equal(await svc.ensureStarted(), false)
  assert.equal(svc.status, 'unavailable')
  assert.ok(log.includes('restarting'))
  await svc.stop()
})

test('a missing binary leaves the app fine: unavailable, no throw', async () => {
  const { svc } = make('normal', { command: path.join(process.cwd(), 'does-not-exist.exe'), args: [], startTimeoutMs: 300 })
  assert.equal(await svc.ensureStarted(), false)
  assert.equal(svc.status, 'unavailable')
})

test('killing the service is detected, reported as restarted, and the engine comes back', async () => {
  const restarted: boolean[] = []
  const { svc } = make('normal', { onStatus: (s, i) => s === 'ready' && restarted.push(i.restarted) })
  await svc.ensureStarted()
  const pid = svc.pid!
  process.kill(pid)
  await until(() => restarted.length === 2)
  assert.deepEqual(restarted, [false, true])
  assert.notEqual(svc.pid, pid)
  assert.equal((await svc.request({ type: 'ping' })).ok, true)
  await svc.stop()
})

test('a hung service (pings unanswered) is killed and restarted, then given up on after the limit', async () => {
  const { svc, log } = make('hangafterhello')
  await svc.ensureStarted()
  await until(() => svc.status === 'unavailable', 8000)
  assert.ok(log.filter((s) => s === 'restarting').length >= 1)
  await svc.stop()
})

test('request times out when the service does not reply', async () => {
  const { svc } = make('hangafterhello', { pingIntervalMs: 60000 })
  await svc.ensureStarted()
  const r = await svc.request({ type: 'getState' })
  assert.deepEqual([r.ok, r.ok === false && r.error], [false, 'timeout'])
  await svc.stop()
})

test('FIX-QA-1.6.9c: a slow but alive enumeration reply (> requestTimeoutMs) succeeds; the service is not restarted', async () => {
  // pings every 80 ms with a 200 ms deadline would kill a service that is busy for 700 ms unless they wait for the enumeration
  const { svc, log } = make('slowenum', { enumerationTimeoutMs: 3000 })
  await svc.ensureStarted()
  const pid = svc.pid
  const t0 = Date.now()
  const r = await svc.request({ type: 'listDevices', backend: 'wasapi-shared' })
  assert.ok(Date.now() - t0 >= 600, 'the stub really delayed the reply past the 400 ms request deadline')
  assert.equal(r.ok, true, JSON.stringify(r))
  assert.equal(svc.pid, pid)
  assert.deepEqual(log.filter((s) => s === 'restarting'), [])
  // other requests keep the short deadline
  assert.equal((await svc.request({ type: 'ping' })).ok, true)
  await svc.stop()
})

test('FIX-QA-1.6.9c: enumeration against a hung service still fails with an explicit timeout at its own deadline', async () => {
  const { svc } = make('hangafterhello', { pingIntervalMs: 60000, enumerationTimeoutMs: 700 })
  await svc.ensureStarted()
  const t0 = Date.now()
  const r = await svc.request({ type: 'listDevices', backend: 'wasapi-shared' })
  assert.deepEqual([r.ok, r.ok === false && r.error], [false, 'timeout'])
  assert.ok(Date.now() - t0 >= 650)
  await svc.stop()
})

test('FIX-QA-1.6.9c: a service hung during enumeration is still caught (enumeration deadline, then the watchdog)', async () => {
  const { svc, log } = make('hangafterhello', { enumerationTimeoutMs: 500, maxRestarts: 1 })
  await svc.ensureStarted()
  const r = await svc.request({ type: 'listDevices', backend: 'wasapi-shared' })
  assert.deepEqual([r.ok, r.ok === false && r.error], [false, 'timeout'])
  await until(() => log.includes('restarting') || svc.status === 'unavailable', 4000)
  await svc.stop()
})

test('garbage from the service is rejected and treated as a failure', async () => {
  const { svc, log } = make('garbage', { pingIntervalMs: 60000 })
  await svc.ensureStarted()
  await until(() => log.includes('restarting'), 3000)
  await svc.stop()
})

test('events are coalesced: latest value wins', async () => {
  const got: unknown[] = []
  const { svc } = make('events', { onEvent: (e) => got.push(e.data['level']), pingIntervalMs: 60000 })
  await svc.ensureStarted()
  await until(() => got.length > 0)
  await new Promise((r) => setTimeout(r, 100))
  assert.ok(got.length < 50)
  assert.equal(got[got.length - 1], 49)
  await svc.stop()
})

test('clipAck events are never coalesced: every credit return arrives, in order', async () => {
  const got: number[] = []
  const { svc } = make('clipacks', { onEvent: (e) => e.name === 'clipAck' && got.push(e.data['offset'] as number), pingIntervalMs: 60000 })
  await svc.ensureStarted()
  await until(() => got.length >= 50)
  await new Promise((r) => setTimeout(r, 100))
  assert.equal(got.length, 50)
  assert.deepEqual(got, Array.from({ length: 50 }, (_, k) => k * 1024))
  await svc.stop()
})

test('quitting while starting stops cleanly and leaves no orphan', async () => {
  const { svc } = make('silent', { startTimeoutMs: 3000 })
  const p = svc.ensureStarted()
  await until(() => svc.pid !== undefined)
  const pid = svc.pid!
  await svc.stop()
  assert.equal(await p, false)
  await until(() => !alive(pid), 2000)
  assert.equal(svc.status, 'stopped')
})
