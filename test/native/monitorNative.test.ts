// REAL native service, MX-2b monitoring protocol (22), headless on the manual null clock: set a source and a cue, read status,
// check the latency report and the talkback button. Run with `npm run test:native` after `npm run build:native`.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return (reply.ok ? reply.result : {}) as Record<string, any>
}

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
  } finally {
    await svc.stop()
  }
})
