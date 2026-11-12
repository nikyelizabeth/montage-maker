import test from 'node:test'
import assert from 'node:assert/strict'
import { parseSmf, writeSmf, SmfError, type SmfData } from '../src/shared/music/smf'

const sample: SmfData = {
  tempo: [{ tick: 0, bpm: 120 }, { tick: 1920, bpm: 90 }],
  sig: [{ bar: 1, num: 4, den: 4 }, { bar: 3, num: 3, den: 4 }],
  tracks: [
    { name: 'Lead', notes: [{ tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100, releaseVelocity: 40 }, { tick: 480, duration: 240, channel: 0, pitch: 62, velocity: 90 }],
      events: [{ tick: 0, channel: 0, type: 'program', value: 5 }, { tick: 100, channel: 0, type: 'cc', number: 7, value: 99 }, { tick: 200, channel: 0, type: 'pitchBend', value: 12000 }, { tick: 300, channel: 0, type: 'sysex', data: [0x7e, 0x7f, 9, 1] }] },
    { name: 'Drums', notes: [{ tick: 0, duration: 120, channel: 9, pitch: 36, velocity: 127 }], events: [{ tick: 10, channel: 9, type: 'channelPressure', value: 4 }] },
  ],
}

test('round trip keeps tempo map, signatures, names, notes and controllers', () => {
  const { bytes, warnings } = writeSmf(sample)
  assert.deepEqual(warnings, [])
  const p = parseSmf(bytes)
  assert.equal(p.format, 1)
  assert.deepEqual(p.tempo, sample.tempo)
  assert.deepEqual(p.sig, sample.sig)
  assert.deepEqual(p.warnings, [])
  assert.deepEqual(p.tracks.map((t) => t.name), ['Tempo', 'Lead', 'Drums'])
  assert.deepEqual(p.tracks[1].notes, sample.tracks[0].notes)
  assert.deepEqual(p.tracks[1].events, sample.tracks[0].events)
  assert.deepEqual(p.tracks[2], sample.tracks[1])
})

test('ramps are exported as steps with a warning', () => {
  const r = writeSmf({ ...sample, tempo: [{ tick: 0, bpm: 100, ramp: true }, { tick: 480, bpm: 120 }] })
  assert.match(r.warnings[0], /ramp/)
})

const hdr = (format: number, n: number, div: number): number[] => [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, format, 0, n, div >> 8, div & 255]
const trk = (body: number[]): number[] => [0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, body.length, ...body]

test('rescales PPQ, handles running status and note-on velocity 0', () => {
  const body = [0, 0x90, 60, 64, 0x60, 60, 0, 0x30, 62, 50, 0x60, 62, 0, 0, 0xff, 0x2f, 0] // running status; vel 0 = off
  const p = parseSmf(Uint8Array.from([...hdr(0, 1, 96), ...trk(body)]))
  assert.deepEqual(p.tracks[0].notes.map((n) => [n.tick, n.duration, n.pitch]), [[0, 480, 60], [720, 480, 62]])
  assert.match(p.warnings.join('|'), /No tempo/)
})

test('explicit refusals: SMPTE, format 2, bad header, empty', () => {
  assert.throws(() => parseSmf(Uint8Array.from([...hdr(1, 1, 0xe728), ...trk([0, 0xff, 0x2f, 0])])), /SMPTE/)
  assert.throws(() => parseSmf(Uint8Array.from([...hdr(2, 1, 480), ...trk([0, 0xff, 0x2f, 0])])), /format 2/)
  assert.throws(() => parseSmf(new Uint8Array(40)), SmfError)
  assert.throws(() => parseSmf(new Uint8Array(3)), /too short/)
})

test('truncated and hostile files fail cleanly or warn, never hang', () => {
  const good = writeSmf(sample).bytes
  for (let n = 14; n < good.length; n += 7) {
    try { parseSmf(good.subarray(0, n)) } catch (e) { assert.ok(e instanceof SmfError, `cut ${n}`) }
  }
  assert.throws(() => parseSmf(Uint8Array.from([...hdr(0, 1, 480), ...trk([0xff, 0xff, 0xff, 0xff, 0xff, 0x90, 60, 1])])), SmfError) // 5-byte varlen
  assert.throws(() => parseSmf(Uint8Array.from([...hdr(0, 1, 480), ...trk([0, 60, 64])])), /status byte/)
  const lie = [...hdr(0, 1, 480), 0x4d, 0x54, 0x72, 0x6b, 0xff, 0xff, 0xff, 0xff, 0, 0x90, 60, 64, 10, 0x80, 60, 0]
  const p = parseSmf(Uint8Array.from(lie)) // length larger than file: readable part imported with a warning
  assert.equal(p.tracks[0].notes.length, 1)
  assert.match(p.warnings.join('|'), /truncated/)
  assert.throws(() => parseSmf(Uint8Array.from([...hdr(0, 1, 480), ...trk([0x80, 0x80, 0x80, 0x80, 0x01, 0xff, 0x2f, 0])])), /variable length/)
})

test('unsupported content is reported, not silently dropped', () => {
  const body = [0, 0xff, 0x01, 2, 0x68, 0x69, 0, 0xff, 0x59, 2, 0, 0, 0, 0xf0, 2, 0x7d, 0xf7, 0, 0xff, 0x2f, 0]
  const p = parseSmf(Uint8Array.from([...hdr(0, 1, 480), ...trk(body)]))
  assert.match(p.warnings.join('|'), /meta 0x01/)
  assert.match(p.warnings.join('|'), /meta 0x59/)
  assert.equal(p.tracks[0].events.find((e) => e.type === 'sysex')?.data?.[0], 0x7d)
})

test('unreleased notes are closed with a warning', () => {
  const p = parseSmf(Uint8Array.from([...hdr(0, 1, 480), ...trk([0, 0x90, 60, 64, 0, 0xff, 0x2f, 0])]))
  assert.equal(p.tracks[0].notes.length, 1)
  assert.match(p.warnings.join('|'), /never released/)
})
