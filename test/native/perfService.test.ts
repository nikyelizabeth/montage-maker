// DAW-E6c (protocol 18): getPerf through the REAL audio service on the null clock. The first call switches per-node timing
// on (timing: false, no node figures yet); later calls report every graph track id, the master and one core per graph
// worker; the service switches timing off again 3 s after the last call. Skipped when the binary is not built.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'
import { validPerfReport, type PerfReport } from '../../src/shared/music/perfDiagnostics'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = process.platform !== 'win32' ? 'Windows only' : !opts ? 'native binary not built (npm run build:native)' : false

const graph = (ids: string[]): GraphDescription => ({
  master: 1,
  tracks: ids.map((id) => ({ id, gain: 1, pan: 0, clips: [{ start: 0, length: 480000, source: { kind: 'sine' as const, freq: 220, amp: 0.3 } }] })),
})

test('DAW-E6c: getPerf reports per-track, master and core load; timing starts with the first call', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const perf = async (): Promise<PerfReport> => {
    const r = await svc.request({ type: 'getPerf' } as never)
    assert.ok(r.ok, JSON.stringify(r))
    const v = validPerfReport(r.ok ? r.result : null)
    assert.ok(v, `reply passes the validator: ${JSON.stringify(r)}`)
    return v!
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok((await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    assert.ok((await svc.request({ type: 'setGraph', graph: graph(['a', 'b', 'c']) })).ok)
    assert.ok((await svc.request({ type: 'transport', action: 'play' })).ok)
    const first = await perf()
    assert.equal(first.timing, false, 'first call only switches timing on')
    assert.equal(first.sampleRate, 48000)
    assert.equal(first.bufferFrames, 256)
    await new Promise((r) => setTimeout(r, 400))
    const p = await perf()
    assert.equal(p.timing, true)
    assert.deepEqual(p.nodes.map((n) => n.track).sort(), ['a', 'b', 'c'])
    assert.ok(p.nodes.every((n) => n.load > 0 && n.load < 1), JSON.stringify(p.nodes))
    assert.ok(p.windowMs > 200 && p.windowMs < 2000, `window ${p.windowMs} ms`)
    assert.equal(p.cores.length, 1 + p.workers)
    assert.ok(p.cores[0] > 0 && p.cores[0] < 1, `audio thread load ${p.cores[0]}`)
    assert.equal(p.playing, true)
    assert.ok(p.position > 0)
    assert.equal(p.xruns, 0, 'the null clock has no device xruns')
    // the reply carries graph ids and numbers only (no names, no paths)
    const r = await svc.request({ type: 'getPerf' } as never)
    assert.doesNotMatch(JSON.stringify(r), /[\\/]/)
    // 3 s without a call: timing is off again and the next call starts over
    await new Promise((r2) => setTimeout(r2, 3600))
    assert.equal((await perf()).timing, false, 'timing switched off after 3 s without getPerf')
  } finally {
    await svc.stop()
  }
})
