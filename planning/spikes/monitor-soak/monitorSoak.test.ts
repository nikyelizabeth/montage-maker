// R12b-monitoring-soak: REAL device soak through the real audio service of the monitor speaker stage and the monitor section
// on song playback. Same device, rate, buffer and service defaults for every run:
//   (a) default     default speaker map, default section (the plain write: identity bypass)
//   (b) staged      Sub on Out 3 + bass management 80 Hz + 5 ms Left delay + -3 dB trim on the Sub
//   (c) staged+dim  (b) with Dim on (section gain -20 dB on the whole speaker signal)
// A device with fewer than 3 outputs drops the Sub (and with it bass management), but the staged path (delay, trims, ring
// buffers) still runs because the map is not the identity. Modelled on planning/spikes/surround-soak/surroundSoak.test.ts.
// Not part of npm test. Run on a QUIET PC:
//   node --import ./test/ts-hooks.mjs --test planning/spikes/monitor-soak/monitorSoak.test.ts
// Env: MM_SOAK_S (seconds per run, default 300), MM_SOAK_FRAMES (buffer, default 128). Prints MONSOAK lines.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { DeviceController } from '../../../src/main/audioDevices'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../../src/main/audioService'
import type { GraphDescription } from '../../../src/shared/audioGraph'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const seconds = Math.max(10, Number(process.env['MM_SOAK_S'] ?? '300') || 300)
const frames = Math.max(16, Number(process.env['MM_SOAK_FRAMES'] ?? '128') || 128)
const SR = 48000
const LOOP = SR * 5
const N = 16
const db = (d: number): number => Math.pow(10, d / 20)

// Same synthetic load as the earlier device soaks (16 quiet sine tracks).
const graph: GraphDescription = {
  master: 0.9,
  tracks: Array.from({ length: N }, (_, t) => ({
    id: `t${t}`,
    gain: 0.5,
    pan: (t - 8) / 8,
    clips: [{ start: 0, length: SR * 600, source: { kind: 'sine' as const, freq: 110 * (t + 1), amp: 0.0005 } }]
  }))
}

const DEFAULT_MAP = { outs: [0, 1, -1], trims: [1, 1, 1], delays: [0, 0, 0], bass: false, crossoverHz: 80 }
const STAGED_MAP = { outs: [0, 1, 2], trims: [1, 1, db(-3)], delays: [5, 0, 0], bass: true, crossoverHz: 80 }

test(`monitor speaker stage device soak at ${frames} frames (${seconds} s per run)`, { skip, timeout: (seconds * 3 + 180) * 1000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, eventCoalesceMs: 50 })
  const ctl = new DeviceController(svc, 'native')
  const read = async () => {
    const r = await svc.request({ type: 'getEngineState' })
    assert.ok(r.ok, r.ok ? '' : r.error)
    return r.ok ? (r.result as Record<string, unknown>) : {}
  }
  const req = async (m: Record<string, unknown>) => {
    const r = await svc.request(m as never)
    assert.ok(r.ok, JSON.stringify(r))
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    let chosen: { backend: string; id: string; name: string; frames: number; channels: number } | null = null
    for (const backend of ['wasapi-exclusive', 'wasapi-shared'] as const) {
      const l = await ctl.devices(backend)
      if (!l.ok) { console.log(`MONSOAK offer: ${backend}: list failed (${l.error})`); continue }
      const out = l.value.outputs.find((d) => d.isDefault) ?? l.value.outputs[0]
      if (!out) continue
      console.log(`MONSOAK offer: ${backend} "${out.name}": channels ${out.channels}, rates ${out.sampleRates.join('/')}, buffers ${out.bufferSizes.join('/')}`)
      const fit = out.bufferSizes.includes(frames) ? frames : [...out.bufferSizes].sort((x, y) => x - y).find((b) => b >= frames)
      if (!chosen && fit !== undefined && out.sampleRates.includes(SR)) chosen = { backend, id: out.id, name: out.name, frames: fit, channels: out.channels }
    }
    if (!chosen) { console.log(`MONSOAK result: untested: no backend offers ${SR} Hz with a buffer >= ${frames}`); return }
    const o = await ctl.open({ backend: chosen.backend, outputId: chosen.id, sampleRate: SR, bufferFrames: chosen.frames })
    if (!o.ok) { console.log(`MONSOAK result: untested: open refused: ${o.error}`); return }
    console.log(`MONSOAK open: ${chosen.backend} "${chosen.name}" ${o.value.sampleRate} Hz, ${o.value.bufferFrames} frames, ${chosen.channels} output channels (Sub on Out 3 ${chosen.channels >= 3 ? 'played' : 'dropped: device has no Out 3'})`)

    const run = async (label: string, map: typeof DEFAULT_MAP, gain: number) => {
      await req({ type: 'transport', action: 'stop' })
      await req({ type: 'setGraph', graph })
      await req({ type: 'monitorSpeakers', ...map })
      await req({ type: 'monitorSection', gain, mono: false })
      await req({ type: 'transport', action: 'loop', start: 0, end: LOOP, enabled: true })
      await req({ type: 'transport', action: 'play', atSample: 0 })
      await sleep(2000) // settle after start before counting
      const first = await read()
      const x0 = Number(first['xruns'] ?? 0), o0 = Number(first['callbackOverruns'] ?? 0), b0 = Number(first['blocks'] ?? 0)
      let peak = 0
      let last = first
      const started = Date.now()
      while (Date.now() - started < seconds * 1000) {
        await sleep(5000)
        last = await read()
        peak = Math.max(peak, Number(last['cpuPeak'] ?? 0))
      }
      const res = {
        label, xruns: Number(last['xruns']) - x0, overruns: Number(last['callbackOverruns']) - o0,
        blocks: Number(last['blocks'] ?? 0) - b0, expected: Math.round((seconds * SR) / o.value.bufferFrames), cpuPeakPct: +(peak * 100).toFixed(2),
        deviceOpen: last['deviceOpen']
      }
      console.log(`MONSOAK run ${JSON.stringify(res)}`)
      return res
    }
    const a = await run('a-default', DEFAULT_MAP, 1)
    const b = await run('b-staged', STAGED_MAP, 1)
    const c = await run('c-staged-dim', STAGED_MAP, db(-20))
    await req({ type: 'monitorSection', gain: 1, mono: false })
    await req({ type: 'monitorSpeakers', ...DEFAULT_MAP })
    const all = [a, b, c]
    const bad = all.filter((r) => r.xruns + r.overruns > 0)
    console.log(`MONSOAK result: ${bad.length === 0 ? 'PASS' : 'FAIL'}: xruns+overruns ${all.map((r) => `${r.label} ${r.xruns}+${r.overruns}`).join(', ')}`)
    for (const r of all) {
      assert.equal(r.deviceOpen, true, `${r.label}: device stayed open`)
      assert.equal(r.xruns + r.overruns, 0, `${r.label}: no xruns or callback overruns`)
    }
  } finally {
    await svc.stop()
  }
})
