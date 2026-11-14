// FEATURE-convolution-reverb-user-ir cp2: user impulse responses stream through the clip pump (handles, never paths) and reach
// the graph as the protocol 28 `ir` field; refusals (too long, 3 / more than 4 channels, unreadable) keep the built-in IR.
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import test from 'node:test'
import { AudioEngineSession } from '../src/main/audioEngine'
import { pickChannels, type DecodeInput, type DecodeOptions } from '../src/main/audioDecode'
import { ClipPump, PlaybackSession, type MediaResolver } from '../src/main/audioPump'
import type { AudioService } from '../src/main/audioService'
import { validateGraphDescription } from '../src/shared/audioGraph'
import { CONV_USER_IR_PROTOCOL, requiredVersion, validateRequest, type AudioEvent, type AudioReply } from '../src/shared/audioProtocol'
import { decodeClipChunk } from '../src/shared/audioStream'
import type { MusicInsert } from '../src/shared/audioInserts'
import type { MusicSection } from '../src/shared/music/model'
import type { MusicSource } from '../src/shared/music/sources'
import { starterMusicSection } from '../src/shared/music/starter'

class FakeService {
  status = 'ready'
  protocolVersion = 28
  requests: Record<string, unknown>[] = []
  private ev: ((e: AudioEvent) => void)[] = []
  addEventListener(fn: (e: AudioEvent) => void): void { this.ev.push(fn) }
  addReadyListener(): void { /* no restarts here */ }
  ensureStarted(): Promise<boolean> { return Promise.resolve(true) }
  async request(r: Record<string, unknown>): Promise<AudioReply> {
    this.requests.push(r)
    return { type: 'reply', id: 1, ok: true, result: {} }
  }
  sendBinary(p: Uint8Array): boolean {
    const c = decodeClipChunk(p)
    if (!c.ok) return false
    setImmediate(() => { for (const f of this.ev) f({ type: 'event', name: 'clipAck', data: { handle: c.value.handle, offset: c.value.offsetFrames, frames: c.value.frames, ok: true } }) })
    return true
  }
}

/** Decoder stand-in: records what it was asked to decode and yields `frames` of stereo silence. */
function fakeDecode(seen: { input: DecodeInput; pick?: [number, number] }[]) {
  return async function* (o: DecodeOptions): AsyncGenerator<{ offsetFrames: number; samples: Float32Array }, number, void> {
    seen.push({ input: o.input, ...(o.pick ? { pick: o.pick } : {}) })
    yield { offsetFrames: 0, samples: new Float32Array(2 * 480) }
    return 480
  }
}

const src = (id: string, channels: number, duration = 1): MusicSource => ({ id, ref: `ref-${id}`, name: `${id}.wav`, duration, channels, sampleRate: 48000 })
const conv = (id: string, ir?: string): MusicInsert => ({ id, type: 'convReverb', bypass: false, mix: 0.3, params: [1, 0, 100, 100, 0, 0, 0, ir ? 1 : 0], ...(ir ? { ir: { source: ir } } : {}) })

function sectionWith(inserts: MusicInsert[], sources: MusicSource[], master: MusicInsert[] = []): MusicSection {
  const s = starterMusicSection()
  s.tracks[0]!.inserts = inserts
  s.master.inserts = master
  s.sources = sources
  return s
}

function setup(resolver: MediaResolver) {
  const svc = new FakeService()
  const service = svc as unknown as AudioService
  const seen: { input: DecodeInput; pick?: [number, number] }[] = []
  const pump = new ClipPump(service, { bin: 'ffmpeg-not-used', decode: fakeDecode(seen) as never })
  const session = new PlaybackSession(service, new AudioEngineSession(service), pump, resolver)
  // The graph the service now plays (a chain-only change after the clip loaded goes out as setInsert, not a new setGraph).
  const lastGraph = () => session.engine.state.graph as unknown as { tracks: { inserts?: { kind: number; ir?: unknown }[] }[]; masterInserts?: { ir?: unknown }[] }
  return { svc, seen, session, lastGraph }
}

const okMedia = (channels: number, frames = 48000, input: DecodeInput = { path: 'C:\\irs\\x.wav' }): MediaResolver => async () => ({ ok: true, input: async () => input, sourceChannels: channels, frames })

test('a stereo user IR loads once as a clip; the graph carries ir { clip, channels } (protocol 28); the built-in source loads nothing', async () => {
  const { svc, seen, session, lastGraph } = setup(okMedia(2))
  const s = sectionWith([conv('c1', 'irA')], [src('irA', 2), src('irB', 2)], [{ ...conv('m1'), ir: { source: 'irB' } }])
  const r = await session.sync(s, { irA: 'C:\\irs\\a.wav', irB: 'C:\\irs\\b.wav' })
  assert.ok(r.ok, r.error ?? '')
  assert.equal(seen.length, 1, 'only the insert that plays its own file loads it')
  const loads = svc.requests.filter((q) => q['type'] === 'loadClip')
  assert.equal(loads.length, 1)
  const g = lastGraph()
  assert.ok(validateGraphDescription(g).ok)
  const ins = g.tracks.flatMap((t) => t.inserts ?? []).find((x) => x.kind === 14)!
  assert.deepEqual(ins.ir, { clip: loads[0]!['handle'], channels: 2 })
  assert.equal(g.masterInserts?.[0]?.ir, undefined)
  assert.equal(requiredVersion('setGraph', { type: 'setGraph', graph: g }), CONV_USER_IR_PROTOCOL)
  const sent = svc.requests.filter((q) => q['type'] === 'setInsert').at(-1)!
  assert.deepEqual(sent['ir'], { clip: loads[0]!['handle'], channels: 2 }, 'the insert-only update carries the ir field')
  // switching the insert back to the built-in IR frees the clip
  await session.sync(sectionWith([conv('c1')], [src('irA', 2)]), {})
  assert.ok(svc.requests.some((q) => q['type'] === 'unloadClip' && q['handle'] === loads[0]!['handle']))
})

test('a 4-channel true-stereo IR streams as two picked stereo clips (0/1 and 2/3); a mono IR as one', async () => {
  const { seen, session, lastGraph } = setup(okMedia(4))
  const r = await session.sync(sectionWith([conv('c1', 'ts')], [src('ts', 4)]), { ts: 'C:\\irs\\ts.wav' })
  assert.ok(r.ok, r.error ?? '')
  assert.deepEqual(seen.map((x) => x.pick), [[0, 1], [2, 3]])
  const ir = lastGraph().tracks.flatMap((t) => t.inserts ?? []).find((x) => x.kind === 14)!.ir as { clip: number; clip2: number; channels: number }
  assert.equal(ir.channels, 4)
  assert.ok(ir.clip > 0 && ir.clip2 > 0 && ir.clip !== ir.clip2)
  const mono = setup(okMedia(1))
  await mono.session.sync(sectionWith([conv('c1', 'm')], [src('m', 1)]), { m: 'C:\\irs\\m.wav' })
  assert.deepEqual(mono.seen.map((x) => x.pick), [undefined])
  assert.deepEqual(mono.lastGraph().tracks.flatMap((t) => t.inserts ?? []).find((x) => x.kind === 14)!.ir, { clip: 1, channels: 1 })
})

test('refusals at load time: longer than 12 s, 3 channels, more than 4, unreadable, zero length; nothing streams, built-in plays', async () => {
  const cases: [MediaResolver, RegExp][] = [
    [okMedia(2, 48000 * 13), /at most 12 seconds/],
    [okMedia(3), /3 channels/],
    [okMedia(6), /6 channels/],
    [okMedia(2, 0), /no audio/],
    [async () => ({ ok: false, error: 'The file could not be read.' }), /could not be read/]
  ]
  for (const [resolver, why] of cases) {
    const { svc, seen, session, lastGraph } = setup(resolver)
    // the stored entry looks fine (stale or edited): the file itself decides
    const r = await session.sync(sectionWith([conv('c1', 'irA')], [src('irA', 2)]), { irA: 'C:\\irs\\a.wav' })
    assert.ok(r.ok)
    assert.equal(r.failed.length, 1)
    assert.equal(r.failed[0]!.key, 'irA')
    assert.match(r.failed[0]!.error, why)
    assert.equal(seen.length, 0, 'nothing decoded')
    assert.equal(svc.requests.filter((q) => q['type'] === 'loadClip').length, 0)
    assert.equal(lastGraph().tracks.flatMap((t) => t.inserts ?? []).find((x) => x.kind === 14)!.ir, undefined)
  }
  // a stored entry already refused (3 channels) is not even resolved; a missing reference is reported missing
  const { seen, session } = setup(okMedia(2))
  const r = await session.sync(sectionWith([conv('c1', 'bad'), conv('c2', 'gone')], [src('bad', 3), src('gone', 2)]), {})
  assert.deepEqual(r.missing, ['gone'])
  assert.equal(seen.length, 0)
})

test('protected project: the IR reaches the decoder as the in-memory decrypting stream (no path, nothing staged)', async () => {
  const stream = Readable.from([Buffer.from('decrypted bytes stay in memory')])
  const { seen, session } = setup(okMedia(2, 48000, { stream }))
  const r = await session.sync(sectionWith([conv('c1', 'p1')], [{ ...src('p1', 2), ref: 'mmaudio:abc' }]), { p1: 'mmaudio:abc' })
  assert.ok(r.ok, r.error ?? '')
  assert.equal(seen.length, 1)
  assert.ok('stream' in seen[0]!.input && seen[0]!.input.stream === stream, 'the resolver stream is decoded directly')
  assert.ok(!('path' in seen[0]!.input))
})

test('wire checks: ir only on a convolution reverb, clip2 only and always for 4 channels; pickChannels takes channels unmixed', () => {
  const base = { type: 'setInsert', id: 1, track: 't', pos: 0, kind: 14, bypass: false, mix: 1, params: [] }
  assert.ok(validateRequest({ ...base, ir: { clip: 3, channels: 2 } }).ok)
  assert.ok(validateRequest({ ...base, ir: { clip: 3, clip2: 4, channels: 4 } }).ok)
  for (const ir of [{ clip: 3, channels: 3 }, { clip: 3, channels: 4 }, { clip: 3, clip2: 4, channels: 2 }, { clip: 0, channels: 1 }, { clip: 3, channels: 2, path: 'x' }]) {
    assert.ok(!validateRequest({ ...base, ir }).ok, JSON.stringify(ir))
  }
  assert.ok(!validateRequest({ ...base, kind: 6, ir: { clip: 3, channels: 2 } }).ok)
  assert.equal(requiredVersion('setInsert', { ...base, ir: { clip: 3, channels: 2 } }), CONV_USER_IR_PROTOCOL)
  const four = Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual([...pickChannels(four, 4, [2, 3])], [3, 4, 7, 8])
  assert.deepEqual([...pickChannels(four, 4, [0, 1])], [1, 2, 5, 6])
})
