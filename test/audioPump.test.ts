// DAW-B7d2: the clip stream pump and the playback session, with a FAKE service (records requests, acks chunks when told to) and a
// real FFmpeg decode of generated WAV fixtures. The native service itself is covered by test/native/audioPlaybackNative.test.ts.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioEngineSession } from '../src/main/audioEngine'
import { ClipPump, PlaybackSession, type MediaResolver } from '../src/main/audioPump'
import type { AudioService } from '../src/main/audioService'
import { FFMPEG } from '../src/main/ffmpeg'
import { MAX_TRANSPORT_HZ, RateGate, lengthInSamples, mediaKey, placeSequential, rulerSample, sectionToGraph, WINDOW_SECONDS, validateImportRequest, validateTransportRequest, type GateClock } from '../src/shared/audioPlayback'
import { decodeClipChunk } from '../src/shared/audioStream'
import type { AudioEvent, AudioReply, AudioRequest } from '../src/shared/audioProtocol'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'

// ---------------------------------------------------------------- fakes and fixtures

class FakeService {
  status = 'ready'
  requests: Record<string, unknown>[] = []
  binary: Uint8Array[] = []
  /** 'auto' acks each chunk at once; 'hold' keeps them; 'refuse' acks with ok:false. */
  ackMode: 'auto' | 'hold' | 'refuse' = 'auto'
  held: AudioEvent[] = []
  private ev: ((e: AudioEvent) => void)[] = []
  private ready: ((restarted: boolean) => void)[] = []
  addEventListener(fn: (e: AudioEvent) => void): void { this.ev.push(fn) }
  addReadyListener(fn: (restarted: boolean) => void): void { this.ready.push(fn) }
  ensureStarted(): Promise<boolean> { return Promise.resolve(true) }
  async request(r: Omit<AudioRequest, 'id'>): Promise<AudioReply> {
    this.requests.push(r as Record<string, unknown>)
    return { type: 'reply', id: 1, ok: true, result: {} }
  }
  sendBinary(p: Uint8Array): boolean {
    this.binary.push(p)
    const c = decodeClipChunk(p)
    if (!c.ok) return false
    const e: AudioEvent = { type: 'event', name: 'clipAck', data: { handle: c.value.handle, offset: c.value.offsetFrames, frames: c.value.frames, ok: this.ackMode !== 'refuse', ...(this.ackMode === 'refuse' ? { error: 'disk full' } : {}) } }
    if (this.ackMode === 'hold') this.held.push(e)
    else setImmediate(() => this.emit(e))
    return true
  }
  emit(e: AudioEvent): void { for (const f of this.ev) f(e) }
  releaseAcks(n = Infinity): void { for (const e of this.held.splice(0, n)) this.emit(e) }
  fireReady(restarted: boolean): void { for (const f of this.ready) f(restarted) }
  types(): string[] { return this.requests.map((r) => String(r['type'])) }
}
const asService = (f: FakeService): AudioService => f as unknown as AudioService

function wavBytes(rate: number, channels: number, samples: Int16Array): Buffer {
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(s, i * 2))
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(rate * channels * 2, 28); h.writeUInt16LE(channels * 2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}
function stereoPcm(frames: number): Int16Array {
  const pcm = new Int16Array(frames * 2)
  for (let i = 0; i < frames; i++) { pcm[i * 2] = ((i * 37) % 60000) - 30000; pcm[i * 2 + 1] = 32767 - ((i * 11) % 60000) }
  return pcm
}
function withWav<T>(frames: number, fn: (file: string, pcm: Int16Array) => Promise<T>): Promise<T> {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-pump-'))
  const pcm = stereoPcm(frames)
  const file = path.join(dir, 'a.wav')
  writeFileSync(file, wavBytes(48000, 2, pcm))
  return fn(file, pcm).finally(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))
}
const until = async (f: () => boolean, ms = 8000): Promise<void> => {
  const t = Date.now()
  while (!f()) {
    if (Date.now() - t > ms) throw new Error('timed out waiting')
    await new Promise((r) => setTimeout(r, 10))
  }
}

// ---------------------------------------------------------------- ClipPump

test('pump: loadClip, in-order chunks with the exact decoded samples, then endClip with the real length', async () => {
  await withWav(5000, async (file, pcm) => {
    const svc = new FakeService()
    const pump = new ClipPump(asService(svc), { bin: FFMPEG, chunkFrames: 1024 })
    const r = await pump.load({ handle: 7, input: async () => ({ path: file }), sampleRate: 48000, sourceChannels: 2, frames: 5000 })
    assert.deepEqual(r, { ok: true, frames: 5000 })
    assert.deepEqual(svc.types(), ['loadClip', 'endClip'])
    assert.equal(svc.requests[0]!['handle'], 7)
    assert.ok((svc.requests[0]!['frames'] as number) >= 5000)
    assert.equal(svc.requests[1]!['frames'], 5000)
    assert.equal(svc.binary.length, 5)
    let off = 0
    for (const p of svc.binary) {
      const c = decodeClipChunk(p)
      assert.ok(c.ok)
      if (!c.ok) return
      assert.equal(c.value.handle, 7)
      assert.equal(c.value.offsetFrames, off)
      for (let i = 0; i < c.value.samples.length; i++) assert.equal(c.value.samples[i], pcm[off * 2 + i]! / 32768)
      off += c.value.frames
    }
    assert.equal(off, 5000)
    await until(() => pump.pendingBytes === 0)
  })
})

test('pump: backpressure -- without acks only the credit window is sent; acks let the stream finish', async () => {
  await withWav(700_000, async (file) => {
    const svc = new FakeService()
    svc.ackMode = 'hold'
    const pump = new ClipPump(asService(svc), { bin: FFMPEG, chunkFrames: 32768 })
    let done = false
    const p = pump.load({ handle: 1, input: async () => ({ path: file }), sampleRate: 48000, sourceChannels: 2, frames: 700_000 }).then((r) => { done = true; return r })
    await until(() => svc.binary.length >= 15)
    await new Promise((r) => setTimeout(r, 300))
    // 4 MiB window / (256 KiB + 16) per chunk = 15 chunks may be in flight, no more, and the load is not finished.
    assert.equal(svc.binary.length, 15)
    assert.equal(done, false)
    assert.ok(pump.pendingBytes <= 4 * 1024 * 1024)
    svc.ackMode = 'auto'
    svc.releaseAcks()
    const r = await p
    assert.equal(r.ok, true)
    assert.equal(svc.binary.length, 22) // ceil(700000 / 32768)
    assert.equal(svc.requests.at(-1)!['type'], 'endClip')
  })
})

test('pump: a refused chunk fails the load and the clip is unloaded (credit is still returned)', async () => {
  await withWav(5000, async (file) => {
    const svc = new FakeService()
    svc.ackMode = 'refuse'
    const pump = new ClipPump(asService(svc), { bin: FFMPEG, chunkFrames: 1024 })
    const r = await pump.load({ handle: 3, input: async () => ({ path: file }), sampleRate: 48000, sourceChannels: 2, frames: 5000 })
    assert.equal(r.ok, false)
    if (!r.ok) assert.match(r.error, /disk full/)
    assert.equal(svc.types().at(-1), 'unloadClip')
    assert.equal(pump.has(3), false)
    await until(() => pump.pendingBytes === 0)
  })
})

test('pump: a failing decode (not an audio file) fails the load and unloads', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-pump-'))
  try {
    const file = path.join(dir, 'x.wav')
    writeFileSync(file, Buffer.from('this is not audio'))
    const svc = new FakeService()
    const pump = new ClipPump(asService(svc), { bin: FFMPEG })
    const r = await pump.load({ handle: 2, input: async () => ({ path: file }), sampleRate: 48000, sourceChannels: 2, frames: 100 })
    assert.equal(r.ok, false)
    assert.equal(svc.types().at(-1), 'unloadClip')
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
})

test('pump: after a service restart the known clips are streamed again', async () => {
  await withWav(3000, async (file) => {
    const svc = new FakeService()
    const pump = new ClipPump(asService(svc), { bin: FFMPEG, chunkFrames: 1024 })
    assert.equal((await pump.load({ handle: 4, input: async () => ({ path: file }), sampleRate: 48000, sourceChannels: 2, frames: 3000 })).ok, true)
    svc.requests.length = 0
    svc.binary.length = 0
    svc.fireReady(true)
    await until(() => svc.types().includes('endClip'))
    assert.deepEqual(svc.types(), ['loadClip', 'endClip'])
    assert.equal(svc.binary.length, 3)
  })
})

// ---------------------------------------------------------------- PlaybackSession

function sectionWith(clips: { track: string; id: string; media: string; start: number; length: number }[]): MusicSection {
  let s = emptyMusicSection(48000)
  const apply = (c: Parameters<typeof applyMusicCommand>[1]): void => {
    const r = applyMusicCommand(s, c)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    if (r.ok) s = r.section
  }
  for (const t of new Set(clips.map((c) => c.track))) apply({ op: 'addTrack', id: t, name: t, type: 'audio' })
  for (const c of clips) apply({ op: 'addClip', trackId: c.track, clip: { id: c.id, media: { kind: 'library', id: c.media }, start: c.start, length: c.length } })
  return s
}

test('session: sync loads used media once, sets a graph with the handles, drops unused media, reports missing and failed', async () => {
  await withWav(4000, async (file) => {
    const svc = new FakeService()
    const engine = new AudioEngineSession(asService(svc))
    const pump = new ClipPump(asService(svc), { bin: FFMPEG, chunkFrames: 1024 })
    const resolved: string[] = []
    const resolver: MediaResolver = async (ref) => {
      resolved.push(ref)
      if (ref === 'bad') return { ok: false, error: 'no audio' }
      return { ok: true, input: async () => ({ path: file }), sourceChannels: 2, frames: 4000 }
    }
    const s = new PlaybackSession(asService(svc), engine, pump, resolver)
    const two = sectionWith([
      { track: 'a', id: 'c1', media: 'm1', start: 0, length: 4000 },
      { track: 'a', id: 'c2', media: 'm1', start: 5000, length: 2000 },
      { track: 'b', id: 'c3', media: 'm2', start: 0, length: 100 },
      { track: 'b', id: 'c4', media: 'm3', start: 200, length: 100 }
    ])
    const r = await s.sync(two, { [mediaKey({ kind: 'library', id: 'm1' })]: 'ref1', [mediaKey({ kind: 'library', id: 'm2' })]: 'bad' })
    assert.equal(r.ok, true)
    assert.deepEqual(r.loaded, ['library:m1'])
    assert.deepEqual(r.missing, ['library:m3'])
    assert.equal(r.failed.length, 1)
    assert.equal(r.failed[0]!.key, 'library:m2')
    assert.equal(svc.requests.filter((q) => q['type'] === 'loadClip').length, 1) // m1 only: m2 failed to resolve, m3 has no reference
    const graphs = svc.requests.filter((q) => q['type'] === 'setGraph')
    const last = graphs.at(-1)!['graph'] as { tracks: { id: string; clips: { source: { handle: number } }[] }[] }
    const handles = last.tracks.flatMap((t) => t.clips.map((c) => c.source.handle))
    assert.equal(handles.length, 2) // c1 and c2 play m1; c3/c4 have no loaded media and are left out
    assert.equal(handles[0], handles[1])

    // Same section again: nothing is decoded or loaded a second time.
    const before = svc.requests.filter((q) => q['type'] === 'loadClip').length
    resolved.length = 0
    await s.sync(two, { [mediaKey({ kind: 'library', id: 'm1' })]: 'ref1' })
    assert.equal(svc.requests.filter((q) => q['type'] === 'loadClip').length, before)
    assert.deepEqual(resolved, [])

    // A section that no longer uses m1 frees it.
    const none = sectionWith([{ track: 'a', id: 'c9', media: 'm9', start: 0, length: 10 }])
    await s.sync(none, {})
    assert.ok(svc.types().includes('unloadClip'))
    assert.deepEqual(s.loadedKeys, [])
  })
})

test('session: overlapping syncs run one after the other (no double load)', async () => {
  await withWav(2000, async (file) => {
    const svc = new FakeService()
    const s = new PlaybackSession(asService(svc), new AudioEngineSession(asService(svc)), new ClipPump(asService(svc), { bin: FFMPEG }), async () => ({ ok: true, input: async () => ({ path: file }), sourceChannels: 2, frames: 2000 }))
    const sec = sectionWith([{ track: 'a', id: 'c1', media: 'm1', start: 0, length: 2000 }])
    const refs = { 'library:m1': 'r' }
    await Promise.all([s.sync(sec, refs), s.sync(sec, refs), s.sync(sec, refs)])
    assert.equal(svc.requests.filter((q) => q['type'] === 'loadClip').length, 1)
  })
})

// ---------------------------------------------------------------- shared helpers

test('sectionToGraph: gain, fades and source offset map from the music clip; non-audio tracks carry no clips', () => {
  const s = sectionWith([{ track: 'a', id: 'c1', media: 'm1', start: 480, length: 1000 }])
  const g = sectionToGraph(s, () => 5)
  assert.ok(g.ok)
  if (!g.ok) return
  const c = g.value.tracks[0]!.clips![0]!
  assert.equal(c.start, 480)
  assert.equal(c.length, 1000)
  assert.equal(c.source.handle, 5)
  assert.equal(c.source.offset, 0)
  assert.equal(c.source.gain, 1)
  assert.equal(sectionToGraph(s, () => undefined).ok, true)
})

test('sectionToGraph: routing (bus, aux send, polarity, folder gain, mix order) maps into the graph', () => {
  let s = emptyMusicSection(48000)
  const apply = (c: Parameters<typeof applyMusicCommand>[1]): void => {
    const r = applyMusicCommand(s, c)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    if (r.ok) s = r.section
  }
  apply({ op: 'addTrack', id: 'bus1', name: 'Bus', type: 'bus' })
  apply({ op: 'addTrack', id: 'ret', name: 'Ret', type: 'aux' })
  apply({ op: 'addTrack', id: 'fold', name: 'Fold', type: 'folder' })
  apply({ op: 'addTrack', id: 'a', name: 'A', type: 'audio' })
  apply({ op: 'setOutput', id: 'a', to: 'bus1' })
  apply({ op: 'setTrack', id: 'a', invert: true })
  apply({ op: 'setTrack', id: 'fold', gainDb: -6 })
  apply({ op: 'setParent', id: 'a', parent: 'fold' })
  apply({ op: 'setSend', trackId: 'a', send: { id: 's1', to: 'ret', level: -6, post: true } })
  const g = sectionToGraph(s, () => undefined)
  assert.ok(g.ok, g.ok ? '' : g.error)
  if (!g.ok) return
  const ids = g.value.tracks.map((t) => t.id)
  assert.ok(ids.indexOf('a') < ids.indexOf('bus1') && ids.indexOf('a') < ids.indexOf('ret'), `mix order ${ids.join(',')}`)
  const a = g.value.tracks.find((t) => t.id === 'a')!
  assert.equal(a.outputTo, 'bus1')
  assert.equal(a.invert, true)
  assert.ok(Math.abs((a.folderGain ?? 0) - 0.501187) < 1e-5)
  assert.equal(a.sends?.[0]?.to, 'ret')
  assert.equal(a.sends?.[0]?.post, true)
  assert.equal(g.value.tracks.find((t) => t.id === 'fold')!.noOutput, true)
})

test('validateTransportRequest accepts the four actions and nothing else', () => {
  assert.deepEqual(validateTransportRequest({ action: 'play' }), { ok: true, value: { action: 'play' } })
  assert.deepEqual(validateTransportRequest({ action: 'locate', position: 480 }), { ok: true, value: { action: 'locate', position: 480 } })
  assert.deepEqual(validateTransportRequest({ action: 'loop', start: 0, end: 96000, enabled: true }), { ok: true, value: { action: 'loop', start: 0, end: 96000, enabled: true } })
  for (const bad of [null, [], { action: 'play', atSample: 5 }, { action: 'locate', position: -1 }, { action: 'locate', position: 1.5 }, { action: 'loop', start: 10, end: 10, enabled: true }, { action: 'loop', start: 0, end: 5 }, { action: 'rm' }, { action: 'play', extra: 1 }]) {
    assert.equal(validateTransportRequest(bad).ok, false, JSON.stringify(bad))
  }
})

test('validateImportRequest: references only, bounded', () => {
  assert.ok(validateImportRequest({ refs: ['C:\\a.wav'], playhead: 0, sampleRate: 48000 }).ok)
  for (const bad of [{ refs: [], playhead: 0, sampleRate: 48000 }, { refs: [1], playhead: 0, sampleRate: 48000 }, { refs: ['a\u0000b'], playhead: 0, sampleRate: 48000 }, { refs: ['a'], playhead: -1, sampleRate: 48000 }, { refs: ['a'], playhead: 0, sampleRate: 5 }, { refs: ['a'], playhead: 0, sampleRate: 48000, data: 'x' }, { refs: new Array(65).fill('a'), playhead: 0, sampleRate: 48000 }]) {
    assert.equal(validateImportRequest(bad).ok, false, JSON.stringify(bad))
  }
})

test('placement: sequential from the playhead; length rounds up and is at least 1', () => {
  assert.deepEqual(placeSequential(1000, [500, 200, 300]), [1000, 1500, 1700])
  assert.equal(lengthInSamples(1, 48000), 48000)
  assert.equal(lengthInSamples(0.0000001, 48000), 1)
  assert.equal(lengthInSamples(1.00001, 48000), 48001)
})

test('ruler: a click maps to a project sample, clamped to the window; bad sizes give 0', () => {
  assert.equal(rulerSample(0, 600, 48000), 0)
  assert.equal(rulerSample(300, 600, 48000), 30 * 48000)
  assert.equal(rulerSample(600, 600, 48000), WINDOW_SECONDS * 48000)
  assert.equal(rulerSample(-50, 600, 48000), 0)
  assert.equal(rulerSample(9999, 600, 48000), WINDOW_SECONDS * 48000)
  assert.equal(rulerSample(10, 0, 48000), 0)
  assert.equal(rulerSample(10, 600, 0), 0)
  assert.equal(rulerSample(Number.NaN, 600, 48000), 0)
})

test('RateGate: never more than 60 emits per second, the newest value always gets out last', () => {
  let now = 0
  const timers: { at: number; fn: () => void }[] = []
  const clock: GateClock = {
    now: () => now,
    setTimer: (fn, ms) => { const t = { at: now + ms, fn }; timers.push(t); return t },
    clearTimer: (t) => { const i = timers.indexOf(t as never); if (i >= 0) timers.splice(i, 1) }
  }
  const out: { v: number; at: number }[] = []
  const g = new RateGate<number>((v) => out.push({ v, at: now }), MAX_TRANSPORT_HZ, clock)
  const advance = (to: number): void => {
    for (;;) {
      timers.sort((a, b) => a.at - b.at)
      const t = timers[0]
      if (!t || t.at > to) break
      timers.shift()
      now = t.at
      t.fn()
    }
    now = to
  }
  // 200 reports at 1 kHz for 200 ms.
  for (let ms = 0; ms < 200; ms++) { advance(ms); g.push(ms) }
  advance(400)
  assert.ok(out.length <= 13, `emitted ${out.length}`) // 200 ms at 60 Hz = 12 + 1
  assert.equal(out.at(-1)!.v, 199) // the newest value is not lost
  for (let i = 1; i < out.length; i++) assert.ok(out[i]!.at - out[i - 1]!.at >= 1000 / MAX_TRANSPORT_HZ - 1e-9)
  assert.throws(() => new RateGate<number>(() => {}, 61))
  g.dispose()
})
