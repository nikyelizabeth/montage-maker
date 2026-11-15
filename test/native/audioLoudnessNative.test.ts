// DAW-GAP-MT1 cp3: REAL native service, master loudness over the protocol (manual null clock, test hooks). The audio thread copies
// its output into the tap; loudnessRead drains it into the BS.1770 meter on the control thread. Checks: off by default, the
// reading of a steady sine (integrated = its level, true peak = its crest), reset, flood (the analysis is not drained for 10 s
// of audio: whole blocks dropped and counted, playback untouched, recovery after reset). The protocol-11 gate is checked in
// audioServiceV2.test.ts (a v9 client).
// Run with `npm run test:native` after `npm run build:native`.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import type { GraphDescription } from '../../src/shared/audioGraph'
import { PROTOCOL_VERSION, sanitizeLoudness, type LoudnessReading } from '../../src/shared/audioProtocol'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const make = () => new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]): Promise<Record<string, unknown>> {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
  return reply.ok ? (reply.result as Record<string, unknown>) : {}
}
async function reading(svc: AudioService, type: 'loudnessRead' | 'loudnessReset' = 'loudnessRead'): Promise<LoudnessReading> {
  const r = sanitizeLoudness(await req(svc, { type }))
  assert.ok(r, 'reply is a valid loudness reading')
  return r!
}

// 1 kHz sine, amp 0.1 (-20 dBFS) on one centred track.
const graph: GraphDescription = { tracks: [{ id: 't', clips: [{ start: 0, length: 100_000_000, source: { kind: 'sine', freq: 1000, amp: 0.1 } }] }] }

test('loudness tap over the protocol: steady sine, reset, flood drops counted',{ skip, timeout: 60000 }, async () => {
  const svc = make()
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.equal(svc.protocolVersion, PROTOCOL_VERSION)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    await req(svc, { type: 'setGraph', graph })
    await req(svc, { type: 'transport', action: 'play' })

    // Off by default: nothing is measured.
    await req(svc, { type: 'advanceNull', frames: 4800 })
    const off = await reading(svc)
    assert.equal(off.on, false)
    assert.equal(off.frames, 0)

    // On: 20 s of the sine, drained every second (the service's own tick drains too).
    const on = sanitizeLoudness(await req(svc, { type: 'loudnessTap', on: true }))
    assert.equal(on?.on, true)
    assert.equal(on?.sampleRate, 48000)
    assert.equal(on?.oversampling, 4)
    for (let s = 0; s < 20; s++) {
      await req(svc, { type: 'advanceNull', frames: 48000 })
      await reading(svc)
    }
    const r = await reading(svc)
    console.log(`  sine: M ${r.momentary} S ${r.shortTerm} I ${r.integrated} LUFS, LRA ${r.lra} LU, TP ${r.truePeakL}/${r.truePeakR} dBTP, sample peak ${r.samplePeakL} dBFS, frames ${r.frames}, drops ${r.drops}`)
    assert.equal(r.frames, 20 * 48000)
    assert.equal(r.drops, 0)
    assert.equal(r.droppedFrames, 0)
    assert.ok(r.integrated !== null && r.truePeakL !== null && r.momentary !== null && r.shortTerm !== null)
    // A stereo 1 kHz sine reads its own peak level in LUFS (BS.1770), and its true peak is its crest.
    assert.ok(Math.abs(r.integrated! - r.truePeakL!) < 0.1, 'integrated = sine level')
    assert.ok(Math.abs(r.momentary! - r.integrated!) < 0.1 && Math.abs(r.shortTerm! - r.integrated!) < 0.1, 'steady: M = S = I')
    assert.ok(r.lra !== null && r.lra < 0.1, 'steady: no loudness range')
    assert.ok(r.truePeakL! < -20 && r.truePeakL! > -26, 'level of a -20 dBFS sine after the centre pan law')
    assert.ok(r.truePeakL! >= r.samplePeakL! - 1e-6, 'true peak never below the sample peak')
    // Mastering scopes from the same tap: centred mono sine = correlation +1, balance 0, no side, RMS = peak - 3.01 dB.
    const sc = r.scopes
    assert.ok(sc, 'scopes object present while the tap is on')
    console.log(`  scopes: rms ${sc.rmsL}/${sc.rmsR} vu ${sc.vuL} corr ${sc.correlation} bal ${sc.balance} side ${sc.side} 1k band ${sc.bands[17]}`)
    assert.ok(sc.correlation !== null && Math.abs(sc.correlation - 1) < 0.01, 'correlation +1')
    assert.ok(sc.balance !== null && Math.abs(sc.balance) < 0.01, 'balance centred')
    assert.equal(sc.side, null)
    assert.ok(sc.rmsL !== null && Math.abs(sc.rmsL - (r.samplePeakL! - 3.0103)) < 0.05, 'RMS = sine peak - 3.01 dB')
    assert.ok(sc.bands[17] !== null && Math.abs(sc.bands[17]! - sc.rmsL!) < 0.5, '1 kHz band holds the sine')
    assert.equal(sc.gonio.length, 256)

    // Reset: a new measurement, tap stays on.
    const fresh = await reading(svc, 'loudnessReset')
    assert.equal(fresh.on, true)
    assert.equal(fresh.frames, 0)
    assert.equal(fresh.integrated, null)

    // Flood: 10 s of audio without draining (one advanceNull call): the ring (131072 frames) fills, whole blocks are dropped
    // and counted, playback itself is untouched.
    const before = await req(svc, { type: 'getTransportState' })
    await req(svc, { type: 'advanceNull', frames: 480000 })
    const after = await req(svc, { type: 'getTransportState' })
    const flooded = await reading(svc)
    console.log(`  flood: analysed ${flooded.frames} frames, dropped ${flooded.droppedFrames} frames in ${flooded.drops} blocks`)
    assert.ok(flooded.drops > 0, 'drops counted')
    assert.equal(flooded.droppedFrames % 256, 0, 'whole blocks')
    assert.equal(flooded.frames + flooded.droppedFrames, 480000, 'every frame analysed or counted as dropped')
    assert.equal(Number(after['samplePosition']) - Number(before['samplePosition']), 480000, 'playback advanced by every frame')

    // Recovery: reset clears the counters, normal draining loses nothing.
    await reading(svc, 'loudnessReset')
    await req(svc, { type: 'advanceNull', frames: 48000 })
    const recovered = await reading(svc)
    assert.equal(recovered.frames, 48000)
    assert.equal(recovered.drops, 0)

    // Off again: the reading stops growing.
    await req(svc, { type: 'loudnessTap', on: false })
    await req(svc, { type: 'advanceNull', frames: 48000 })
    const stopped = await reading(svc)
    assert.equal(stopped.on, false)
    assert.equal(stopped.frames, 48000)

    // Bad requests.
    const bad = await svc.request({ type: 'loudnessTap', on: 1 } as never)
    assert.equal(bad.ok, false)
  } finally {
    await svc.stop()
  }
})
