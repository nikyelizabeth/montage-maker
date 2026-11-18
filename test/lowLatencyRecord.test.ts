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
import { parseLowLatency, PdcPoller, type PdcWireNotice } from '../src/main/audioPdc'
import type { AudioReply } from '../src/shared/audioProtocol'
import { liveLatencyText, lowLatencyLiveTracks, validatePdcNotice } from '../src/shared/music/pdcDisplay'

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

// Main's session state (src/main/audioPdc.ts PdcPoller.setLowLatency): sent once, re-sent after a service restart, refused
// changes surface to the caller, the session end switches the mode off, old services are never asked.
function fakeService(version = LOW_LATENCY_PROTOCOL) {
  const sent: Record<string, unknown>[] = []
  const ready: ((r: boolean) => void)[] = []
  let refuse = ''
  return {
    sent, ready, protocolVersion: version, set refuse(e: string) { refuse = e },
    request: (r: Record<string, unknown>): Promise<AudioReply> => {
      sent.push(r)
      if (r.type === 'pdcLowLatency' && refuse) return Promise.resolve({ type: 'reply', id: 1, ok: false, error: refuse } as AudioReply)
      const on = r.type === 'pdcLowLatency' ? r.on === true : false
      return Promise.resolve({ type: 'reply', id: 1, ok: true, result: { totalSamples: 500, limited: false, replans: 2, tracks: [], lowLatency: on, liveSamples: on ? 0 : 500 } })
    },
    addEventListener: () => {},
    addReadyListener: (f: (r: boolean) => void) => { ready.push(f); return () => {} },
  }
}
const lowSent = (s: { sent: Record<string, unknown>[] }) => s.sent.filter((r) => r.type === 'pdcLowLatency').map((r) => ({ on: r.on, tracks: r.tracks }))

test('main: low-latency is session state - sent once, re-sent after a restart, refusals surface, session end switches it off', async () => {
  const svc = fakeService(), out: PdcWireNotice[] = []
  const p = new PdcPoller({ service: svc as never, emit: (n) => out.push(n) })
  assert.deepEqual(await p.setLowLatency(true, ['t1']), { ok: true, applied: true })
  assert.deepEqual(await p.setLowLatency(true, ['t1']), { ok: true, applied: false }, 'unchanged: not re-sent')
  assert.deepEqual(lowSent(svc), [{ on: true, tracks: ['t1'] }])
  assert.equal(out.at(-1)!.lowLatency, true)
  assert.equal(out.at(-1)!.liveSamples, 0)
  svc.ready.forEach((f) => f(true)) // service restart: it plans normally again, the wanted mode goes out again
  await new Promise((r) => setImmediate(r))
  assert.deepEqual(lowSent(svc).at(-1), { on: true, tracks: ['t1'] })
  svc.refuse = 'stop recording to change the low-latency mode'
  const r = await p.setLowLatency(false, [])
  assert.ok(!r.ok && /stop recording/.test(r.error), 'a refusal during a take reaches the caller')
  svc.refuse = ''
  p.dispose()
  await new Promise((r2) => setImmediate(r2))
  assert.deepEqual(lowSent(svc).at(-1), { on: false, tracks: [] }, 'session end: mode off')
  assert.deepEqual(await p.setLowLatency(true, ['t1']), { ok: false, error: 'No music session.' })
  const old = fakeService(LOW_LATENCY_PROTOCOL - 1)
  const q = new PdcPoller({ service: old as never, emit: () => {} })
  assert.equal((await q.setLowLatency(true, ['t1'])).ok, false, 'older service: refused locally')
  assert.deepEqual(await q.setLowLatency(false, []), { ok: true, applied: false })
  q.dispose()
  assert.equal(lowSent(old).length, 0, 'an older service is never asked')
})

test('main: audio:pdc:lowLatency payload check', () => {
  assert.deepEqual(parseLowLatency(true, ['a', 'a', 'b']), { on: true, tracks: ['a', 'b'] })
  assert.deepEqual(parseLowLatency(false, ['a']), { on: false, tracks: [] })
  for (const [on, tracks] of [['yes', []], [true, 'a'], [true, [1]], [true, ['']], [true, Array.from({ length: 257 }, (_, i) => `t${i}`)]] as const)
    assert.equal(parseLowLatency(on, tracks), null)
})

test('renderer: notices keep lowLatency/liveSamples (defaults for older services), bad values refused', () => {
  const base = { totalSamples: 600, limited: false, tracks: [{ track: 't1', latencySamples: 500 }], duringRecording: false, changed: true }
  const old = validatePdcNotice(base)
  assert.deepEqual(old && { l: old.lowLatency, s: old.liveSamples }, { l: false, s: 600 })
  const on = validatePdcNotice({ ...base, lowLatency: true, liveSamples: 72 })
  assert.deepEqual(on && { l: on.lowLatency, s: on.liveSamples }, { l: true, s: 72 })
  for (const bad of [{ lowLatency: 'yes' }, { liveSamples: -1 }, { liveSamples: 1.5 }, { liveSamples: 2 ** 25 }]) assert.equal(validatePdcNotice({ ...base, ...bad }), null)
  assert.equal(liveLatencyText(72, 48000), 'Live: 1.5 ms')
  assert.equal(liveLatencyText(Number.NaN, 48000), 'Live: – ms')
})

test('renderer: live tracks = targets of armed strips only, de-duplicated, strips without a track yet skipped', () => {
  assert.deepEqual(lowLatencyLiveTracks([true, false, true], ['a', 'b', 'c']), ['a', 'c'])
  assert.deepEqual(lowLatencyLiveTracks([true, true, true], ['a', null, undefined]), ['a'])
  assert.deepEqual(lowLatencyLiveTracks([true, true], ['a', 'a']), ['a'])
  assert.deepEqual(lowLatencyLiveTracks([false, false], ['a', 'b']), [])
  assert.deepEqual(lowLatencyLiveTracks([true, true], ['a']), ['a'])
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
