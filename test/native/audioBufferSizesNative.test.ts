// REAL native service: the null device opens at 16, 32 and 4096 frames (and the large 8192/16384) and renders blocks without
// errors; an unsupported size is refused. Run with `npm run test:native` after `npm run build:native`.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'

test('null device opens and renders at 16, 32, 4096, 8192 and 16384 frames; odd sizes are refused', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    for (const bufferFrames of [16, 32, 4096, 8192, 16384]) {
      const open = await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames, manual: true })
      assert.equal(open.ok, true, `open ${bufferFrames}: ${JSON.stringify(open)}`)
      const adv = await svc.request({ type: 'advanceNull', frames: 48_000 })
      assert.equal(adv.ok, true, `advance at ${bufferFrames}: ${JSON.stringify(adv)}`)
    }
    const bad = await svc.request({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 100, manual: true })
    assert.equal(bad.ok, false)
  } finally {
    await svc.stop()
  }
})

test('null device opens and advances at 176.4 and 192 kHz; 384 kHz is refused', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    for (const sampleRate of [176400, 192000]) {
      const open = await svc.request({ type: 'openNullDevice', sampleRate, bufferFrames: 512, manual: true })
      assert.equal(open.ok, true, `open ${sampleRate}: ${JSON.stringify(open)}`)
      const adv = await svc.request({ type: 'advanceNull', frames: sampleRate })
      assert.equal(adv.ok, true, `advance at ${sampleRate}: ${JSON.stringify(adv)}`)
    }
    const bad = await svc.request({ type: 'openNullDevice', sampleRate: 384000, bufferFrames: 512, manual: true })
    assert.equal(bad.ok, false)
  } finally {
    await svc.stop()
  }
})
