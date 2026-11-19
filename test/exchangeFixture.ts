import assert from 'node:assert/strict'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'

/** A tiny 16-bit WAV (frames of a ramp), so stems have real headers. */
export function wav(frames: number, rate = 48000, channels = 2): Buffer {
  const data = Buffer.alloc(frames * channels * 2)
  for (let i = 0; i < frames * channels; i++) data.writeInt16LE((i * 37) % 30000, i * 2)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8, 'ascii')
  h.write('fmt ', 12, 'ascii'); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22)
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * channels * 2, 28); h.writeUInt16LE(channels * 2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36, 'ascii'); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

/** Fixture song: audio track Bass, MIDI track Keys (one note), tempo 100 -> 140 at bar 2, marker Chorus at 2 s. */
export function fixtureSong(): MusicSection {
  let s = emptyMusicSection(48000)
  const run = (cmd: Parameters<typeof applyMusicCommand>[1]): void => {
    const r = applyMusicCommand(s, cmd)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    s = r.section
  }
  run({ op: 'addTrack', id: 'a1', name: 'Bass' })
  run({ op: 'addMidiTrack', id: 'm1', name: 'Keys' })
  run({ op: 'midi', command: { op: 'putClip', clip: { id: 'c1', trackId: 'm1', startTick: 0, lengthTicks: 1920, notes: [{ id: 'n1', tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100 }], events: [] } } })
  run({ op: 'setTempo', tick: 0, bpm: 100 })
  run({ op: 'setTempo', tick: 1920, bpm: 140 })
  run({ op: 'addMarker', id: 'k1', sample: 96000, name: 'Chorus' })
  return s
}
