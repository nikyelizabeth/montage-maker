// R14xbb: REAL native service, noteRepeatSet accept + refuse (ranges match TS validateRequest / native parse).
// Run with `npm run test:native` after `npm run build:native`. Skipped when the binary is missing.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { validateRequest } from '../../src/shared/audioProtocol'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'

test('noteRepeatSet (R14xbb): ok for valid settings; error for bad rate, gate 0, enabled with track 0', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  try {
    assert.equal(await svc.ensureStarted(), true)
    const good = {
      type: 'noteRepeatSet' as const,
      enabled: true,
      track: 1,
      rate: '1/16' as const,
      swing: 25,
      gate: 50,
      velocityFollow: true,
      fixedVelocity: 100,
      bpm: 120
    }
    assert.equal(validateRequest({ ...good, id: 1 }).ok, true)
    const okReply = await svc.request(good)
    assert.equal(okReply.ok, true, okReply.ok ? '' : okReply.error)
    if (okReply.ok) {
      assert.equal(okReply.result['enabled'], true)
      assert.equal(okReply.result['track'], 1)
      assert.equal(okReply.result['rate'], '1/16')
      assert.equal(okReply.result['bpm'], 120)
    }

    for (const bad of [
      { ...good, rate: '1/3' },
      { ...good, gate: 0 },
      { ...good, enabled: true, track: 0 }
    ]) {
      assert.equal(validateRequest({ ...bad, id: 1 }).ok, false, `TS rejects ${JSON.stringify(bad)}`)
      const r = await svc.request({ ...bad, id: 0 } as never)
      assert.equal(r.ok, false, `native rejects ${JSON.stringify(bad)}`)
    }

    const off = await svc.request({ ...good, enabled: false, track: 0 })
    assert.equal(off.ok, true, off.ok ? '' : off.error)
  } finally {
    await svc.stop()
  }
})
