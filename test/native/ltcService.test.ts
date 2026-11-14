// ST6b: REAL native service, LTC leader -> loopback reader through the device callback (manual null clock, no hardware).
// Run with `npm run test:native` after `npm run build:native`. Skipped when the binary is missing.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { validateRequest } from '../../src/shared/audioProtocol'
import { parseLtcState, type LtcState } from '../../src/shared/ltcProtocol'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'

test('LTC (ST6b): leader follows the transport + start offset, loopback reader decodes it with user bits; validators agree', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  const req = async (r: Record<string, unknown>) => {
    const reply = await svc.request(r as Parameters<AudioService['request']>[0])
    assert.ok(reply.ok, reply.ok ? '' : `${String(r['type'])}: ${reply.error}`)
    return reply.ok ? reply.result : {}
  }
  const state = async (type: 'ltcPull' | 'ltcSet', extra: Record<string, unknown> = {}): Promise<LtcState> => {
    const s = parseLtcState(await req({ type, ...extra }))
    assert.ok(s, 'reply parses')
    return s!
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    const off = await state('ltcPull')
    assert.equal(off.reader, false); assert.equal(off.leader, false); assert.equal(off.frames.length, 0)

    assert.ok((await svc.request({ type: 'openNullDevice', id: 0, sampleRate: 48000, bufferFrames: 256, manual: true } as never)).ok)
    const on = await state('ltcSet', { reader: true, leader: true, loopback: true, rate: 2, leaderChannel: 1, offsetFrames: 90000, userBits: 0x12345678, level: 0.3 })
    assert.equal(on.rate, 2); assert.equal(on.offsetFrames, 90000); assert.equal(on.userBits, 0x12345678)

    // Stopped transport: the leader is silent, nothing decodes.
    await req({ type: 'advanceNull', frames: 4800 })
    let s = await state('ltcPull')
    assert.equal(s.leaderRunning, false); assert.equal(s.frames.length, 0)

    // Play 1 s: 25 fps from 01:00:00:00 (offset 90000 frames), consecutive, user bits intact.
    await req({ type: 'transport', action: 'play' })
    await req({ type: 'advanceNull', frames: 48000 })
    s = await state('ltcPull')
    assert.equal(s.leaderRunning, true)
    const frames = s.frames
    assert.ok(frames.length >= 22 && frames.length <= 25, `decoded ${frames.length} frames in 1 s at 25 fps`)
    const toFrames = (tc: number[]) => ((tc[0]! * 60 + tc[1]!) * 60 + tc[2]!) * 25 + tc[3]!
    assert.ok(toFrames(frames[0]!.tc) >= 90000 && toFrames(frames[0]!.tc) <= 90002, `first frame ${frames[0]!.tc.join(':')}`)
    for (let i = 1; i < frames.length; i++) assert.equal(toFrames(frames[i]!.tc) - toFrames(frames[i - 1]!.tc), 1, 'consecutive')
    for (const f of frames) { assert.equal(f.userBits, 0x12345678); assert.equal(f.dir, 1); assert.equal(f.drop, false); assert.equal(f.parityOk, true) }
    assert.ok(Math.abs(frames.at(-1)!.frameSamples - 1920) < 2, `frame length ${frames.at(-1)!.frameSamples}`)
    assert.equal(s.dropped, 0); assert.equal(s.errors, 0)

    // Stop: the leader goes silent again; reader and leader off clears both.
    await req({ type: 'transport', action: 'stop' })
    await req({ type: 'advanceNull', frames: 4800 })
    s = await state('ltcPull')
    assert.equal(s.leaderRunning, false)
    s = await state('ltcSet', { reader: false, leader: false })
    assert.equal(s.reader, false); assert.equal(s.leader, false)

    // Range checks: TS and native reject the same requests by validation.
    const bad: Record<string, unknown>[] = [
      { type: 'ltcSet', rate: 6 }, { type: 'ltcSet', readerChannel: 64 }, { type: 'ltcSet', leaderChannel: -1 }, { type: 'ltcSet', level: 2 },
      { type: 'ltcSet', userBits: -1 }, { type: 'ltcSet', userBits: 2 ** 32 }, { type: 'ltcSet', offsetFrames: 1.5 }, { type: 'ltcSet', reader: 'yes' },
      { type: 'ltcSet', extra: 1 }, { type: 'ltcPull', reader: true },
    ]
    for (const m of bad) {
      assert.equal(validateRequest({ ...m, id: 1 }).ok, false, `TS rejects ${JSON.stringify(m)}`)
      const r = await svc.request({ ...m, id: 0 } as never)
      assert.equal(r.ok, false, `native rejects ${JSON.stringify(m)}`)
    }
  } finally {
    await svc.stop()
  }
})
