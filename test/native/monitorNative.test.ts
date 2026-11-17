// REAL native service, MX-2b monitoring protocol (22), headless on the manual null clock: set a source and a cue, read status,
// check the latency report and the talkback button. Run with `npm run test:native` after `npm run build:native`.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { MonitorClient } from '../../src/main/audio/monitorClient'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { validPdcReport, type PdcReport } from '../../src/shared/audioProtocol'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return (reply.ok ? reply.result : {}) as Record<string, any>
}

// MX-2d cp1: the stub latency plugin (MirageStubLatency, a pure 512-sample delay) on graph track "c" -> getPdc reports its live
// latency (2 x 256 handoff + 512 = 1024) -> MonitorClient sends it as extraFrames -> monitorStatus extraMs matches.
const latDir = path.join(process.cwd(), 'native', 'audio-service', 'build', 'mm_host_stub_latency_artefacts', 'Release', 'VST3', 'MirageStubLatency.vst3')
const latBin = path.join(latDir, 'Contents', 'x86_64-win', 'MirageStubLatency.vst3')
const hostExe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', 'mm-plugin-host.exe')
const skipLat = skip || (process.platform !== 'win32' ? 'Windows only' : !fs.existsSync(latBin) || !fs.existsSync(hostExe) ? 'latency stub or plugin host not built (npm run build:native)' : false)

test('MX-2d: monitoring extra latency equals the stub plugin latency reported by getPdc', { skip: skipLat, timeout: 90000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: false })
    await req(svc, { type: 'setNullInput', channels: 2 })
    await req(svc, { type: 'setGraph', graph: { master: 1, tracks: [{ id: 'c', gain: 1, pan: 0, clips: [{ start: 0, length: 480000, source: { kind: 'sine', freq: 220, amp: 0.3 } }] }] } } as never)
    const st = fs.statSync(latBin)
    await req(svc, {
      type: 'pluginSlotAdd', track: 'c', slot: 0, path: latDir, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1,
    } as never)
    let pdc: PdcReport | null = null
    for (const end = Date.now() + 20000; Date.now() < end; await new Promise((r) => setTimeout(r, 25))) {
      const r = await svc.request({ type: 'getPdc' } as never)
      if (r.ok && validPdcReport(r.result) && r.result.tracks.some((t) => t.track === 'c' && t.latencySamples > 0)) { pdc = r.result as PdcReport; break }
    }
    assert.ok(pdc, 'the stub latency is reported')
    const frames = pdc!.tracks.find((t) => t.track === 'c')!.latencySamples
    assert.ok(frames >= 512, `at least the stub's own 512 samples (got ${frames})`)
    const client = new MonitorClient(svc)
    client.setPathTracks(new Map([[0, 'c']]))
    client.syncRecording([[0, 1]], [{ armed: true, monitor: 'software' }])
    client.applyPdc(pdc!)
    let extraMs = -1
    for (const end = Date.now() + 5000; Date.now() < end && extraMs < 0; await new Promise((r) => setTimeout(r, 25))) {
      const s = await req(svc, { type: 'monitorStatus' })
      if (s['latency'] && s['latency'].extraMs > 0) extraMs = s['latency'].extraMs
    }
    assert.equal(extraMs, Math.round((frames * 1000 / 48000) * 10) / 10, 'extraMs equals the plugin latency')
  } finally {
    await svc.stop()
  }
})

test('monitor protocol: set a cue and a source, read status; refusals leave state alone', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok(svc.protocolVersion >= 22)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    await req(svc, { type: 'setNullInput', channels: 2 })
    const idle = await req(svc, { type: 'monitorStatus' })
    assert.equal(idle['active'], false, 'nothing is monitored by default')
    assert.deepEqual(idle['sources'], [])
    await req(svc, { type: 'monitorCue', cue: 0, outL: 0, outR: 1, level: 0.8, limiter: true })
    await req(svc, { type: 'monitorSend', cue: 0, source: 0, level: 0.5, post: false })
    let st = await req(svc, { type: 'monitorSource', source: 0, inL: 0, inR: 1, mode: 'auto', extraFrames: 480 })
    assert.equal(st['active'], false, 'Auto monitors only while armed')
    st = await req(svc, { type: 'monitorSource', source: 0, armed: true })
    assert.equal(st['active'], true)
    assert.deepEqual(st['sources'], [{ source: 0, mode: 'auto', monitoring: true }])
    assert.equal(st['latency'].extraMs, 10, '480 frames at 48 kHz')
    await req(svc, { type: 'advanceNull', frames: 1024 }) // the callback runs with monitoring on (no crash, no graph change)
    st = await req(svc, { type: 'monitorSource', source: 0, mode: 'off' })
    assert.equal(st['active'], false)
    // talkback: momentary press/release
    await req(svc, { type: 'monitorTalkback', action: 'config', input: 1, cues: [0] })
    assert.equal((await req(svc, { type: 'monitorTalkback', action: 'press' }))['talkback'], true)
    assert.equal((await req(svc, { type: 'monitorTalkback', action: 'release' }))['talkback'], false)
    // a cue with only one output channel is refused by the service
    const bad = await svc.request({ type: 'monitorCue', cue: 1, outL: 2, outR: -1 } as never)
    assert.equal(bad.ok, false)
    // R12b-monitoring (protocol 37): speaker map accepted, out-of-range values refused
    assert.ok(svc.protocolVersion >= 37, 'the service speaks monitorSpeakers')
    {
      await req(svc, { type: 'monitorSpeakers', outs: [2, 3, 4], trims: [0.5, 1, 1], delays: [1.5, 0, 0], bass: true, crossoverHz: 90 } as never)
      await req(svc, { type: 'advanceNull', frames: 1024 })
      for (const wrong of [{ outs: [0, 1] }, { delays: [0, 25, 0] }, { crossoverHz: 500 }, { trims: [9, 1, 1] }]) {
        const r = await svc.request({ type: 'monitorSpeakers', outs: [0, 1, -1], trims: [1, 1, 1], delays: [0, 0, 0], bass: false, crossoverHz: 80, ...wrong } as never)
        assert.equal(r.ok, false, JSON.stringify(wrong))
      }
      await req(svc, { type: 'monitorSpeakers', outs: [0, 1, -1], trims: [1, 1, 1], delays: [0, 0, 0], bass: false, crossoverHz: 80 } as never)
    }
  } finally {
    await svc.stop()
  }
})
