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

// DAW-E7c2: a pluginParam lane (ramp 0 -> 1 over 4096 samples, hold, step to 0.25) on the test-only Mirage Stub Param VST3
// (gain parameter, VST3 ParamID 0, applied per processBlock; the host splits blocks at changes). The parameter value of content
// sample s is the lane at the start of its 32-sample grid cell (spec section 8.1). Offline: every sample = dry x q(s) exactly.
// Live (manual null clock, the real-time bounce capture): equals the offline render shifted by the output latency, exactly.
const paramStub = path.join(build, 'mm_host_stub_param_artefacts', 'Release', 'VST3', 'MirageStubParam.vst3')
const paramBinary = path.join(paramStub, 'Contents', 'x86_64-win', 'MirageStubParam.vst3')
const cellOf = (s: number) => s - (((s % 32) + 32) % 32)

test('DAW-E7c2: pluginParam lane on the stub param plugin: offline exact per sample, live equals offline', {
  skip: skip || (!fs.existsSync(paramBinary) ? 'param stub not built (npm run build:native)' : false), timeout: 120000,
}, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const req = async (r: Record<string, unknown>) => {
    const x = await svc.request(r as never)
    assert.ok(x.ok, `${String(r['type'])}: ${JSON.stringify(x)}`)
    return (x.ok ? x.result : {}) as Record<string, unknown>
  }
  const render = async (): Promise<Float32Array> => {
    await req({ type: 'renderOffline', sampleRate: 48000, startSample: 0, lengthSamples: LEN, format: 'wav', bitDepth: 32, dither: 'none', seed: 1 })
    const chunks: Buffer[] = []
    for (;;) {
      const r = await req({ type: 'renderPull', frames: 4096 })
      if (r['preparing'] === true) { await new Promise((res) => setTimeout(res, 20)); continue }
      chunks.push(Buffer.from(String(r['data']), 'base64'))
      if (r['done'] === true) break
    }
    const all = Buffer.concat(chunks)
    const left = new Float32Array(LEN)
    for (let i = 0; i < LEN; i++) left[i] = all.readFloatLE(i * 8)
    return left
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req({ type: 'setGraph', graph })
    const dry = await render()
    const st = fs.statSync(paramBinary)
    await req({
      type: 'pluginSlotAdd', track: 'a', slot: 0, path: paramStub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    })
    const pts = [1000, 0, 0, 5096, 1, 1, 9000, 0.25, 0]
    let last: Record<string, unknown> = {}
    for (const p of automationParts(1, [{ i: 0, track: 'a', kind: 'pluginParam', pos: 0, param: 0, pts }])!) last = await req({ type: 'setAutomation', ...p })
    assert.deepEqual({ lanes: last['lanes'], applied: last['applied'], ignored: last['ignored'] }, { lanes: 1, applied: 1, ignored: 0 }, 'the parameter lane plays (not ignored)')

    const out = await render()
    const want = (i: number) => Math.fround(dry[i]! * Math.fround(Math.min(1, Math.max(0, snapshotValueAt(pts, cellOf(i))))))
    let bad = 0
    let first = -1
    for (let i = 0; i < LEN; i++) if (out[i] !== want(i)) { bad++; if (first < 0) first = i }
    assert.equal(bad, 0, `offline: every sample = dry x q(s) exactly (first mismatch at ${first}: got ${out[first]}, want ${first >= 0 ? want(first) : ''})`)
    assert.ok(out[900] === 0 && out[7000] === dry[7000] && out[11000] === Math.fround(dry[11000]! * 0.25), 'zero before the ramp, full in the hold, 0.25 after the step')

    // live: manual null clock, the slot started for it, then the real-time bounce of the output positions 0 .. LEN + 2048
    await req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    for (let i = 0; i < 400; i++) {
      const s = await req({ type: 'pluginSlotStatus' })
      if (((s['slots'] ?? []) as { state: string }[]).some((x) => x.state === 'ready')) break
      await req({ type: 'advanceNull', frames: 256 })
      await new Promise((r) => setTimeout(r, 25))
    }
    const CAP = LEN + 2048
    await req({ type: 'transport', action: 'locate', position: 0 })
    await req({ type: 'bounceArm', startSample: 0, lengthSamples: CAP })
    await req({ type: 'transport', action: 'play' })
    const parts: Buffer[] = []
    for (let k = 0; k * 256 < CAP + 1024; k++) {
      await req({ type: 'advanceNull', frames: 256 })
      const r = await req({ type: 'bounceRead', frames: 4096 })
      assert.equal(r['broken'], false, 'live capture continuous')
      parts.push(Buffer.from(String(r['data']), 'base64'))
    }
    await req({ type: 'transport', action: 'stop' })
    const buf = Buffer.concat(parts)
    const live = new Float32Array(Math.floor(buf.length / 8))
    for (let i = 0; i < live.length; i++) live[i] = buf.readFloatLE(i * 8)
    assert.ok(live.length >= CAP - 256, `captured ${live.length} of ${CAP}`)
    // the output latency: where the value of the ramp cell at 3000 (unique on the ramp) first appears live
    const v = out[3000]!
    const L = live.findIndex((x) => x === v) - out.findIndex((x) => x === v)
    assert.ok(L > 0 && L <= 2048, `live output latency found (${L})`)
    let liveBad = 0
    let liveFirst = -1
    for (let p = 1024 + L; p < Math.min(live.length, LEN + L); p++) if (live[p] !== out[p - L]) { liveBad++; if (liveFirst < 0) liveFirst = p }
    assert.equal(liveBad, 0, `live = offline shifted by ${L} on every sample (first mismatch at ${liveFirst})`)
    console.log(`DAW-E7c2 live: output latency ${L}, ${Math.min(live.length, LEN + L) - (1024 + L)} samples equal the offline render`)
  } finally {
    await svc.stop()
  }
})
