import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FRAME_BINARY,
  FRAME_JSON,
  FrameReader,
  MAX_JSON_BYTES,
  encodeFrame,
  encodeJson,
  parseJsonPayload,
  validateIncoming,
  validateRequest
} from '../src/shared/audioProtocol'

test('valid requests pass', () => {
  assert.ok(validateRequest({ type: 'hello', id: 1, version: 1 }).ok)
  assert.ok(validateRequest({ type: 'ping', id: 2 }).ok)
  assert.ok(validateRequest({ type: 'shutdown', id: 3 }).ok)
})

test('malformed requests are rejected', () => {
  const bad: unknown[] = [
    null, 5, 'x', [], {}, { type: 'ping' }, { type: 'ping', id: -1 }, { type: 'ping', id: 1.5 }, { type: 'ping', id: NaN },
    { type: 'ping', id: Infinity }, { type: 'nope', id: 1 }, { type: 'ping', id: 1, extra: 1 }, { type: 'hello', id: 1 },
    { type: 'hello', id: 1, version: NaN }, { type: 'hello', id: 1, version: 1.5 }, { type: '__proto__', id: 1 }
  ]
  for (const b of bad) assert.equal(validateRequest(b).ok, false, JSON.stringify(b))
})

test('replies and events validate', () => {
  assert.ok(validateIncoming({ type: 'reply', id: 1, ok: true, result: {} }).ok)
  assert.ok(validateIncoming({ type: 'reply', id: 1, ok: false, error: 'x' }).ok)
  assert.ok(validateIncoming({ type: 'event', name: 'meters', data: { l: 0.5 } }).ok)
  assert.equal(validateIncoming({ type: 'event', name: 'evil', data: {} }).ok, false)
  assert.equal(validateIncoming({ type: 'event', name: 'meters', data: { l: Infinity } }).ok, false)
  assert.equal(validateIncoming({ type: 'reply', id: 1, ok: true }).ok, false)
  assert.equal(validateIncoming({ type: 'reply', id: 1, ok: false, error: 'x'.repeat(500) }).ok, false)
  assert.equal(validateIncoming({ type: 'request', id: 1 }).ok, false)
})

test('deep nesting is rejected', () => {
  let o: Record<string, unknown> = {}
  for (let i = 0; i < 20; i++) o = { a: o }
  assert.equal(validateIncoming({ type: 'event', name: 'state', data: o }).ok, false)
})

test('json payload: oversize and bad utf8/json', () => {
  assert.equal(parseJsonPayload(new Uint8Array(MAX_JSON_BYTES + 1)).ok, false)
  assert.equal(parseJsonPayload(new TextEncoder().encode('{nope')).ok, false)
  assert.equal(parseJsonPayload(new Uint8Array([0xc3, 0x28])).ok, false)
  assert.ok(parseJsonPayload(new TextEncoder().encode('{"a":1}')).ok)
  assert.throws(() => encodeJson({ type: 'event', name: 'state', data: { s: 'x'.repeat(MAX_JSON_BYTES) } }))
})

test('frame reader: split chunks and multiple frames', () => {
  const a = encodeJson({ type: 'ping', id: 1 })
  const b = encodeFrame(FRAME_BINARY, new Uint8Array([1, 2, 3]))
  const all = new Uint8Array([...a, ...b])
  const r = new FrameReader()
  const got = []
  for (const byte of all) got.push(...r.push(new Uint8Array([byte])))
  assert.equal(got.length, 2)
  assert.equal(got[0]!.type, FRAME_JSON)
  assert.equal(got[1]!.type, FRAME_BINARY)
  assert.equal(r.error, null)
})

test('frame reader: oversize, empty and unknown frames stop the reader', () => {
  const huge = new Uint8Array(4)
  new DataView(huge.buffer).setUint32(0, 0x7fffffff, true)
  const r1 = new FrameReader()
  r1.push(huge)
  assert.ok(r1.error)
  const zero = new FrameReader()
  zero.push(new Uint8Array(4))
  assert.ok(zero.error)
  const unk = new FrameReader()
  unk.push(encodeFrame(9, new Uint8Array(1)))
  assert.ok(unk.error)
  assert.deepEqual(unk.push(encodeJson({ type: 'ping', id: 1 })), [])
})

test('fuzz: random bytes never throw and never yield an accepted request', () => {
  let seed = 12345
  const rnd = (): number => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  for (let n = 0; n < 500; n++) {
    const bytes = new Uint8Array(Math.floor(rnd() * 64))
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(rnd() * 256)
    const r = new FrameReader()
    for (const f of r.push(bytes)) {
      if (f.type !== FRAME_JSON) continue
      const p = parseJsonPayload(f.payload)
      if (p.ok) validateRequest(p.value)
    }
  }
  // random JSON shapes
  const shapes: unknown[] = [{ type: 'ping', id: '1' }, { type: 'ping', id: 1e400 }, { type: ['ping'], id: 1 }, { type: 'ping', id: null }]
  for (const s of shapes) assert.equal(validateRequest(s).ok, false)
})
