// check: oneoff owner=codex-instrument-locate-offset retire-after=never
// Real-service harness, under hw.ps1; production Main controllers, manual null clock.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
await import('../../../test/ts-hooks.mjs')
if (process.argv.includes('--build')) {
  const r = spawnSync(process.execPath, ['scripts/build-native.mjs'], { stdio: 'inherit', windowsHide: true })
  assert.equal(r.status, 0)
}
const { AudioService, devServiceBinaryPath, nativeServiceOptions } = await import('../../../src/main/audioService.ts')
const { LiveInstruments } = await import('../../../src/main/instrumentLive.ts')
const { AudioEngineSession } = await import('../../../src/main/audioEngine.ts')
const { encodeClipChunk } = await import('../../../src/shared/audioStream.ts')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
assert.ok(opts)
const svc = new AudioService({ ...opts, args: [...(opts.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
const engine = new AudioEngineSession(svc)
const live = new LiveInstruments(svc)
async function request(r) { const v = await svc.request(r); assert.equal(v.ok, true, JSON.stringify(v)); return v.result }
const section = starterMusicSection({ template: 'empty' })
section.tracks.push({ id: 'inst1', type: 'instrument', name: 'Instrument', gainDb: 0, pan: 1, mute: false, solo: false })
// Matching notes/audio starts at 0 and four seconds (tick 3840 at 120 BPM).
section.midi = { formatVersion: 1, clips: [{ id: 'midi1', trackId: 'inst1', startTick: 0, lengthTicks: 7680, events: [], notes: [0, 3840].map((tick, i) => ({ id: 'n' + i, tick, duration: 960, channel: 0, pitch: 60, velocity: 100 })) }] }
const offsets = []
try {
  assert.equal(await svc.ensureStarted(), true)
  await request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 512, manual: true })
  await request({ type: 'loadClip', handle: 1, sampleRate: 48000, frames: 48000 })
  await svc.sendBinary(encodeClipChunk(1, 0, new Float32Array(96000).fill(0.1)))
  await request({ type: 'endClip', handle: 1, frames: 48000 })
  // Left = audio signal, right = built-in instrument, both in the SAME graph/capture.
  assert.equal((await engine.setGraph({ tracks: [{ id: 'audio1', pan: -1, clips: [0, 192000].map((start) => ({ start, length: 48000, source: { kind: 'audio', handle: 1 } })) }, { id: 'inst1', pan: 1, clips: [] }] })).ok, true)
  for (const position of [0, 192000]) {
    await live.stop()
    assert.equal((await engine.transport({ action: 'stop' })).ok, true)
    assert.equal((await engine.transport({ action: 'locate', position })).ok, true)
    assert.equal((await live.start(section, position, false)).ok, true)
    await request({ type: 'captureStart', frames: 4800 })
    assert.equal((await engine.transport({ action: 'play', atSample: live.startClock })).ok, true)
    await request({ type: 'advanceNull', frames: 4800 })
    const capture = await request({ type: 'captureRead' })
    assert.equal(capture.frames, 4800)
    assert.ok(capture.firstNonZeroLeft >= 0 && capture.firstNonZeroRight >= 0, JSON.stringify(capture))
    const gap = Math.abs(capture.firstNonZeroRight - capture.firstNonZeroLeft)
    offsets.push({ position, audio: capture.firstNonZeroLeft, instrument: capture.firstNonZeroRight, gap })
    console.log('MEASURE', JSON.stringify(offsets.at(-1)))
  }
  assert.ok(offsets.every((o) => o.gap <= 480), JSON.stringify(offsets))
  console.log('PASS play and stopped locate: first-sound offset within one 480-frame block')
} finally { await live.stop(); await svc.stop() }
