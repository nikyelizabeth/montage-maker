// DAW-ASIO2: the REAL native service and ASIO (docs/spec/2026-11-09-asio-integration.md §2, §7, §11).
// 1. Default build (native/audio-service/build): `asio` is "not available in this build"; listing it is refused with that
//    reason; protocol 9 is spoken and `deviceControlPanel` without an open ASIO device is refused (WASAPI never gets one).
// 2. Internal opt-in build, only when it exists in %TEMP%\mm-asio-build (never shipped): `asio` is available when a driver is
//    installed, else "no ASIO driver installed". Installed drivers are LISTED (names, channels, rates, buffer sizes) for the
//    driver matrix; nothing is opened, so no device setting changes (owner rule). Opening a driver needs MM_ASIO_OPEN=1.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const asioExe = path.join(os.tmpdir(), 'mm-asio-build', 'Release', 'mm-audio-service.exe')
const asioOpts = nativeServiceOptions([asioExe], fs.existsSync)
const asioSkip = asioOpts ? false : 'internal ASIO build not present (cmake -DMM_ENABLE_ASIO=ON into %TEMP%\\mm-asio-build)'

const service = (o: NonNullable<typeof opts>): AudioService => new AudioService({ ...o, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })

test('default build: ASIO not available in this build; control panel refused without an ASIO device', { skip, timeout: 60000 }, async () => {
  const svc = service(opts!)
  try {
    assert.equal(await svc.ensureStarted(), true)
    const b = await svc.request({ type: 'listBackends' })
    assert.equal(b.ok, true)
    const list = (b.ok ? (b.result['backends'] as { id: string; available: boolean; reason?: string }[]) : [])
    const asio = list.find((x) => x.id === 'asio')
    assert.equal(asio?.available, false)
    assert.match(asio?.reason ?? '', /^not available in this build/)
    assert.doesNotMatch(asio?.reason ?? '', /not signed/)
    assert.equal(list.find((x) => x.id === 'wasapi-shared')?.available, true, 'WASAPI unchanged')
    const l = await svc.request({ type: 'listDevices', backend: 'asio' })
    assert.ok(!l.ok && /not available in this build/.test(l.error))
    const o = await svc.request({ type: 'openDevice', backend: 'asio', outputId: 'Any', sampleRate: 48000, bufferFrames: 256 })
    assert.ok(!o.ok && /not available in this build/.test(o.error))
    const cp = await svc.request({ type: 'deviceControlPanel' })
    assert.ok(!cp.ok && /only available for an open ASIO device/.test(cp.error), JSON.stringify(cp))
  } finally {
    await svc.stop()
  }
})

const probeExe = path.join(os.tmpdir(), 'mm-asio-build', 'Release', 'mm-device-test.exe')
test('internal ASIO build: asio-probe lists every installed driver step by step (nothing opened)', { skip: fs.existsSync(probeExe) ? false : 'internal ASIO probe not built', timeout: 120000 }, () => {
  const r = spawnSync(probeExe, ['asio-probe'], { encoding: 'utf8', timeout: 30000 })
  assert.equal(r.status, 0, `${r.stdout ?? ''}${r.stderr ?? ''}`)
  const names = (r.stdout ?? '').split(/\r?\n/).filter((l) => l.startsWith('asio-driver: ')).map((l) => l.slice('asio-driver: '.length))
  console.log(`ASIO matrix: ${names.length} driver(s) registered`)
  // One process per driver: a driver that crashes its host is recorded, never hides the others.
  for (const n of names) {
    const p = spawnSync(probeExe, ['asio-probe', n], { encoding: 'utf8', timeout: 30000 })
    const lines = (p.stdout ?? '').split(/\r?\n/).filter((l) => l.startsWith('asio-probe:   out')).map((l) => l.replace('asio-probe:   ', ''))
    const status = p.status === 0 ? 'loaded' : p.status === 3221225477 ? 'CRASHED the host (access violation 0xC0000005)' : `exit ${p.status ?? p.signal}`
    console.log(`ASIO matrix: ${n} | ${status}${lines.length ? ` | ${lines[0]}` : ''}`)
  }
})

test('internal ASIO build: drivers listed for the compatibility matrix (nothing opened)', { skip: asioSkip, timeout: 120000 }, async () => {
  const crashDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-asio-crash-'))
  const svc = service({ ...asioOpts!, args: [...(asioOpts!.args ?? []), '--crash-dir', crashDir] })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const b = await svc.request({ type: 'listBackends' })
    assert.equal(b.ok, true)
    const asio = (b.ok ? (b.result['backends'] as { id: string; available: boolean; reason?: string }[]) : []).find((x) => x.id === 'asio')
    if (!asio?.available) {
      assert.equal(asio?.reason, 'no ASIO driver installed')
      console.log('ASIO matrix: no ASIO driver installed on this PC')
      return
    }
    const l = await svc.request({ type: 'listDevices', backend: 'asio' })
    assert.equal(l.ok, true, JSON.stringify(l))
    const outs = (l.ok ? (l.result['outputs'] as { id: string; channels: number; sampleRates: number[]; bufferSizes: number[] }[]) : [])
    const ins = (l.ok ? (l.result['inputs'] as { id: string; channels: number }[]) : [])
    assert.ok(outs.length >= 1)
    for (const d of outs) console.log(`ASIO matrix: ${d.id} | out ${d.channels} ch | in ${ins.find((i) => i.id === d.id)?.channels ?? 0} ch | rates ${d.sampleRates.join('/') || 'none reported'} | buffers ${d.bufferSizes.join('/') || 'none reported'}`)
    // ASIO in/out pairing is enforced by the service before any driver is touched.
    if (outs.length >= 2) {
      const pair = await svc.request({ type: 'openDevice', backend: 'asio', outputId: outs[0]!.id, inputId: outs[1]!.id, sampleRate: 48000, bufferFrames: 256 })
      assert.ok(!pair.ok && /same driver/.test(pair.error))
    }
  } finally {
    await svc.stop()
    for (const f of fs.readdirSync(crashDir)) console.log(`ASIO service crash record ${f}: ${fs.readFileSync(path.join(crashDir, f), 'utf8')}`)
  }
})

// DAW-ASIO2b cp1: REAL driver open, only with MM_ASIO_OPEN=1 and in QUIET mode (owner rule: Scarlett measurements on a quiet
// PC). The driver's CURRENT rate and preferred buffer are read by the probe first and used as they are, so no device setting
// changes. Open (input = same driver) -> channel names from the open driver (§4) -> 3 s test tone -> 60 s xrun count -> close.
const realDriver = process.env['MM_ASIO_DRIVER'] ?? 'Focusrite USB ASIO'
const realSeconds = Number(process.env['MM_ASIO_SECONDS'] ?? 60)
test(`internal ASIO build: real driver "${realDriver}" open / tone / ${realSeconds} s xruns / close at its current setup`, {
  skip: process.env['MM_ASIO_OPEN'] !== '1' ? 'set MM_ASIO_OPEN=1 (QUIET mode, real driver)' : asioSkip || (fs.existsSync(probeExe) ? false : 'internal ASIO probe not built'),
  timeout: (realSeconds + 120) * 1000
}, async () => {
  const p = spawnSync(probeExe, ['asio-probe', realDriver], { encoding: 'utf8', timeout: 30000 })
  assert.equal(p.status, 0, `probe: ${p.stdout ?? ''}${p.stderr ?? ''}`)
  const line = (k: string) => (p.stdout ?? '').split(/\r?\n/).find((l) => l.startsWith(`asio-probe:   ${k}`)) ?? ''
  const rate = Number(/current rate (\d+)/.exec(line('current rate'))?.[1] ?? 0)
  const preferred = Number(/preferred (\d+)/.exec(line('out '))?.[1] ?? 0)
  console.log(`ASIO real: probe current rate ${rate} Hz, preferred buffer ${preferred}; ${line('out names')}; ${line('in names')}`)
  assert.ok(rate > 0 && preferred > 0, 'driver reports a current rate and a preferred buffer')
  const svc = service(asioOpts!)
  try {
    assert.equal(await svc.ensureStarted(), true)
    const t0 = Date.now()
    const o = await svc.request({ type: 'openDevice', backend: 'asio', outputId: realDriver, inputId: realDriver, sampleRate: rate, bufferFrames: preferred })
    console.log(`ASIO real: open reply after ${Date.now() - t0} ms: ${JSON.stringify(o)}`)
    assert.equal(o.ok, true, JSON.stringify(o))
    const st = await svc.request({ type: 'getDeviceState' })
    assert.equal(st.ok, true)
    const s = st.ok ? st.result : {}
    console.log(`ASIO real: state ${JSON.stringify(s)}`)
    assert.equal(s['sampleRate'], rate, 'opened at the driver\'s current rate (no setting change)')
    assert.equal(s['sampleRateChangedTo'], undefined)
    const l = await svc.request({ type: 'listDevices', backend: 'asio' })
    assert.equal(l.ok, true)
    const out = (l.ok ? (l.result['outputs'] as { id: string; channelNames?: string[] }[]) : []).find((d) => d.id === realDriver)
    const inp = (l.ok ? (l.result['inputs'] as { id: string; channelNames?: string[] }[]) : []).find((d) => d.id === realDriver)
    console.log(`ASIO real: channel names out [${out?.channelNames?.join(' | ')}] in [${inp?.channelNames?.join(' | ')}]`)
    assert.ok((out?.channelNames?.length ?? 0) >= 1, 'open driver lists its output channel names')
    assert.equal((await svc.request({ type: 'testTone', on: true })).ok, true)
    const xr0 = Number(s['xruns'] ?? 0)
    const samples: number[] = []
    for (let i = 0; i < realSeconds; i += 5) {
      await new Promise((r) => setTimeout(r, 5000))
      const g = await svc.request({ type: 'getDeviceState' })
      samples.push(g.ok ? Number(g.result['xruns'] ?? 0) : -1)
      if (g.ok && g.result['state'] !== 'open') throw new Error(`device left open state: ${JSON.stringify(g.result)}`)
    }
    const xruns = (samples.at(-1) ?? 0) - xr0
    console.log(`ASIO real: ${realSeconds} s xrun samples every 5 s ${samples.join(',')}; xruns ${xruns} -> ${Math.round((xruns * 60 / realSeconds) * 10) / 10}/min; latency out ${s['outputLatencyMs']} ms in ${s['inputLatencyMs']} ms at ${s['bufferFrames']} frames`)
    const c = await svc.request({ type: 'closeDevice' })
    assert.equal(c.ok, true)
  } finally {
    await svc.stop()
  }
})
