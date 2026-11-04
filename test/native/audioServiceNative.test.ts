// REAL native service tests (native/audio-service, JUCE). Run with `npm run test:native` after `npm run build:native`.
// Skipped (not failed) when the binary has not been built. Not part of `npm test` (which uses only the labelled Node stub).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions, type EngineStatus } from '../../src/main/audioService'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

test('native service: hello, ping, devices (WASAPI), clean shutdown', { skip }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const pid = svc.pid!
    assert.ok(alive(pid))
    const ping = await svc.request({ type: 'ping' })
    assert.equal(ping.ok, true)
    const st = await svc.request({ type: 'getState' })
    assert.ok(st.ok)
    if (st.ok) {
      assert.equal(st.result['engine'], 'juce')
      assert.equal(st.result['audioOpen'], false)
      const types = st.result['deviceTypes'] as { name: string; outputs: string[]; inputs: string[] }[]
      assert.equal(types.length, 1)
      assert.match(types[0]!.name, /Windows Audio/i)
      assert.ok(Array.isArray(types[0]!.outputs) && Array.isArray(types[0]!.inputs))
    }
    const self = await svc.request({ type: 'selfTest' })
    assert.equal(self.ok, true)
    await svc.stop()
    assert.equal(svc.status, 'stopped')
    await sleep(300)
    assert.equal(alive(pid), false, 'no orphan process after stop')
  } finally {
    await svc.stop()
  }
})

test('native service: rejects a bad request with an error reply', { skip }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const r = await svc.request({ type: 'bogus' } as never)
    assert.equal(r.ok, false)
    assert.equal((await svc.request({ type: 'ping' })).ok, true, 'service still healthy')
  } finally {
    await svc.stop()
  }
})

test('native service: supervisor restarts it after a kill', { skip }, async () => {
  const seen: EngineStatus[] = []
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, onStatus: (s) => seen.push(s) })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const first = svc.pid!
    process.kill(first)
    for (let i = 0; i < 100 && !(svc.status === 'ready' && svc.pid !== first); i++) await sleep(100)
    assert.equal(svc.status, 'ready')
    assert.notEqual(svc.pid, first)
    assert.ok(seen.includes('restarting'))
    assert.equal((await svc.request({ type: 'ping' })).ok, true)
  } finally {
    await svc.stop()
  }
})
