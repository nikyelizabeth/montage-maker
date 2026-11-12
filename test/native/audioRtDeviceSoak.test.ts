// NATIVE-rt-64frame-real-device-and-pacer cp1: REAL device soak at a small buffer through the real service (not the rt_test
// stand-in pacer). Lists every backend's default output with its real buffer list, then, if a backend offers 64 frames at
// 48 kHz, opens it, plays a 16-track sine loop at about -60 dBFS and polls the service's own counters (device xruns, engine
// callback overruns, cpu peak) for MM_RT_DEVICE_SOAK_S seconds (default 0 = list only). Not part of `npm test`/`test:native`:
// run `npm run soak:rt:device` (600 s) or `npm run soak:rt:device:1h` on a quiet PC. Prints one RTDEVICE result line.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { DeviceController } from '../../src/main/audioDevices'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const seconds = Math.max(0, Number(process.env['MM_RT_DEVICE_SOAK_S'] ?? '0') || 0)
const frames = Math.max(16, Number(process.env['MM_RT_DEVICE_FRAMES'] ?? '64') || 64)
const backends = ['wasapi-exclusive', 'wasapi-shared'] as const

const graph = (): GraphDescription => ({
  master: 0.9,
  tracks: Array.from({ length: 16 }, (_, t) => ({
    id: `t${t}`,
    gain: 0.5,
    pan: (t - 8) / 8,
    clips: [{ start: 0, length: 48000 * 600, source: { kind: 'sine' as const, freq: 110 * (t + 1), amp: 0.0005 } }]
  }))
})

test(`real device soak at ${frames} frames (${seconds} s)`, { skip, timeout: (seconds + 120) * 1000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, eventCoalesceMs: 50 })
  const ctl = new DeviceController(svc, 'native')
  try {
    assert.equal(await svc.ensureStarted(), true)
    let chosen: { backend: string; id: string; name: string } | null = null
    const offered: string[] = []
    for (const backend of backends) {
      const l = await ctl.devices(backend)
      if (!l.ok) {
        offered.push(`${backend}: list failed (${l.error})`)
        continue
      }
      const out = l.value.outputs.find((d) => d.isDefault) ?? l.value.outputs[0]
      if (!out) {
        offered.push(`${backend}: no output device`)
        continue
      }
      offered.push(`${backend} "${out.name}": rates ${out.sampleRates.join('/')}, buffers ${out.bufferSizes.join('/')}`)
      if (!chosen && out.bufferSizes.includes(frames) && out.sampleRates.includes(48000)) chosen = { backend, id: out.id, name: out.name }
    }
    for (const o of offered) console.log(`RTDEVICE offer: ${o}`)
    if (!chosen) {
      console.log(`RTDEVICE result: untested at ${frames} frames: device offers only ${offered.join('; ')}`)
      return
    }
    const o = await ctl.open({ backend: chosen.backend, outputId: chosen.id, sampleRate: 48000, bufferFrames: frames })
    if (!o.ok) {
      console.log(`RTDEVICE result: untested: ${chosen.backend} "${chosen.name}" refused 48000/${frames}: ${o.error}`)
      return
    }
    console.log(`RTDEVICE open: ${chosen.backend} "${chosen.name}" ${o.value.sampleRate} Hz, ${o.value.bufferFrames} frames, out latency ${o.value.outputLatencyMs ?? 'n/a'} ms`)
    if (seconds === 0) return
    assert.ok((await svc.request({ type: 'setGraph', graph: graph() })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'loop', start: 0, end: 48000 * 5, enabled: true })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play', atSample: 0 })).ok)
    const read = async () => {
      const r = await svc.request({ type: 'getEngineState' })
      assert.ok(r.ok, r.ok ? '' : r.error)
      return r.ok ? (r.result as Record<string, unknown>) : {}
    }
    const first = await read()
    const x0 = Number(first['xruns'] ?? 0)
    const o0 = Number(first['callbackOverruns'] ?? 0)
    const b0 = Number(first['blocks'] ?? 0)
    let peak = 0
    let last = first
    const started = Date.now()
    while (Date.now() - started < seconds * 1000) {
      await sleep(5000)
      last = await read()
      peak = Math.max(peak, Number(last['cpuPeak'] ?? 0))
      const el = Math.round((Date.now() - started) / 1000)
      if (el % 600 < 5) console.log(`RTDEVICE progress ${el} s: xruns ${Number(last['xruns']) - x0}, overruns ${Number(last['callbackOverruns']) - o0}`)
    }
    const blocks = Number(last['blocks'] ?? 0) - b0
    const expected = Math.round((seconds * 48000) / frames)
    console.log(
      `RTDEVICE result: ${chosen.backend} "${chosen.name}" 48000 Hz x ${o.value.bufferFrames} frames, ${seconds} s: device xruns ${Number(last['xruns']) - x0}, callback overruns ${Number(last['callbackOverruns']) - o0}, blocks ${blocks} of ~${expected}, cpu peak ${(peak * 100).toFixed(2)} %, deviceOpen ${String(last['deviceOpen'])}`
    )
    assert.equal(last['deviceOpen'], true, 'device stayed open for the whole soak')
  } finally {
    await svc.stop()
  }
})
