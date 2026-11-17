import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { TempoMap } from '../src/shared/music/timebase'
import { captureRetrospectiveMidi } from '../src/shared/music/retrospectiveMidi'
import { RETRO_READ_PAGE, RetroMidiFeed, parseRetroRead, retroOutputSample, validRetroBytes, type RetroRequester, type RetroWirePacket } from '../src/shared/music/retrospectiveMidiWire'
import { midiInputSample, type MidiClockAnchor } from '../src/shared/midiClock'
import { RETRO_MIDI_PROTOCOL, requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../src/main/audioService'

const SR = 48000
const tempo = () => new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
const anchor = (over: Partial<MidiClockAnchor> = {}): MidiClockAnchor => ({ valid: true, sample: 30_000_000, hostTimeNs: 700e9, sampleRate: SR, outputLatencySamples: 0, nowHostNs: 700e9 + 1e6, ...over })
const at = (hostNs: number, data: number[], seq = 0): RetroWirePacket => ({ seq, data, deviceTimeSeconds: 5, receivedDeviceTimeSeconds: 5, receivedHostNs: hostNs })
const reply = (packets: RetroWirePacket[], over: Record<string, unknown> = {}) => ({ enabled: true, packets, next: packets.length ? packets[packets.length - 1].seq + 1 : 0, end: packets.length ? packets[packets.length - 1].seq + 1 : 0, oldest: 0, skipped: 0, collisions: 0, capacity: 8192, nowHostNs: 1, ...over })

test('protocol 40: retro requests validate and need version 40', () => {
  assert.equal(requiredVersion('midiRetroSet'), RETRO_MIDI_PROTOCOL)
  assert.equal(requiredVersion('midiRetroRead'), 40)
  assert.equal(requiredVersion('midiRetroClear'), 40)
  assert.equal(validateRequest({ type: 'midiRetroSet', id: 1, deviceId: 'in', on: true }).ok, true)
  assert.equal(validateRequest({ type: 'midiRetroRead', id: 1, deviceId: 'in', since: 0 }).ok, true)
  assert.equal(validateRequest({ type: 'midiRetroClear', id: 1, deviceId: 'in' }).ok, true)
  assert.equal(validateRequest({ type: 'midiRetroRead', id: 1, deviceId: 'in', since: -1 }).ok, false)
  assert.equal(validateRequest({ type: 'midiRetroRead', id: 1, deviceId: 'in' }).ok, false)
  assert.equal(validateRequest({ type: 'midiRetroSet', id: 1, deviceId: 'in', on: 1 }).ok, false)
  assert.equal(validateRequest({ type: 'midiRetroClear', id: 1, deviceId: '' }).ok, false)
  assert.equal(validateRequest({ type: 'midiRetroClear', id: 1, deviceId: 'in', path: 'C:/x' }).ok, false)
})

test('reply parser accepts channel-voice packets in order and refuses anything malformed whole', () => {
  const ok = parseRetroRead(reply([at(1, [0x90, 60, 100], 3), at(2, [0xc0, 5], 4)], { oldest: 3 }))
  assert.ok(ok); assert.equal(ok!.packets.length, 2); assert.equal(ok!.next, 5)
  assert.equal(validRetroBytes([0xf0, 1, 0xf7]), false)
  assert.equal(validRetroBytes([0x90, 60]), false)
  assert.equal(validRetroBytes([0xc0, 5, 1]), false)
  assert.equal(validRetroBytes([0x90, 128, 1]), false)
  const bad: unknown[] = [
    null, [], { ...reply([]), enabled: 1 }, { ...reply([]), next: -1 }, { ...reply([]), oldest: 5, end: 4 },
    reply([at(1, [0x90, 60, 100], 4), at(2, [0x90, 61, 100], 3)]), // seq goes backwards
    reply([at(1, [0xf0, 1, 0xf7], 0)]), reply([{ ...at(1, [0x90, 60, 100]), receivedHostNs: -5 }]),
    reply([at(1, [0x90, 60, 100], 9)], { next: 5, end: 10 }), // seq beyond next
    reply(new Array(RETRO_READ_PAGE + 1).fill(0).map((_, i) => at(i, [0x90, 60, 100], i))),
  ]
  for (const b of bad) assert.equal(parseRetroRead(b), null, JSON.stringify(b)?.slice(0, 80))
})

test('history packets are placed like capture packets, up to ten minutes back, never from a stale anchor', () => {
  const a = anchor()
  const recent = at(700e9 - 2e9, [0x90, 60, 100])
  assert.equal(retroOutputSample(recent, a), midiInputSample(recent, a)) // same mapping where both apply
  assert.equal(retroOutputSample(recent, a), 30_000_000 - 2 * SR)
  const fiveMinutes = at(700e9 - 300e9, [0x90, 60, 100])
  assert.equal(midiInputSample(fiveMinutes, a), null) // the take path refuses it ...
  assert.equal(retroOutputSample(fiveMinutes, a), 30_000_000 - 300 * SR) // ... history keeps it
  assert.equal(retroOutputSample(at(700e9 - 611e9, [0x90, 60, 100]), a), null) // older than the history window
  assert.equal(retroOutputSample(recent, anchor({ nowHostNs: 700e9 + 11e9 })), null) // stale anchor
  assert.equal(retroOutputSample(recent, anchor({ valid: false })), null)
  assert.equal(retroOutputSample({ ...recent, deviceTimeSeconds: 100, receivedDeviceTimeSeconds: 5 }, a), null)
  assert.equal(retroOutputSample(at(700e9 - 1e9, [0x90, 60, 100]), anchor({ sample: 10 })), null) // before sample 0
})

/** In-memory stand-in with the native ring's semantics (overwrite-oldest, non-destructive paged reads, clear = floor). */
class FakeNative {
  inputs = new Map<string, { on: boolean; floor: number; packets: RetroWirePacket[] }>()
  calls: string[] = []
  clock: MidiClockAnchor = anchor()
  readonly capacity: number
  constructor(ids: string[], capacity = 8192) { this.capacity = capacity; for (const id of ids) this.inputs.set(id, { on: false, floor: 0, packets: [] }) }
  play(id: string, hostNs: number, data: number[]): void {
    const s = this.inputs.get(id)!
    if (!s.on) return
    s.packets.push({ seq: s.packets.length, data, deviceTimeSeconds: 5, receivedDeviceTimeSeconds: 5, receivedHostNs: hostNs })
  }
  private oldest(s: { floor: number; packets: RetroWirePacket[] }): number { return Math.max(s.floor, s.packets.length - this.capacity, 0) }
  requester: RetroRequester = async (req) => {
    this.calls.push(req.type)
    if (req.type === 'midiClock') return this.clock
    const s = this.inputs.get(req.deviceId)
    if (!s) throw new Error('MIDI input is not selected or has no retained stream')
    if (req.type === 'midiRetroSet') { s.on = req.on; s.floor = s.packets.length }
    if (req.type === 'midiRetroClear') s.floor = s.packets.length
    let packets: RetroWirePacket[] = [], next = this.oldest(s)
    if (req.type === 'midiRetroRead') {
      const from = Math.max(req.since, this.oldest(s))
      packets = s.packets.slice(from, from + RETRO_READ_PAGE); next = from + packets.length
    }
    return { enabled: s.on, packets, next, end: s.packets.length, oldest: this.oldest(s), skipped: 0, collisions: 0, capacity: this.capacity, nowHostNs: this.clock.nowHostNs }
  }
}

const NOW = 700e9
const ms = (n: number) => n * 1e6

test('feed: two inputs merge in time order into the armed track; capture builds the last phrase; reads never consume', async () => {
  const native = new FakeNative(['keys', 'pads'])
  const feed = new RetroMidiFeed(native.requester, SR)
  await feed.setRoutes([{ inputId: 'keys', trackId: 'trk-1' }, { inputId: 'pads', trackId: 'trk-1' }])
  native.play('keys', NOW - ms(9000), [0x90, 40, 90]); native.play('keys', NOW - ms(8800), [0x80, 40, 0]) // an earlier phrase
  native.play('keys', NOW - ms(3000), [0x90, 60, 100])
  native.play('pads', NOW - ms(2900), [0xb0, 64, 127]) // sustain from the second input lands between
  native.play('keys', NOW - ms(2500), [0x80, 60, 0])
  native.play('pads', NOW - ms(2400), [0x90, 64, 80]); native.play('pads', NOW - ms(2000), [0x80, 64, 0])
  const identity = (s: number) => s
  const stats = await feed.poll(identity)
  assert.equal(stats.packets, 7); assert.equal(stats.dropped, 0)
  const ring = feed.rings.ring('trk-1')!
  const samples = ring.snapshot().map(p => p.sample)
  assert.deepEqual(samples, [...samples].sort((x, y) => x - y))
  const result = captureRetrospectiveMidi(ring, tempo(), { clipId: 'clip-1', trackId: 'trk-1', placement: { atSample: 0 } })
  assert.ok(result.ok, result.ok ? '' : result.error)
  if (result.ok) assert.deepEqual(result.take.clip.notes.map(n => n.pitch), [60, 64]) // the earlier phrase (pitch 40) is not in it
  assert.equal((await feed.poll(identity)).packets, 7) // a second poll adds nothing new
  assert.equal(ring.length, 7)
})

test('feed: pages through a full native history, drops unplaceable packets, clear and dispose forget everything', async () => {
  const native = new FakeNative(['keys'], 1024)
  const feed = new RetroMidiFeed(native.requester, SR)
  native.play('keys', NOW - ms(10), [0x90, 1, 1]) // before the history was on: never returned
  await feed.setRoutes([{ inputId: 'keys', trackId: 'trk-1' }])
  for (let i = 0; i < 1500; i++) native.play('keys', NOW - ms(5000) + i * 1000, [0x90, 60, 100])
  const reads = () => native.calls.filter(c => c === 'midiRetroRead').length
  const before = reads()
  const stats = await feed.poll(s => s)
  assert.equal(stats.packets, 1024) // overwrite-oldest: only the newest 1024 survive
  assert.equal(reads() - before, Math.ceil(1024 / RETRO_READ_PAGE) + 0)
  // a timeline map that refuses everything before a locate drops those packets, it never guesses
  native.play('keys', NOW - ms(1), [0x90, 61, 100])
  assert.equal((await feed.poll(() => null)).dropped, 1)
  await feed.clear()
  assert.equal(feed.rings.ring('trk-1')!.length, 0)
  native.play('keys', NOW, [0x90, 62, 100])
  assert.equal((await feed.poll(s => s)).packets, 1025) // only the packet after the clear
  assert.equal(feed.rings.ring('trk-1')!.snapshot()[0].bytes[1], 62)
  await feed.dispose()
  assert.equal(feed.rings.trackCount, 0)
  assert.equal(native.inputs.get('keys')!.on, false)
})

test('feed: routes switch native history on and off; unknown input is refused; malformed reply is counted, not thrown', async () => {
  const native = new FakeNative(['keys', 'pads'])
  const feed = new RetroMidiFeed(native.requester, SR)
  await feed.setRoutes([{ inputId: 'keys', trackId: 'trk-1' }, { inputId: 'pads', trackId: 'trk-2' }])
  assert.equal(native.inputs.get('pads')!.on, true)
  await feed.setRoutes([{ inputId: 'keys', trackId: 'trk-1' }])
  assert.equal(native.inputs.get('pads')!.on, false)
  assert.equal(feed.rings.ring('trk-2'), undefined)
  await assert.rejects(feed.setRoutes([{ inputId: 'missing', trackId: 'trk-1' }]))
  const broken = new RetroMidiFeed(async (req) => req.type === 'midiRetroRead' ? { enabled: true } : native.requester(req), SR)
  await broken.setRoutes([{ inputId: 'keys', trackId: 'trk-1' }])
  assert.equal((await broken.poll(s => s)).lost, 1)
})

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
test('real service: history of the test input is read without consuming, cleared, and turned off; capture builds a clip', { skip: opts ? false : 'native binary not built (npm run build:native)', timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  const call: RetroRequester = async (req) => { const r = await svc.request(req as Parameters<AudioService['request']>[0]); if (!r.ok) throw new Error(r.error); return r.result }
  const inject = (messages: number[][]) => call({ type: 'midiInputInject', deviceId: 'mm-test-midi-input', messages } as never)
  try {
    assert.ok(await svc.ensureStarted())
    assert.ok(svc.protocolVersion >= RETRO_MIDI_PROTOCOL)
    await call({ type: 'openNullDevice', sampleRate: SR, bufferFrames: 256, manual: false } as never)
    await new Promise(r => setTimeout(r, 30))
    await call({ type: 'midiInputSelect', ids: ['mm-test-midi-input'] } as never)
    await inject([[0x90, 50, 90]]) // history off: not remembered
    const off = parseRetroRead(await call({ type: 'midiRetroRead', deviceId: 'mm-test-midi-input', since: 0 }))
    assert.ok(off); assert.equal(off!.enabled, false); assert.equal(off!.packets.length, 0)
    const feed = new RetroMidiFeed(call, SR)
    await feed.setRoutes([{ inputId: 'mm-test-midi-input', trackId: 'trk-1' }])
    await inject([[0x90, 60, 100], [0xb0, 64, 127]])
    await new Promise(r => setTimeout(r, 20))
    await inject([[0x80, 60, 0], [0x90, 64, 80], [0x80, 64, 0], [0xf0, 1, 0xf7]].filter(m => m[0] !== 0xf0))
    const stats = await feed.poll(s => s)
    assert.equal(stats.packets, 5, JSON.stringify(stats))
    const again = parseRetroRead(await call({ type: 'midiRetroRead', deviceId: 'mm-test-midi-input', since: 0 }))
    assert.equal(again!.packets.length, 5) // non-destructive
    assert.deepEqual(again!.packets.map(p => p.data[1]), [60, 64, 60, 64, 64])
    const lease = await call({ type: 'midiInputPull', deviceId: 'mm-test-midi-input' } as never) as { packets: unknown[]; capturing: boolean }
    assert.equal(lease.packets.length, 0); assert.equal(lease.capturing, false) // history never starts or fills a take
    const result = captureRetrospectiveMidi(feed.rings.ring('trk-1')!, tempo(), { clipId: 'clip-1', trackId: 'trk-1', placement: { atSample: 0 } })
    assert.ok(result.ok, result.ok ? '' : result.error)
    if (result.ok) { assert.deepEqual(result.take.clip.notes.map(n => n.pitch), [60, 64]); assert.equal(result.undoLabel, 'Capture MIDI') }
    await feed.clear()
    const cleared = parseRetroRead(await call({ type: 'midiRetroRead', deviceId: 'mm-test-midi-input', since: 0 }))
    assert.equal(cleared!.packets.length, 0); assert.equal(cleared!.enabled, true)
    await feed.dispose()
    const disposed = parseRetroRead(await call({ type: 'midiRetroRead', deviceId: 'mm-test-midi-input', since: 0 }))
    assert.equal(disposed!.enabled, false); assert.equal(disposed!.packets.length, 0)
    await assert.rejects(call({ type: 'midiRetroRead', deviceId: 'not-selected', since: 0 }), /not selected/)
  } finally { await svc.stop?.() }
})
