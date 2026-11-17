// DAW-E4a: protocol 15 plugin state messages (src/shared/plugins/pluginStateProtocol.ts): strict request and event
// validation, chunking, and the pulled-bytes assembler (order, sizes, CRC).
import assert from 'node:assert/strict'
import test from 'node:test'
import { PROTOCOL_VERSION, requiredVersion, validateRequest } from '../src/shared/audioProtocol'
import { STATE_CHUNK_BYTES, StateAssembler, stateChunks, validatePluginStateEvent } from '../src/shared/plugins/pluginStateProtocol'
import { crc32, encodeBase64 } from '../src/shared/plugins/pluginState'

test('protocol 15: pluginState* requests need 15 and are strictly validated', () => {
  assert.ok(PROTOCOL_VERSION >= 35) // at least: 36 surround master + lanes; 35 multiband kind 16; 34 follower insert / master targets; 33 audio follower; 32 de-esser; 31 sidechain key; 30 strip stereo mode; 29 measureSweep; 28 convolution reverb user IR; 27 convolution reverb; 26 midiOutputSystem; 25 saturation/utility; 24 tempo map; 23 3589c parametricEq; 22 MX-2b; 21 DAW-G2 multi-output instruments; 20 DAW-E7c setAutomation; 19 DAW-E6b hostGroup; 18 DAW-E6c getPerf; 17 DAW-E6 getPdc; DAW-E5a pluginEditor; pluginState* still need 15
  for (const t of ['pluginStatePut', 'pluginStateApply', 'pluginStateGet', 'pluginStatePull', 'pluginStateRelease']) assert.equal(requiredVersion(t), 15)
  const base = { id: 1, track: 'a', slot: 0, epoch: 3 }
  assert.equal(validateRequest({ type: 'pluginStateGet', ...base }).ok, true)
  assert.equal(validateRequest({ type: 'pluginStateGet', ...base, path: 'C:\\x' }).ok, false, 'unknown field refused')
  assert.equal(validateRequest({ type: 'pluginStateGet', ...base, epoch: 0 }).ok, false, 'epoch 0 refused')
  assert.equal(validateRequest({ type: 'pluginStateGet', ...base, track: '@master', slot: -1 }).ok, false, 'master has no instrument')
  assert.equal(validateRequest({ type: 'pluginStatePut', ...base, offset: 0, total: 4, data: encodeBase64(new Uint8Array([1, 2, 3, 4])) }).ok, true)
  assert.equal(validateRequest({ type: 'pluginStatePut', ...base, offset: 0, total: 16 * 1024 * 1024 + 1, data: 'AAAA' }).ok, false, 'over cap')
  assert.equal(validateRequest({ type: 'pluginStatePut', ...base, offset: 0, total: 4, data: 'not base64!' }).ok, false)
  assert.equal(validateRequest({ type: 'pluginStatePut', ...base, offset: 0, total: 99999, data: 'A'.repeat(43696) }).ok, false, 'chunk over 32 KiB')
  assert.equal(validateRequest({ type: 'pluginStateApply', ...base, bytes: 4, crc32: 'ABCDEF01' }).ok, false, 'upper-case CRC refused')
  assert.equal(validateRequest({ type: 'pluginStateApply', ...base, bytes: 4, crc32: 'abcdef01' }).ok, true)
})

test('pluginState event: fixed results, bytes/crc only on a ready get', () => {
  const ev = { track: 'a', slot: 0, epoch: 2, op: 'get', result: 'ready', bytes: 10, crc32: '0123abcd' }
  assert.equal(validatePluginStateEvent(ev).ok, true)
  assert.equal(validatePluginStateEvent({ ...ev, extra: 1 }).ok, false)
  assert.equal(validatePluginStateEvent({ ...ev, result: 'plugin said hi' }).ok, false)
  assert.equal(validatePluginStateEvent({ track: 'a', slot: 0, epoch: 2, op: 'set', result: 'applied' }).ok, true)
  assert.equal(validatePluginStateEvent({ track: 'a', slot: 0, epoch: 2, op: 'set', result: 'applied', bytes: 3 }).ok, false)
  assert.equal(validatePluginStateEvent({ track: 'a', slot: 0, epoch: 2, op: 'set', result: 'ready' }).ok, false)
  assert.equal(validatePluginStateEvent({ track: 'a', slot: 0, epoch: 2, op: 'get', result: 'timeout' }).ok, true)
})

test('stateChunks + StateAssembler: 100 KiB round trip; order, size and CRC enforced', () => {
  const bytes = new Uint8Array(100 * 1024).map((_, i) => (i * 7 + 3) & 255)
  const { puts, apply } = stateChunks(bytes)
  assert.equal(puts.length, Math.ceil(bytes.length / STATE_CHUNK_BYTES))
  assert.equal(apply.crc32, crc32(bytes))
  const asm = new StateAssembler(bytes.length, apply.crc32)
  for (const p of puts) assert.equal(asm.add(p), null)
  assert.deepEqual(asm.finish(), bytes)
  const wrong = new StateAssembler(bytes.length, apply.crc32)
  assert.equal(wrong.add(puts[1]!), 'state reply out of order')
  const bad = new StateAssembler(bytes.length, '00000000')
  for (const p of puts) bad.add(p)
  assert.equal(bad.finish(), null, 'CRC mismatch -> no bytes')
  assert.throws(() => stateChunks(new Uint8Array(0)))
})
