// R12b-surround-soak: REAL device soak through the real audio service comparing a stereo master with the SAME project on a
// 5.1 master (every track with a surround panner, 4 tracks with continuously moving azimuth lanes, 2 with spread lanes).
// Same device, sample rate, buffer and service defaults (worker count) for every run; runs are stereo, 5.1, stereo so a
// drift in background load shows up in the two stereo runs. Modelled on test/native/audioRtDeviceSoak.test.ts.
// Not part of npm test. Run on a QUIET PC:
//   node --import ./test/ts-hooks.mjs --test planning/spikes/surround-soak/surroundSoak.test.ts
// Env: MM_SOAK_S (seconds per run, default 300), MM_SOAK_FRAMES (buffer, default 128). Prints SURROUNDSOAK lines.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { DeviceController } from '../../../src/main/audioDevices'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../../src/main/audioService'
import type { GraphDescription } from '../../../src/shared/audioGraph'
import { automationParts, type WireLane } from '../../../src/shared/music/automationWire'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const seconds = Math.max(10, Number(process.env['MM_SOAK_S'] ?? '300') || 300)
const frames = Math.max(16, Number(process.env['MM_SOAK_FRAMES'] ?? '128') || 128)
const SR = 48000
const LOOP = SR * 5
const N = 16

const graph = (wide: boolean): GraphDescription => ({
  master: 0.9,
  ...(wide ? { masterFormat: '5.1' as const } : {}),
  tracks: Array.from({ length: N }, (_, t) => ({
    id: `t${t}`,
    gain: 0.5,
    pan: (t - 8) / 8,
    clips: [{ start: 0, length: SR * 600, source: { kind: 'sine' as const, freq: 110 * (t + 1), amp: 0.0005 } }],
    ...(wide ? { surroundPan: { azimuth: -180 + (360 * t) / N, elevation: 0, spread: 0.3, width: 60, lfe: t % 4 === 0 ? 0.5 : 0 } } : {})
  }))
})

// Continuous moves inside the 5 s loop: azimuth 0 -> 1 -> 0 (full circle and back), one point every 0.25 s.
const tri = (phase: number): number[] => {
  const pts: number[] = []
  for (let s = 0; s <= LOOP; s += SR / 4) {
    const x = ((s / LOOP + phase) % 1) * 2
    pts.push(s, Math.round((x <= 1 ? x : 2 - x) * 1e6) / 1e6, 0)
  }
  return pts
}
const lanes = (): WireLane[] => [
  ...[0, 1, 2, 3].map((t, k): WireLane => ({ i: k, track: `t${t}`, kind: 'surroundAzimuth', pts: tri(t / 4) })),
  ...[4, 5].map((t, k): WireLane => ({ i: 4 + k, track: `t${t}`, kind: 'surroundSpread', pts: tri(k / 2) }))
]

test(`surround vs stereo device soak at ${frames} frames (${seconds} s per run)`, { skip, timeout: (seconds * 3 + 180) * 1000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, eventCoalesceMs: 50 })
  const ctl = new DeviceController(svc, 'native')
  const read = async () => {
    const r = await svc.request({ type: 'getEngineState' })
    assert.ok(r.ok, r.ok ? '' : r.error)
    return r.ok ? (r.result as Record<string, unknown>) : {}
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    // The requested buffer, else the smallest offered buffer >= it (the device's own list; e.g. 144 on the Scarlett).
    let chosen: { backend: string; id: string; name: string; frames: number } | null = null
    for (const backend of ['wasapi-exclusive', 'wasapi-shared'] as const) {
      const l = await ctl.devices(backend)
      if (!l.ok) { console.log(`SURROUNDSOAK offer: ${backend}: list failed (${l.error})`); continue }
      const out = l.value.outputs.find((d) => d.isDefault) ?? l.value.outputs[0]
      if (!out) continue
      console.log(`SURROUNDSOAK offer: ${backend} "${out.name}": rates ${out.sampleRates.join('/')}, buffers ${out.bufferSizes.join('/')}`)
      const fit = out.bufferSizes.includes(frames) ? frames : [...out.bufferSizes].sort((x, y) => x - y).find((b) => b >= frames)
      if (!chosen && fit !== undefined && out.sampleRates.includes(SR)) chosen = { backend, id: out.id, name: out.name, frames: fit }
    }
    if (!chosen) { console.log(`SURROUNDSOAK result: untested: no backend offers ${SR} Hz with a buffer >= ${frames}`); return }
    const o = await ctl.open({ backend: chosen.backend, outputId: chosen.id, sampleRate: SR, bufferFrames: chosen.frames })
    if (!o.ok) { console.log(`SURROUNDSOAK result: untested: open refused: ${o.error}`); return }
    console.log(`SURROUNDSOAK open: ${chosen.backend} "${chosen.name}" ${o.value.sampleRate} Hz, ${o.value.bufferFrames} frames`)

    const run = async (label: string, wide: boolean) => {
      await svc.request({ type: 'transport', action: 'stop' } as never)
      const g = await svc.request({ type: 'setGraph', graph: graph(wide) })
      assert.ok(g.ok, JSON.stringify(g))
      let gen = 1
      if (wide) {
        for (const p of automationParts(gen++, lanes())!) {
          const a = await svc.request({ type: 'setAutomation', ...p } as never)
          assert.ok(a.ok, JSON.stringify(a))
        }
      }
      assert.ok((await svc.request({ type: 'transport', action: 'loop', start: 0, end: LOOP, enabled: true })).ok)
      assert.ok((await svc.request({ type: 'transport', action: 'play', atSample: 0 })).ok)
      await sleep(2000) // settle after start before counting
      const first = await read()
      const x0 = Number(first['xruns'] ?? 0), o0 = Number(first['callbackOverruns'] ?? 0), b0 = Number(first['blocks'] ?? 0)
      let peak = 0, worst = 0
      let last = first
      const started = Date.now()
      while (Date.now() - started < seconds * 1000) {
        await sleep(5000)
        last = await read()
        peak = Math.max(peak, Number(last['cpuPeak'] ?? 0))
        worst = Math.max(worst, Number(last['callbackWorstUs'] ?? last['worstCallbackUs'] ?? 0))
      }
      const res = {
        label, xruns: Number(last['xruns']) - x0, overruns: Number(last['callbackOverruns']) - o0,
        blocks: Number(last['blocks'] ?? 0) - b0, expected: Math.round((seconds * SR) / o.value.bufferFrames), cpuPeakPct: +(peak * 100).toFixed(2), worstCallbackUs: worst,
        deviceOpen: last['deviceOpen']
      }
      console.log(`SURROUNDSOAK run ${JSON.stringify(res)}`)
      console.log(`SURROUNDSOAK state keys: ${Object.keys(last).join(',')}`)
      return res
    }
    const a = await run('stereo-1', false)
    const b = await run('surround-5.1', true)
    const c = await run('stereo-2', false)
    const base = Math.max(a.xruns + a.overruns, c.xruns + c.overruns)
    console.log(`SURROUNDSOAK result: ${b.xruns + b.overruns <= base ? 'PASS' : 'FAIL'}: surround xruns+overruns ${b.xruns + b.overruns} vs stereo max ${base}`)
    for (const r of [a, b, c]) assert.equal(r.deviceOpen, true, `${r.label}: device stayed open`)
  } finally {
    await svc.stop()
  }
})
