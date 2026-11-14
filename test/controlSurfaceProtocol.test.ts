import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeMcu, encodeMcuFader, encodeMcuLed, encodeMcuVpotRing, encodeMcuMeter, encodeMcuLcd, decodeMcuLcd, HuiDecoder, encodeHuiFader, encodeHuiLed, encodeHuiPingReply, encodeHuiPing } from '../src/shared/controlSurface/protocol'

test('MCU fixtures: fader, touch, buttons, transport, nav, vpot, jog', () => {
  assert.deepEqual(decodeMcu([0xe3, 0x7f, 0x7f]), { kind: 'fader', strip: 3, value: 16383 })
  assert.deepEqual(decodeMcu([0xe8, 0x00, 0x40]), { kind: 'fader', strip: 8, value: 8192 })
  assert.equal(decodeMcu([0xe9, 0, 0]), null)
  assert.deepEqual(decodeMcu([0x90, 0x6a, 0x7f]), { kind: 'touch', strip: 2, down: true })
  assert.deepEqual(decodeMcu([0x90, 0x70, 0x00]), { kind: 'touch', strip: 8, down: false })
  assert.deepEqual(decodeMcu([0x90, 0x03, 0x7f]), { kind: 'button', control: 'recArm', strip: 3, down: true })
  assert.deepEqual(decodeMcu([0x90, 0x0d, 0x7f]), { kind: 'button', control: 'solo', strip: 5, down: true })
  assert.deepEqual(decodeMcu([0x90, 0x17, 0x00]), { kind: 'button', control: 'mute', strip: 7, down: false })
  assert.deepEqual(decodeMcu([0x90, 0x18, 0x7f]), { kind: 'button', control: 'select', strip: 0, down: true })
  assert.deepEqual(decodeMcu([0x90, 0x5e, 0x7f]), { kind: 'transport', action: 'play', down: true })
  assert.deepEqual(decodeMcu([0x90, 0x5d, 0x7f]), { kind: 'transport', action: 'stop', down: true })
  assert.deepEqual(decodeMcu([0x90, 0x2f, 0x7f]), { kind: 'nav', action: 'bankRight', down: true })
  assert.deepEqual(decodeMcu([0xb0, 0x12, 0x03]), { kind: 'vpot', strip: 2, delta: 3 })
  assert.deepEqual(decodeMcu([0xb0, 0x10, 0x41]), { kind: 'vpot', strip: 0, delta: -1 })
  assert.deepEqual(decodeMcu([0xb0, 0x3c, 0x42]), { kind: 'jog', delta: -2 })
  assert.equal(decodeMcu([0xb0, 0x10, 0x00]), null)
})

test('MCU rejects malformed and unknown input without throwing', () => {
  for (const bad of [[], [0x90], [0x90, 0x5e], [0x90, 0x5e, 0x80], [0x20, 0x01, 0x01], [0x90, 0x7f, 0x7f], [0xb0, 0x01, 0x01], [0x90, 300, 1], [0x90, 1.5, 1]]) assert.equal(decodeMcu(bad), null)
})

test('MCU feedback encoding round-trips through the decoder', () => {
  for (const strip of [0, 4, 8]) for (const value of [0, 1, 8191, 16383]) assert.deepEqual(decodeMcu(encodeMcuFader(strip, value)), { kind: 'fader', strip, value })
  assert.deepEqual(encodeMcuFader(0, 99999), [0xe0, 0x7f, 0x7f])
  assert.deepEqual(encodeMcuLed({ control: 'mute', strip: 2, state: 'on' }), [0x90, 0x12, 127])
  assert.deepEqual(encodeMcuLed({ control: 'solo', strip: 0, state: 'flash' }), [0x90, 0x08, 1])
  assert.deepEqual(encodeMcuLed({ control: 'play', state: 'off' }), [0x90, 0x5e, 0])
  assert.equal(encodeMcuLed({ control: 'touch', strip: 0, state: 'on' }), null)
  // an LED message is a button message on the same note, so a surface echo decodes to the same control
  assert.deepEqual(decodeMcu(encodeMcuLed({ control: 'recArm', strip: 6, state: 'on' })!), { kind: 'button', control: 'recArm', strip: 6, down: true })
  assert.deepEqual(encodeMcuVpotRing(1, 'spread', 5, true), [0xb0, 0x31, 5 | 0x30 | 0x40])
  assert.deepEqual(encodeMcuMeter(3, 1), [0xd0, 0x3e])
  assert.deepEqual(encodeMcuMeter(0, 0), [0xd0, 0x00])
})

test('MCU scribble strip SysEx round-trips and is ASCII-safe', () => {
  const msg = encodeMcuLcd(7, 'Kick Drü')
  assert.deepEqual(msg.slice(0, 7), [0xf0, 0x00, 0x00, 0x66, 0x14, 0x12, 7])
  assert.equal(msg[msg.length - 1], 0xf7)
  assert.ok(msg.slice(1, -1).every(b => b <= 0x7f))
  assert.deepEqual(decodeMcuLcd(msg), { offset: 7, text: 'Kick Dr?', extender: false })
  assert.equal(decodeMcuLcd(encodeMcuLcd(0, 'x', true))!.extender, true)
  assert.equal(encodeMcuLcd(100, 'x'.repeat(50)).length, 7 + 12 + 1)
  assert.equal(decodeMcuLcd([0xf0, 0x00, 0x00, 0x66, 0x14, 0x12]), null)
})

test('HUI fixtures: zone/port buttons, transport, faders, vpot, jog, ping', () => {
  const d = new HuiDecoder()
  assert.equal(d.decode([0xb0, 0x0f, 0x02]), null)
  assert.deepEqual(d.decode([0xb0, 0x2f, 0x42]), { kind: 'button', control: 'mute', strip: 2, down: true })
  assert.equal(d.decode([0xb0, 0x0f, 0x02]), null)
  assert.deepEqual(d.decode([0xb0, 0x2f, 0x02]), { kind: 'button', control: 'mute', strip: 2, down: false })
  assert.equal(d.decode([0xb0, 0x0f, 0x05]), null)
  assert.deepEqual(d.decode([0xb0, 0x2f, 0x40]), { kind: 'touch', strip: 5, down: true })
  assert.equal(d.decode([0xb0, 0x0f, 0x07]), null)
  assert.deepEqual(d.decode([0xb0, 0x2f, 0x47]), { kind: 'button', control: 'recArm', strip: 7, down: true })
  assert.equal(d.decode([0xb0, 0x0f, 0x0e]), null)
  assert.deepEqual(d.decode([0xb0, 0x2f, 0x43]), { kind: 'transport', action: 'play', down: true })
  assert.equal(d.decode([0xb0, 0x2f, 0x43]), null) // port without a preceding zone select is ignored
  assert.equal(d.decode([0xb0, 0x01, 0x40]), null)
  assert.deepEqual(d.decode([0xb0, 0x21, 0x10]), { kind: 'fader', strip: 1, value: (0x40 << 7) | 0x10 })
  assert.deepEqual(d.decode([0xb0, 0x14, 0x05]), { kind: 'vpot', strip: 4, delta: 5 })
  assert.deepEqual(d.decode([0xb0, 0x0d, 0x41]), { kind: 'jog', delta: -1 })
  assert.deepEqual(d.decode([0x90, 0x00, 0x00]), { kind: 'ping' })
})

test('HUI feedback round-trips and rejects malformed input', () => {
  const d = new HuiDecoder()
  const feed = (msgs: number[][]) => msgs.map(m => d.decode(m)).filter(Boolean)
  for (const value of [0, 12345, 16383]) assert.deepEqual(feed(encodeHuiFader(6, value)), [{ kind: 'fader', strip: 6, value }])
  assert.deepEqual(feed(encodeHuiLed({ control: 'solo', strip: 3, state: 'on' })!), [{ kind: 'button', control: 'solo', strip: 3, down: true }])
  assert.deepEqual(feed(encodeHuiLed({ control: 'record', state: 'off' })!), [{ kind: 'transport', action: 'record', down: false }])
  assert.equal(encodeHuiLed({ control: 'touch', strip: 1, state: 'on' })!.length, 2)
  assert.deepEqual(encodeHuiPingReply(), [0x90, 0x00, 0x7f])
  assert.deepEqual(encodeHuiPing(), [0x90, 0x00, 0x00])
  for (const bad of [[], [0xb0], [0xb0, 0x2f, 200], [0x10, 1, 1], [0xb0, 1.5, 1]]) assert.equal(new HuiDecoder().decode(bad), null)
})
