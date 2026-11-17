// R12b-low-latency-record-mode: protocol 41 `pdcLowLatency` (wire rules, version gate, report fields) and the real service:
// a live track parallel to a track with a look-ahead limiter is not delayed while the mode is on, the mode cannot change
// during a take, and off restores the normal plan. The sample-exact engine measurements live in native pdc_test.cpp
// (npm run test:pdc), run here too when built.
import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { LOW_LATENCY_PROTOCOL, PDC_PROTOCOL, requiredVersion, validateRequest, validPdcReport } from '../src/shared/audioProtocol'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../src/main/audioService'

test('pdcLowLatency wire rules and version gate', () => {
  assert.ok(validateRequest({ type: 'pdcLowLatency', id: 1, on: true, tracks: ['a', 'b'] }).ok)
  assert.ok(validateRequest({ type: 'pdcLowLatency', id: 1, on: false, tracks: [] }).ok)
  for (const bad of [
    { on: 'yes', tracks: [] },
    { on: true },
    { on: true, tracks: ['a', 'a'] },
    { on: true, tracks: [''] },
    { on: true, tracks: [3] },
    { on: true, tracks: Array.from({ length: 257 }, (_, i) => `t${i}`) },
    { on: true, tracks: [], extra: 1 }
  ]) assert.equal(validateRequest({ type: 'pdcLowLatency', id: 1, ...bad }).ok, false, JSON.stringify(bad).slice(0, 60))
  assert.ok(LOW_LATENCY_PROTOCOL >= 41)
  assert.equal(requiredVersion('pdcLowLatency'), LOW_LATENCY_PROTOCOL)
  assert.equal(requiredVersion('getPdc'), PDC_PROTOCOL)
  const report = { totalSamples: 72, limited: false, replans: 1, tracks: [] }
  assert.ok(validPdcReport(report), 'older service: no low-latency fields')
  assert.ok(validPdcReport({ ...report, lowLatency: true, liveSamples: 0 }))
  assert.ok(!validPdcReport({ ...report, lowLatency: 'on' }))
  assert.ok(!validPdcReport({ ...report, liveSamples: -1 }))
})

const svcOpts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
test('real service: low-latency mode reports the live path latency, is refused during a take, off restores', { skip: svcOpts ? false : 'native binary not built', timeout: 60000 }, async () => {
  const svc = new AudioService({ ...svcOpts!, args: [...(svcOpts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  const req = async (r: Parameters<AudioService['request']>[0]): Promise<Record<string, unknown>> => {
    const reply = await svc.request(r)
    assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
    return reply.ok ? reply.result : {}
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    await req({ type: 'setGraph', graph: { tracks: [
      { id: 'live', clips: [{ start: 0, length: 96000, source: { kind: 'dc', amp: 0.25 } }] },
      { id: 'b', clips: [{ start: 0, length: 96000, source: { kind: 'dc', amp: 0.5 } }] }
    ] } })
    await req({ type: 'setInsert', track: 'b', pos: 0, kind: 5, bypass: false, mix: 1, params: [-3, 80, 0] } as never)
    const normal = await req({ type: 'getPdc' })
    assert.ok(validPdcReport(normal))
    assert.ok((normal.totalSamples as number) > 0, 'the limiter adds look-ahead')
    assert.equal(normal.lowLatency, false)
    assert.equal(normal.liveSamples, normal.totalSamples, 'normal: a live signal waits for the slowest path')

    const on = await req({ type: 'pdcLowLatency', on: true, tracks: ['live', 'not-in-graph'] })
    assert.ok(validPdcReport(on))
    assert.equal(on.lowLatency, true)
    assert.equal(on.liveSamples, 0, 'low: the live track has no plugin latency of its own')
    assert.equal(on.totalSamples, normal.totalSamples, 'the other tracks keep their alignment')
    assert.ok((on.replans as number) > (normal.replans as number), 're-planned')

    // A take: the mode cannot change under it (alignment of the take), the same request is fine.
    await req({ type: 'recConfigure', tracks: [{ source: 'track', id: 'b' }] })
    await req({ type: 'recTrack', track: 0, armed: true })
    await req({ type: 'transport', action: 'play' })
    await req({ type: 'recStart' })
    const during = await svc.request({ type: 'pdcLowLatency', on: false, tracks: [] })
    assert.ok(!during.ok && /stop recording/.test(during.error), 'refused during a take')
    await req({ type: 'pdcLowLatency', on: true, tracks: ['live', 'not-in-graph'] })
    await req({ type: 'recStop' })

    const off = await req({ type: 'pdcLowLatency', on: false, tracks: ['live'] })
    assert.equal(off.lowLatency, false)
    assert.equal(off.liveSamples, normal.totalSamples)
    assert.equal(off.totalSamples, normal.totalSamples, 'off: the normal plan again')
  } finally { await svc.stop() }
})

const pdcExe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-pdc-test.exe' : 'mm-pdc-test')
test('native low-latency fixtures pass (measured latency table)', { skip: fs.existsSync(pdcExe) ? false : 'native pdc test program not built', timeout: 60000 }, () => {
  const r = spawnSync(pdcExe, [], { encoding: 'utf8', timeout: 55000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  for (const part of ['low-latency planner', 'low-latency record mode on the engine (measured)', 'low-latency mode off restores the normal plan', 'all PDC tests passed'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
