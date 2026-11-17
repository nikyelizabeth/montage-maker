// REAL native service, disk-streamed sampler samples (protocol 42, R12b-disk-streaming-sampler). Only the head is streamed as a
// clip; a playing sampler voice asks for further blocks with `streamNeed` events and this test answers them as main would
// (binary chunk, flags 1). Headless: manual null clock. `npm run build:native` first; skipped when the binary is missing.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { SamplerStreamer } from '../../src/main/samplerStream'
import type { decodeToStereo } from '../../src/main/audioDecode'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { CHUNK_FLAG_STREAM_ANSWER, PROTOCOL_VERSION, STREAM_BLOCK_FRAMES, STREAM_PROTOCOL, type AudioEvent } from '../../src/shared/audioProtocol'
import { encodeClipChunk } from '../../src/shared/audioStream'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Constant-value interleaved stereo PCM (value encodes the block, so a wrong answer would be visible in a checksum). */
const pcm = (frames: number, v: number) => new Float32Array(frames * 2).fill(v)

test('streamed sampler sample: head as a clip, blocks asked with streamNeed and answered, offline refused, unload forgets', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const asks: { handle: number; frame: number; frames: number }[] = []
  let answer = true
  svc.addEventListener((e: AudioEvent) => {
    if (e.name !== 'streamNeed') return
    const a = { handle: Number(e.data['handle']), frame: Number(e.data['frame']), frames: Number(e.data['frames']) }
    asks.push(a)
    if (answer) svc.sendBinary(encodeClipChunk(a.handle, a.frame, pcm(a.frames, 0.25), CHUNK_FLAG_STREAM_ANSWER))
  })
  const ok = async (r: Parameters<AudioService['request']>[0]) => {
    const reply = await svc.request(r)
    assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
    return reply.ok ? reply.result : {}
  }
  const err = async (r: Parameters<AudioService['request']>[0]) => {
    const reply = await svc.request(r)
    return reply.ok ? '' : reply.error
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.ok(PROTOCOL_VERSION >= STREAM_PROTOCOL && svc.protocolVersion >= STREAM_PROTOCOL, 'needs at least protocol 42')
    assert.match(await err({ type: 'streamBudget', bytes: 1024 }), /out of range/)
    assert.equal((await ok({ type: 'streamBudget', bytes: 8 * 1024 * 1024 }))['budgetBytes'], 8 * 1024 * 1024)

    const frames = STREAM_BLOCK_FRAMES * 12
    const head = (await ok({ type: 'streamClip', handle: 5, sampleRate: 48000, frames, headFrames: 100 }))['headFrames']
    assert.equal(head, STREAM_BLOCK_FRAMES, 'head rounds up to one block')
    assert.match(await err({ type: 'streamClip', handle: 5, sampleRate: 48000, frames, headFrames: 100 }), /already loaded/)
    assert.equal(svc.sendBinary(encodeClipChunk(5, 0, pcm(STREAM_BLOCK_FRAMES, 0.25))), true)
    await ok({ type: 'endClip', handle: 5, frames: STREAM_BLOCK_FRAMES })

    const graph = { master: 1, tracks: [{ id: 'smp', gain: 1, pan: 0, clips: [] }] }
    await ok({ type: 'setGraph', graph })
    // offline renders refuse streamed zones (a head-only clip would silently cut the sample)
    const zones = [{ clip: 5, lowNote: 0, highNote: 127, rootNote: 60 }]
    const score = [{ sample: 0, track: 3, eventId: 1, kind: 'noteOn', channel: 0, number: 60, value: 127 }]
    assert.match(await err({ type: 'renderOffline', sampleRate: 48000, startSample: 0, lengthSamples: 4800, format: 'wav', bitDepth: 32, dither: 'none', seed: 1, instruments: { tracks: [{ id: 'smp', track: 3, sampler: { zones } }], score } } as never), /cannot render offline/)

    await ok({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    const prepared = await ok({ type: 'instrumentPrepare', tracks: [{ id: 'smp', track: 3, sampler: { zones } }] } as never)
    assert.equal(prepared['state'], 'prepared')
    await ok({ type: 'instrumentActivate' })
    let st = (await ok({ type: 'instrumentStatus' }))['stream'] as Record<string, number>
    assert.equal(st['samples'], 1, 'the zone registered one streamed sample')
    assert.equal(st['budgetBytes'], 8 * 1024 * 1024)

    const clock = Number((await ok({ type: 'midiStatus' }))['clock'])
    await ok({ type: 'midiBatch', events: [{ sample: clock, track: 3, eventId: 10, kind: 'noteOn', channel: 0, number: 60, value: 127 }] } as never)
    // the voice reads the head, then its prefetch asks for the next blocks; answered blocks must arrive before the voice needs them
    for (let done = 0; done < frames + STREAM_BLOCK_FRAMES; done += 1024) {
      await ok({ type: 'advanceNull', frames: 1024 })
      await sleep(5)
    }
    for (let i = 0; i < 100 && ((await ok({ type: 'instrumentStatus' }))['stream'] as Record<string, number>)['inFlight']! > 0; i++) await sleep(10)
    st = (await ok({ type: 'instrumentStatus' }))['stream'] as Record<string, number>
    assert.ok(asks.length >= 11, `every block after the head was asked for (${asks.length})`)
    assert.ok(asks.every((a) => a.handle === 5 && a.frame % STREAM_BLOCK_FRAMES === 0 && a.frame >= STREAM_BLOCK_FRAMES && a.frames === STREAM_BLOCK_FRAMES), 'asks are block aligned, past the head')
    assert.equal(new Set(asks.map((a) => a.frame)).size, asks.length, 'no block is asked twice while it stays resident')
    assert.ok(st['loadedBlocks']! >= 11, `answers were loaded (${st['loadedBlocks']})`)
    assert.equal(st['readFailures'], 0)
    assert.equal(st['inFlight'], 0)

    // unloading forgets the stream; a late answer for it is ignored without breaking the pipe
    answer = false
    await ok({ type: 'instrumentRetire' })
    await ok({ type: 'unloadClip', handle: 5 })
    assert.equal(svc.sendBinary(encodeClipChunk(5, STREAM_BLOCK_FRAMES * 3, pcm(STREAM_BLOCK_FRAMES, 0.25), CHUNK_FLAG_STREAM_ANSWER)), true)
    st = (await ok({ type: 'instrumentStatus' }))['stream'] as Record<string, number>
    assert.equal(st['samples'], 0)
    assert.match(await err({ type: 'streamBudget', bytes: 16 * 1024 * 1024 }), /fixed once streaming started/)
  } finally {
    await svc.stop()
  }
})

// Main side: SamplerStreamer decodes into its cache file (fake decoder here) and answers the real service's asks from the file.
test('SamplerStreamer feeds a real service: head announced, every ask answered from the cache file, no read failures', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-sstream-real-'))
  const src = path.join(tmp, 'src.wav')
  fs.writeFileSync(src, 'x')
  const frames = STREAM_BLOCK_FRAMES * 12
  const decode = (async function* () {
    for (let off = 0; off < frames; off += 8192) yield { offsetFrames: off, frames: 8192, samples: pcm(8192, 0.25) }
    return frames
  }) as unknown as typeof decodeToStereo
  const streamer = new SamplerStreamer({ service: svc, bin: 'ffmpeg', root: path.join(tmp, 'root'), decode, headFrames: STREAM_BLOCK_FRAMES, budgetBytes: () => 8 * 1024 * 1024 })
  const ok = async (r: Parameters<AudioService['request']>[0]) => {
    const reply = await svc.request(r)
    assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
    return reply.ok ? reply.result : {}
  }
  try {
    assert.equal(await svc.ensureStarted(), true)
    assert.equal(streamer.wants(frames), false, 'below the default threshold')
    const loaded = await streamer.load({ handle: 9, ref: src, input: async () => ({ path: src }), sampleRate: 48000, sourceChannels: 2, frames })
    assert.deepEqual(loaded, { ok: true, frames })
    await ok({ type: 'setGraph', graph: { master: 1, tracks: [{ id: 'smp', gain: 1, pan: 0, clips: [] }] } })
    await ok({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    await ok({ type: 'instrumentPrepare', tracks: [{ id: 'smp', track: 3, sampler: { zones: [{ clip: 9, lowNote: 0, highNote: 127, rootNote: 60 }] } }] } as never)
    await ok({ type: 'instrumentActivate' })
    const clock = Number((await ok({ type: 'midiStatus' }))['clock'])
    await ok({ type: 'midiBatch', events: [{ sample: clock, track: 3, eventId: 10, kind: 'noteOn', channel: 0, number: 60, value: 127 }] } as never)
    for (let done = 0; done < frames + STREAM_BLOCK_FRAMES; done += 1024) {
      await ok({ type: 'advanceNull', frames: 1024 })
      await sleep(5)
    }
    for (let i = 0; i < 100 && ((await ok({ type: 'instrumentStatus' }))['stream'] as Record<string, number>)['inFlight']! > 0; i++) await sleep(10)
    const st = (await ok({ type: 'instrumentStatus' }))['stream'] as Record<string, number>
    assert.ok(st['loadedBlocks']! >= 11, `answers were loaded (${st['loadedBlocks']})`)
    assert.equal(st['readFailures'], 0)
    await ok({ type: 'instrumentRetire' })
    await streamer.unload(9)
    assert.equal(((await ok({ type: 'instrumentStatus' }))['stream'] as Record<string, number>)['samples'], 0)
  } finally {
    await streamer.dispose()
    await svc.stop()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
