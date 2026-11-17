// The plugin host's parameter list (untrusted bytes from another process) through main's validator, and the renderer's
// second check of main's reply.
import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_PARAM_NAME, MAX_PLUGIN_PARAMS, cleanParamName, parsePluginParamList } from '../src/main/pluginParams'
import { automateSlotEntries } from '../src/shared/music/automationControl'
import { validatePluginStateEvent, validatePluginStateRequest } from '../src/shared/plugins/pluginStateProtocol'

/** Encodes like PluginHost.cpp writeParamList (count may lie, names as given). */
function encode(entries: { id: number; name: string | Uint8Array }[], count = entries.length): Uint8Array {
  const parts: number[] = []
  const u32 = (v: number): void => { for (let i = 0; i < 4; i++) parts.push((v >>> (8 * i)) & 0xff) }
  u32(count)
  for (const e of entries) {
    const b = typeof e.name === 'string' ? new TextEncoder().encode(e.name) : e.name
    u32(e.id)
    parts.push(b.length & 0xff, b.length >> 8)
    parts.push(...b)
  }
  return Uint8Array.from(parts)
}

test('a normal list parses', () => {
  assert.deepEqual(parsePluginParamList(encode([{ id: 0, name: 'Gain' }, { id: 7, name: 'Cutoff' }])), [{ id: 0, name: 'Gain' }, { id: 7, name: 'Cutoff' }])
  assert.deepEqual(parsePluginParamList(encode([])), [])
})

test('hostile list: duplicates, control / bidi / zero-width characters, long names, broken UTF-8', () => {
  const list = parsePluginParamList(encode([
    { id: 1, name: 'Dri\u0000ve\u0007' },
    { id: 1, name: 'Second with the same id' },
    { id: 2, name: '‮evil‬ ​name﻿' },
    { id: 3, name: 'x'.repeat(300) },
    { id: 4, name: Uint8Array.from([0x41, 0xff, 0xfe, 0x42]) },
    { id: 5, name: '  \t\n  ' },
    { id: 0xffffffff, name: 'Line break\u0085next' },
    { id: 6, name: '́́Mix' },
  ]))!
  assert.ok(list)
  assert.deepEqual(list.map((p) => p.id), [1, 2, 3, 4, 5, 0xffffffff, 6], 'the first entry of a duplicate id wins')
  assert.equal(list[0]!.name, 'Drive')
  assert.equal(list[1]!.name, 'evil name')
  assert.equal([...list[2]!.name].length, MAX_PARAM_NAME)
  assert.equal(list[3]!.name, 'AB', 'invalid bytes dropped (decoded to U+FFFD, then stripped)')
  assert.equal(list[4]!.name, '', 'nothing left: the menu shows "parameter <id>"')
  assert.equal(list[5]!.name, 'Linebreaknext')
  assert.equal(list[6]!.name, 'Mix', 'no leading combining marks')
  for (const p of list) assert.ok(!/[\p{Cc}\p{Cf}]/u.test(p.name))
  assert.equal(automateSlotEntries('t1', 's1', false, list)[5]!.label, 'Automate parameter 5')
})

test('malformed lists are refused whole', () => {
  const ok = encode([{ id: 1, name: 'A' }, { id: 2, name: 'B' }])
  assert.equal(parsePluginParamList(ok.subarray(0, ok.length - 1)), null, 'entry past the end')
  assert.equal(parsePluginParamList(Uint8Array.from([...ok, 0])), null, 'bytes left over')
  assert.equal(parsePluginParamList(encode([{ id: 1, name: 'A' }], 2)), null, 'count larger than the entries')
  assert.equal(parsePluginParamList(encode([], MAX_PLUGIN_PARAMS + 1)), null, 'count over the limit')
  assert.equal(parsePluginParamList(new Uint8Array(3)), null, 'no header')
  assert.equal(parsePluginParamList(new Uint8Array(1024 * 1024 + 1)), null, 'over the byte cap')
})

test('huge list: 4096 entries kept, names bounded', () => {
  const many = Array.from({ length: MAX_PLUGIN_PARAMS }, (_, i) => ({ id: i * 3, name: `P${i}\u0001${'y'.repeat(200)}` }))
  const got = parsePluginParamList(encode(many))!
  assert.equal(got.length, MAX_PLUGIN_PARAMS)
  assert.ok(got.every((p) => [...p.name].length <= MAX_PARAM_NAME && !p.name.includes('\u0001')))
})

test('cleanParamName: NFC, whitespace collapsed, trimmed', () => {
  assert.equal(cleanParamName('  Café   Level  '), 'Café Level')
})

test('protocol: params read, pull and release; the params event has its own size cap', () => {
  const base = { track: 'a', slot: 0, epoch: 3 }
  assert.equal(validatePluginStateRequest({ type: 'pluginStateParams', ...base }), null)
  assert.equal(validatePluginStateRequest({ type: 'pluginStatePull', ...base, offset: 0, params: true }), null)
  assert.notEqual(validatePluginStateRequest({ type: 'pluginStatePull', ...base, offset: 0, params: 'yes' }), null)
  assert.equal(validatePluginStateRequest({ type: 'pluginStateRelease', ...base, params: true }), null)
  const ev = { track: 'a', slot: 0, epoch: 3, op: 'params', result: 'ready', bytes: 100, crc32: '0011aabb' }
  assert.equal(validatePluginStateEvent(ev).ok, true)
  assert.equal(validatePluginStateEvent({ ...ev, bytes: 1024 * 1024 + 1 }).ok, false, 'over the list cap')
  assert.equal(validatePluginStateEvent({ ...ev, op: 'get', bytes: 1024 * 1024 + 1 }).ok, true, 'a state may be larger')
  assert.equal(validatePluginStateEvent({ ...ev, result: 'applied', bytes: undefined, crc32: undefined }).ok, false)
})
