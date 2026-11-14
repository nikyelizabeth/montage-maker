// DAW-E4a: plugin state through the REAL audio service (protocol 15, design section 10). The service hosts the test-only
// Mirage Stub Gain VST3 (state = its gain, default 0.5). main's side is played by this test: get -> pull (chunks, CRC) ->
// patch the gain to 0.25 inside the host's VST3 state -> put + apply -> read back byte-identical; an offline render's own
// host starts with that state (export = 0.25 x, not the 0.5 default). Refusals: stale epoch, chunk out of order, CRC
// mismatch, protocol too old. Skipped when the binaries are not built.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'
import { validatePluginSlotEvent, type PluginSlotEvent } from '../../src/shared/plugins/pluginSlotProtocol'
import { StateAssembler, stateChunks, validatePluginStateEvent, type PluginStateEvent } from '../../src/shared/plugins/pluginStateProtocol'
import { encodeBase64 } from '../../src/shared/plugins/pluginState'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const stub = path.join(build, 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const binary = path.join(stub, 'Contents', 'x86_64-win', 'MirageStubGain.vst3')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = process.platform !== 'win32' ? 'Windows only'
  : !opts ? 'native binary not built (npm run build:native)'
  : !fs.existsSync(binary) || !fs.existsSync(path.join(build, 'Release', 'mm-plugin-host.exe')) ? 'plugin host or stub not built (npm run build:native)' : false

const graph = (ids: string[]): GraphDescription => ({
  master: 1,
  tracks: ids.map((id) => ({ id, gain: 1, pan: 0, clips: [{ start: 0, length: 480000, source: { kind: 'sine' as const, freq: 220, amp: 0.3 } }] })),
})

// JUCE MemoryBlock base64 ("<size>.<chars>", 6 bits per char, little-endian bits): the host's VST3 state XML
// (<IComponent>...) carries the plugin's bytes in it. Test-only, to patch the stub's "MMGAIN=0.5000" in place.
const J64 = '.ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+'
function j64Decode(s: string): Uint8Array {
  const dot = s.indexOf('.')
  const n = Number(s.slice(0, dot))
  const out = new Uint8Array(n)
  let bit = 0
  for (let i = dot + 1; i < s.length && bit < n * 8; i++, bit += 6) {
    const v = J64.indexOf(s[i]!)
    for (let b = 0; b < 6 && bit + b < n * 8; b++) if (v & (1 << b)) out[(bit + b) >> 3]! |= 1 << ((bit + b) & 7)
  }
  return out
}
function j64Encode(d: Uint8Array): string {
  let s = `${d.length}.`
  const chars = Math.ceil((d.length * 8) / 6)
  for (let i = 0; i < chars; i++) {
    let v = 0
    for (let b = 0; b < 6; b++) { const bit = i * 6 + b; if (bit < d.length * 8 && (d[bit >> 3]! >> (bit & 7)) & 1) v |= 1 << b }
    s += J64[v]
  }
  return s
}
function patchGain(a: Uint8Array, gain6: string): Uint8Array {
  const text = Buffer.from(a).toString('latin1')
  const from = text.indexOf('<IComponent>') + 12
  const to = text.indexOf('</IComponent>')
  assert.ok(from > 12 && to > from, 'host state carries the component state')
  const comp = j64Decode(text.slice(from, to))
  const at = Buffer.from(comp).toString('latin1').indexOf('MMGAIN=')
  assert.ok(at >= 0, 'stub state found')
  comp.set(Buffer.from(gain6, 'latin1'), at + 7)
  const enc = j64Encode(comp)
  assert.equal(enc.length, to - from)
  const b = Uint8Array.from(a)
  b.set(Buffer.from(enc, 'latin1'), from)
  return b
}

test('plugin state in the real service: get/pull, apply 0.25, read-back identical, render uses it, refusals', { skip, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const slotEvents: PluginSlotEvent[] = []
  const stateEvents: PluginStateEvent[] = []
  svc.addEventListener((e) => {
    if (e.name === 'pluginSlot') { const v = validatePluginSlotEvent(e.data); assert.ok(v.ok); if (v.ok) slotEvents.push(v.value) }
    if (e.name === 'pluginState') {
      const v = validatePluginStateEvent(e.data)
      assert.ok(v.ok, `state event passes the strict schema: ${JSON.stringify(e.data)}`)
      if (v.ok) stateEvents.push(v.value)
    }
  })
  const waitFor = async <T,>(list: T[], what: string, pred: (e: T) => boolean, ms = 20000): Promise<T> => {
    const until = Date.now() + ms
    for (;;) {
      const i = list.findIndex(pred)
      if (i >= 0) return list.splice(i, 1)[0]!
      if (Date.now() > until) throw new Error(`timed out waiting for ${what}; events: ${JSON.stringify(list)}`)
      await new Promise((r) => setTimeout(r, 25))
    }
  }
  const st = fs.statSync(binary)
  const LEN = 24000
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
  const getState = async (epoch: number): Promise<Uint8Array> => {
    const g = await svc.request({ type: 'pluginStateGet', track: 'a', slot: 0, epoch })
    assert.ok(g.ok && g.result['accepted'] === true, JSON.stringify(g))
    const ev = await waitFor(stateEvents, 'get ready', (e) => e.op === 'get')
    assert.equal(ev.result, 'ready')
    const asm = new StateAssembler(ev.bytes!, ev.crc32!)
    while (!asm.done) {
      const p = await svc.request({ type: 'pluginStatePull', track: 'a', slot: 0, epoch, offset: asm.nextOffset })
      assert.ok(p.ok, JSON.stringify(p))
      assert.equal(asm.add(p.result), null)
    }
    assert.ok((await svc.request({ type: 'pluginStateRelease', track: 'a', slot: 0, epoch })).ok)
    const bytes = asm.finish()
    assert.ok(bytes, 'pulled bytes match the announced CRC')
    return bytes!
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a']) })).ok)
    const ref = await render()
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    const add = await svc.request({
      type: 'pluginSlotAdd', track: 'a', slot: 0, path: stub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    } as never)
    assert.ok(add.ok, JSON.stringify(add))
    const epoch = add.ok ? Number(add.result['epoch']) : 0
    await waitFor(slotEvents, 'ready', (e) => e.state === 'ready' && e.epoch === epoch)

    const a = await getState(epoch)
    const b = patchGain(a, '0.2500')
    const { puts, apply } = stateChunks(b)
    for (const p of puts) assert.ok((await svc.request({ type: 'pluginStatePut', track: 'a', slot: 0, epoch, ...p })).ok)
    const ap = await svc.request({ type: 'pluginStateApply', track: 'a', slot: 0, epoch, ...apply })
    assert.ok(ap.ok && ap.result['accepted'] === true, JSON.stringify(ap))
    const applied = await waitFor(stateEvents, 'set applied', (e) => e.op === 'set')
    assert.equal(applied.result, 'applied')
    assert.deepEqual([...(await getState(epoch))], [...b], 'read-back byte-identical to the applied state')

    // refusals
    const stale = await svc.request({ type: 'pluginStateGet', track: 'a', slot: 0, epoch: epoch + 100 })
    assert.ok(!stale.ok && /stale slot/.test(stale.error))
    const outOfOrder = await svc.request({ type: 'pluginStatePut', track: 'a', slot: 0, epoch, offset: 4, total: 8, data: encodeBase64(new Uint8Array(4)) })
    assert.ok(!outOfOrder.ok && /out of order/.test(outOfOrder.error), JSON.stringify(outOfOrder))
    assert.ok((await svc.request({ type: 'pluginStatePut', track: 'a', slot: 0, epoch, offset: 0, total: 4, data: encodeBase64(new Uint8Array([1, 2, 3, 4])) })).ok)
    const badCrc = await svc.request({ type: 'pluginStateApply', track: 'a', slot: 0, epoch, bytes: 4, crc32: '00000000' })
    assert.ok(!badCrc.ok && /checksum/.test(badCrc.error), JSON.stringify(badCrc))
    const tooBig = await svc.request({ type: 'pluginStatePut', track: 'a', slot: 0, epoch, offset: 0, total: 16 * 1024 * 1024 + 1, data: 'AAAA' })
    assert.ok(!tooBig.ok, 'over 16 MiB refused')
    // an unreadable state is refused by the host; the plugin keeps the applied 0.25 state
    const junk = stateChunks(new Uint8Array(64).fill(0x5a))
    for (const p of junk.puts) assert.ok((await svc.request({ type: 'pluginStatePut', track: 'a', slot: 0, epoch, ...p })).ok)
    assert.ok((await svc.request({ type: 'pluginStateApply', track: 'a', slot: 0, epoch, ...junk.apply })).ok)
    assert.equal((await waitFor(stateEvents, 'junk refused', (e) => e.op === 'set')).result, 'refused')

    // export parity: the render's own host starts with the last good state (0.25), not the plugin default (0.5)
    assert.ok((await svc.request({ type: 'closeDevice' })).ok)
    const wet = await render()
    let maxDiff = 0
    for (let i = 0; i < LEN; i++) maxDiff = Math.max(maxDiff, Math.abs(wet[i]! - 0.25 * ref[i]!))
    assert.ok(maxDiff < 1e-6, `render = 0.25 x reference (max diff ${maxDiff})`)
  } finally {
    await svc.stop()
  }
})
