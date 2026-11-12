// DAW-E7c cp3: the automation snapshot applied by the REAL audio service (protocol 20). A linear plugin dry/wet ramp 0 -> 1
// over 4096 samples on the test-only Mirage Stub Gain VST3 (x 0.5) over a DC input, rendered offline (lockstep host): every
// output sample equals dry + (wet - dry) * m with m = fround(snapshotValueAt(...)), exactly. Also: setAutomation parts
// out of order / stale gen refused. Skipped when the binaries are not built.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'
import { automationParts, type WireLane } from '../../src/shared/music/automationWire'
import { snapshotValueAt } from '../../src/shared/music/automationSnapshot'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const stub = path.join(build, 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const binary = path.join(stub, 'Contents', 'x86_64-win', 'MirageStubGain.vst3')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = process.platform !== 'win32' ? 'Windows only'
  : !opts ? 'native binary not built (npm run build:native)'
  : !fs.existsSync(binary) || !fs.existsSync(path.join(build, 'Release', 'mm-plugin-host.exe')) ? 'plugin host or stub not built (npm run build:native)' : false

const LEN = 12000
const graph: GraphDescription = { master: 1, tracks: [{ id: 'a', gain: 1, pan: 0, clips: [{ start: 0, length: 480000, source: { kind: 'dc' as const, amp: 0.5 } }] }] }

test('DAW-E7c: pluginMix ramp on the stub gain, offline, exact per sample; setAutomation refusals', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const render = async (): Promise<Float32Array> => {
    const start = await svc.request({ type: 'renderOffline', sampleRate: 48000, startSample: 0, lengthSamples: LEN, format: 'wav', bitDepth: 32, dither: 'none', seed: 1 } as never)
    assert.ok(start.ok, JSON.stringify(start))
    const chunks: Buffer[] = []
    for (;;) {
      const r = await svc.request({ type: 'renderPull', frames: 4096 })
      assert.ok(r.ok, JSON.stringify(r))
      if (r.result['preparing'] === true) { await new Promise((res) => setTimeout(res, 20)); continue }
      chunks.push(Buffer.from(String(r.result['data']), 'base64'))
      if (r.result['done'] === true) break
    }
    const all = Buffer.concat(chunks)
    const left = new Float32Array(LEN)
    for (let i = 0; i < LEN; i++) left[i] = all.readFloatLE(i * 8)
    return left
  }
  const send = async (gen: number, lanes: WireLane[]) => {
    let last = null as Awaited<ReturnType<typeof svc.request>> | null
    for (const p of automationParts(gen, lanes)!) {
      last = await svc.request({ type: 'setAutomation', ...p } as never)
      if (!last.ok) break
    }
    return last!
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'setGraph', graph })).ok)
    const dry = await render() // no plugin: the dry signal d (DC through the pan law)
    const st = fs.statSync(binary)
    const add = await svc.request({
      type: 'pluginSlotAdd', track: 'a', slot: 0, path: stub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    } as never)
    assert.ok(add.ok, JSON.stringify(add))

    const pts = [1000, 0, 0, 1000 + 4096, 1, 0]
    const r = await send(1, [{ i: 0, track: 'a', kind: 'pluginMix', pos: 0, pts }])
    assert.ok(r.ok, JSON.stringify(r))
    assert.deepEqual(r.ok ? { lanes: r.result['lanes'], applied: r.result['applied'], ignored: r.result['ignored'] } : null, { lanes: 1, applied: 1, ignored: 0 })

    const out = await render()
    let bad = 0
    let first = -1
    for (let i = 0; i < LEN; i++) {
      const d = dry[i]!
      const w = Math.fround(d * 0.5)
      const m = Math.fround(Math.min(1, Math.max(0, snapshotValueAt(pts, i))))
      const want = m === 1 ? w : Math.fround(d + Math.fround(Math.fround(w - d) * m))
      if (out[i] !== want) { bad++; if (first < 0) first = i }
    }
    assert.equal(bad, 0, `every sample exact (first mismatch at ${first}: got ${out[first]})`)
    assert.ok(out[500]! === dry[500]! && out[11000]! === Math.fround(dry[11000]! * 0.5), 'dry before the ramp, wet after it')

    // refusals: a part out of order, an older gen; the committed lanes stay
    const two = automationParts(5, [{ i: 0, track: 'a', kind: 'volume', pts: Array.from({ length: 3000 }, (_, k) => [k * 10, -1, 0]).flat() }])!
    assert.ok(two.length >= 2)
    const skipPart = await svc.request({ type: 'setAutomation', ...two[1] } as never)
    assert.equal(skipPart.ok, false)
    assert.match(skipPart.ok ? '' : skipPart.error, /out of order/)
    const stale = await send(0, [{ i: 0, track: 'a', kind: 'pluginMix', pos: 0, pts: [0, 1, 0] }])
    assert.equal(stale.ok, false)
    assert.match(stale.ok ? '' : stale.error, /stale automation/)
    const again = await render()
    assert.deepEqual([...again], [...out], 'the committed snapshot still plays after the refusals')
  } finally {
    await svc.stop()
  }
})
