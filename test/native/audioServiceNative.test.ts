// REAL native service tests (native/audio-service, JUCE). Run with `npm run test:native` after `npm run build:native`.
// Skipped (not failed) when the binary has not been built. Not part of `npm test` (which uses only the labelled Node stub).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { DeviceController } from '../../src/main/audioDevices'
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

// FIX-QA-1.6.9c enumeration diagnosis: times every stage with a long client deadline so a late reply is told apart from a hang.
test('native service: WASAPI enumeration timing (late reply vs hang)', { skip, timeout: 120000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, requestTimeoutMs: 60000 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const pid0 = svc.pid
    const rows: string[] = []
    for (const [label, req] of [['getState', { type: 'getState' }], ['listBackends', { type: 'listBackends' }], ['listDevices', { type: 'listDevices', backend: 'wasapi-shared' }]] as const) {
      for (let i = 0; i < 6; i++) {
        const t0 = Date.now()
        const r = await svc.request(req as never)
        const ms = Date.now() - t0
        const n = r.ok && Array.isArray(r.result['outputs']) ? (r.result['outputs'] as unknown[]).length : -1
        assert.ok(ms < 10000, `${label} took ${ms} ms`)
        const native = r.ok && label === 'listDevices' ? ` native scan ${String(r.result['scanMs'])} ms total ${String(r.result['totalMs'])} ms [${(r.result['deviceMs'] as string[]).join('; ')}]` : ''
        rows.push(`${label}#${i} ok=${r.ok} ${r.ok ? '' : (r as { error: string }).error} ${ms} ms outputs=${n}${native}`)
      }
    }
    console.log('ENUM TIMING\n' + rows.join('\n'))
    const ping = await svc.request({ type: 'ping' })
    assert.equal(ping.ok, true, 'service still responsive after enumeration')
    assert.equal(svc.pid, pid0, 'the service was not restarted by the watchdog during enumeration')
  } finally {
    await svc.stop()
  }
})

// The original failure: with the DEFAULT deadlines, enumeration must succeed while every core is busy (JS/build load).
test('native service: WASAPI enumeration succeeds with default deadlines under full CPU load', { skip, timeout: 120000 }, async () => {
  const { Worker } = await import('node:worker_threads')
  const os = await import('node:os')
  const workers = Array.from({ length: os.cpus().length }, () => new Worker('const e=Date.now()+30000;while(Date.now()<e){}', { eval: true }))
  const svc = new AudioService({ ...opts!, startTimeoutMs: 30000 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const pid0 = svc.pid
    for (let i = 0; i < 3; i++) {
      const t0 = Date.now()
      const r = await svc.request({ type: 'listDevices', backend: 'wasapi-shared' })
      console.log(`ENUM UNDER LOAD #${i}: ok=${r.ok} ${Date.now() - t0} ms`)
      assert.ok(r.ok, `enumeration failed under load: ${JSON.stringify(r)}`)
    }
    assert.equal(svc.pid, pid0, 'service not restarted')
  } finally {
    await svc.stop()
    await Promise.all(workers.map((w) => w.terminate()))
  }
})

// ---- DAW-B2 on real hardware (skips with "no device" when the machine has no output device) ----
test('native service: backends, devices, open 44.1/48 kHz x 256/512, tone, latency, unplug simulation', { skip, timeout: 60000 }, async () => {
  const events: { name: string; data: Record<string, unknown> }[] = []
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, eventCoalesceMs: 5, onEvent: (e) => events.push({ name: e.name, data: e.data }) })
  const ctl = new DeviceController(svc, 'native')
  try {
    const b = await ctl.backends()
    assert.ok(b.ok)
    if (b.ok) {
      assert.equal(b.value.find((x) => x.id === 'wasapi-shared')?.available, true)
      assert.equal(b.value.find((x) => x.id === 'asio')?.available, false)
      assert.match(b.value.find((x) => x.id === 'asio')?.reason ?? '', /not available in this build/)
    }
    const l = await ctl.devices('wasapi-shared')
    assert.ok(l.ok, `WASAPI device enumeration failed: ${JSON.stringify(l)}`)
    assert.equal((await ctl.devices('asio')).ok, false)
    if (!l.ok || l.value.outputs.length === 0) {
      console.log('REAL DEVICE CHECKS: no device (no output device found)')
      return
    }
    const out = l.value.outputs.find((d) => d.isDefault) ?? l.value.outputs[0]!
    console.log(`REAL DEVICE: ${out.name}; rates ${out.sampleRates.join('/')}; buffers ${out.bufferSizes.join('/')}`)
    const ls = new Map<string, string>()
    for (const sr of [44100, 48000]) {
      for (const bf of [256, 512]) {
        const r = await ctl.open({ backend: 'wasapi-shared', outputId: out.id, sampleRate: sr, bufferFrames: bf })
        if (!r.ok) {
          ls.set(`${sr}/${bf}`, `refused: ${r.error}`)
          continue
        }
        ls.set(`${sr}/${bf}`, `open ${r.value.sampleRate} Hz, ${r.value.bufferFrames} frames, out latency ${r.value.outputLatencyMs ?? 'n/a'} ms`)
      }
    }
    for (const [k, v] of ls) console.log(`REAL DEVICE ${k}: ${v}`)
    const o = await ctl.open({ backend: 'wasapi-shared', outputId: out.id, sampleRate: 48000, bufferFrames: 256 })
    if (!o.ok) {
      console.log(`REAL DEVICE CHECKS: could not open default at 48000/256: ${o.error}`)
      return
    }
    assert.equal(o.value.state, 'open')
    // The tone plays inside the service while nobody talks to it for ~3 s (stands in for a busy renderer): meters keep coming.
    events.length = 0
    assert.ok((await ctl.tone(true)).ok)
    await sleep(2500)
    const meters = events.filter((e) => e.name === 'meters')
    assert.ok(meters.length > 5, `meter events kept flowing (${meters.length})`)
    assert.ok(meters.some((m) => Number(m.data['outputPeak']) > 0.01), 'output level moved while the tone played')
    await sleep(1500)
    assert.equal((await ctl.refreshState()).tone, false, 'tone stopped by itself')
    // simulated unplug: stops cleanly, event arrives, service alive; replug reopens
    events.length = 0
    assert.ok((await ctl.debugUnplug(false)).ok)
    await sleep(300)
    assert.ok(events.some((e) => e.name === 'deviceState' && e.data['state'] === 'disconnected'))
    assert.equal((await svc.request({ type: 'ping' })).ok, true)
    assert.ok((await ctl.debugUnplug(true)).ok)
    for (let i = 0; i < 50 && (await ctl.refreshState()).state !== 'open'; i++) await sleep(100)
    assert.equal(ctl.state.state, 'open', 'replug resumed without a restart')
  } finally {
    await svc.stop()
  }
})

test('native service: the unplug hook is refused without --test-hooks; bad open is an explicit error', { skip }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000 })
  const ctl = new DeviceController(svc, 'native')
  try {
    const r = await ctl.debugUnplug(false)
    assert.ok(!r.ok && /test hooks are off/.test(r.error))
    const bad = await ctl.open({ backend: 'wasapi-shared', outputId: 'No such device', sampleRate: 48000, bufferFrames: 256 })
    assert.ok(!bad.ok && /not found/.test(bad.error))
    const asio = await ctl.open({ backend: 'asio', outputId: 'x', sampleRate: 48000, bufferFrames: 256 })
    assert.ok(!asio.ok && /not available/.test(asio.error))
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
