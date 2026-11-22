// R12b-monitoring-soak cp2: REAL device soak of the monitor speaker stage + section through the real service. Skipped unless
// MM_MONITOR_SOAK_S > 0 (so `npm test` never opens a device). Run on a QUIET PC via planning/hw.ps1, one case per run:
//   MM_MONITOR_SOAK_CASE=a  default speaker map (identity bypass)
//   MM_MONITOR_SOAK_CASE=b  Sub on Out 3 + bass management 80 Hz + 5 ms Left delay + -3 dB trim
//   MM_MONITOR_SOAK_CASE=c  (b) with Dim on (section gain -20 dB)
// Opens the default output (WASAPI exclusive, then shared) at 48 kHz with MM_MONITOR_SOAK_FRAMES (default 128, else the
// smallest offered buffer), plays a 16-track sine loop and polls xruns / callback overruns / cpu peak. Prints one MONSOAK line.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { DeviceController } from '../src/main/audioDevices'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../src/main/audioService'
import type { GraphDescription } from '../src/shared/audioGraph'

const seconds = Math.max(0, Number(process.env['MM_MONITOR_SOAK_S'] ?? '0') || 0)
const which = (process.env['MM_MONITOR_SOAK_CASE'] ?? 'a').toLowerCase()
const wantFrames = Math.max(16, Number(process.env['MM_MONITOR_SOAK_FRAMES'] ?? '128') || 128)
const opts = seconds > 0 ? nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync) : null
const skip = seconds === 0 ? 'MM_MONITOR_SOAK_S not set (device soak runs only on request)' : opts ? false : 'native binary not built'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const db = (d: number) => Math.pow(10, d / 20)

const graph = (): GraphDescription => ({
  master: 0.9,
  tracks: Array.from({ length: 16 }, (_, t) => ({
    id: `t${t}`,
    gain: 0.5,
    pan: (t - 8) / 8,
    clips: [{ start: 0, length: 48000 * 600, source: { kind: 'sine' as const, freq: 40 * (t + 1), amp: 0.0005 } }]
  }))
})

const speakersB = { type: 'monitorSpeakers', outs: [0, 1, 2], trims: [db(-3), db(-3), db(-3)], delays: [5, 0, 0], bass: true, crossoverHz: 80 }

test(`monitor device soak case ${which} (${seconds} s)`, { skip, timeout: (seconds + 120) * 1000 }, async () => {
  assert.ok(['a', 'b', 'c'].includes(which), 'MM_MONITOR_SOAK_CASE must be a, b or c')
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, eventCoalesceMs: 50 })
  const ctl = new DeviceController(svc, 'native')
  try {
    assert.equal(await svc.ensureStarted(), true)
    let chosen: { backend: string; id: string; name: string; frames: number; outs: number } | null = null
    for (const backend of ['wasapi-exclusive', 'wasapi-shared']) {
      const l = await ctl.devices(backend)
      if (!l.ok) {
        console.log(`MONSOAK offer: ${backend}: list failed (${l.error})`)
        continue
      }
      const out = l.value.outputs.find((d) => d.isDefault) ?? l.value.outputs[0]
      if (!out) continue
      console.log(`MONSOAK offer: ${backend} "${out.name}": rates ${out.sampleRates.join('/')}, buffers ${out.bufferSizes.join('/')}`)
      if (chosen || !out.sampleRates.includes(48000) || out.bufferSizes.length === 0) continue
      const frames = out.bufferSizes.includes(wantFrames) ? wantFrames : Math.min(...out.bufferSizes)
      chosen = { backend, id: out.id, name: out.name, frames, outs: Number((out as { channels?: number }).channels ?? 0) }
    }
    assert.ok(chosen, 'no default output at 48 kHz')
    const o = await ctl.open({ backend: chosen.backend, outputId: chosen.id, sampleRate: 48000, bufferFrames: chosen.frames })
    assert.ok(o.ok, o.ok ? '' : o.error)
    console.log(`MONSOAK open: ${chosen.backend} "${chosen.name}" ${o.value.sampleRate} Hz, ${o.value.bufferFrames} frames`)
    const req = async (r: Record<string, unknown>) => {
      const x = await svc.request(r as never)
      assert.ok(x.ok, `${String(r['type'])}: ${x.ok ? '' : x.error}`)
      return x.ok ? (x.result as Record<string, unknown>) : {}
    }
    await req({ type: 'setGraph', graph: graph() })
    if (which !== 'a') await req(speakersB)
    if (which === 'c') await req({ type: 'monitorSection', gain: db(-20), mono: false })
    await req({ type: 'transport', action: 'loop', start: 0, end: 48000 * 5, enabled: true })
    await req({ type: 'transport', action: 'play', atSample: 0 })
    const read = () => req({ type: 'getEngineState' })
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
    }
    const xruns = Number(last['xruns'] ?? 0) - x0
    const overruns = Number(last['callbackOverruns'] ?? 0) - o0
    const blocks = Number(last['blocks'] ?? 0) - b0
    console.log(
      `MONSOAK result: case ${which}, ${chosen.backend} "${chosen.name}" 48000 Hz x ${o.value.bufferFrames} frames, ${seconds} s: device xruns ${xruns}, callback overruns ${overruns}, blocks ${blocks} of ~${Math.round((seconds * 48000) / o.value.bufferFrames)}, cpu peak ${(peak * 100).toFixed(2)} %, deviceOpen ${String(last['deviceOpen'])}`
    )
    assert.equal(last['deviceOpen'], true, 'device stayed open')
    assert.equal(xruns, 0, 'device xruns')
    assert.equal(overruns, 0, 'callback overruns')
  } finally {
    await svc.stop()
  }
})
