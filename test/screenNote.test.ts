import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SCREEN_KEYBOARD_DEVICE_ID, ScreenNoteLimiter, noteEventToScreen, screenNoteToMessages } from '../src/shared/screenNote'

test('keyboard note events map to valid channel payloads', () => {
  assert.deepEqual(screenNoteToMessages([noteEventToScreen({ kind: 'noteOn', pitch: 60, velocity: 90 })]), [[0x90, 60, 90]])
  assert.deepEqual(screenNoteToMessages([noteEventToScreen({ kind: 'noteOff', pitch: 60, velocity: 0 })]), [[0x80, 60, 0]])
})

test('valid events become raw MIDI messages', () => {
  assert.deepEqual(screenNoteToMessages([{ kind: 'on', note: 60, velocity: 100 }]), [[0x90, 60, 100]])
  assert.deepEqual(screenNoteToMessages([{ kind: 'off', note: 60, velocity: 0, channel: 3 }]), [[0x83, 60, 0]])
  assert.deepEqual(screenNoteToMessages([{ kind: 'bend', value: 8192 }]), [[0xe0, 0, 64]])
  assert.deepEqual(screenNoteToMessages([{ kind: 'cc', controller: 1, value: 127 }]), [[0xb0, 1, 127]])
})

test('out-of-range and malformed input is refused whole', () => {
  const bad: unknown[] = [
    null, 'x', [], {}, new Array(17).fill({ kind: 'on', note: 60, velocity: 100 }),
    [{ kind: 'on', note: 128, velocity: 100 }], [{ kind: 'on', note: -1, velocity: 100 }],
    [{ kind: 'on', note: 60, velocity: 0 }], [{ kind: 'on', note: 60, velocity: 128 }],
    [{ kind: 'on', note: 60.5, velocity: 100 }], [{ kind: 'off', note: 60, velocity: 128 }],
    [{ kind: 'bend', value: 16384 }], [{ kind: 'bend', value: -1 }],
    [{ kind: 'cc', controller: 7, value: 10 }], [{ kind: 'cc', controller: 1, value: 128 }],
    [{ kind: 'on', note: 60, velocity: 100, channel: 16 }], [{ kind: 'sysex' }], [null], [[0x90, 60, 100]],
    [{ kind: 'on', note: 60, velocity: 100 }, { kind: 'on', note: 61, velocity: 300 }]
  ]
  for (const b of bad) assert.equal(screenNoteToMessages(b), null, JSON.stringify(b))
})

test('rate limiter allows a burst then throttles, and refills', () => {
  const l = new ScreenNoteLimiter(200, 64)
  assert.ok(l.allow(64, 1000))
  assert.ok(!l.allow(1, 1000))
  assert.ok(l.allow(20, 1100))
})

test('the screen device id is not the test id', () => {
  assert.notEqual(SCREEN_KEYBOARD_DEVICE_ID, 'mm-test-midi-input')
})
