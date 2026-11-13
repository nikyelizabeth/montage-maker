import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applySlotNotice, chipProblem, chipTitle, pluginChips, resetSlotRuntime, type SlotRuntime } from '../src/renderer/src/store/plugins'
import { makeBlob, newSlot, withState } from '../src/shared/plugins/pluginState'
import type { PluginDescription } from '../src/shared/plugins/scan'

const name = (chain: string): string => (chain === '@master' ? 'Master' : chain === 't1' ? 'Vocals' : chain)

test('slot notices: crash returns a toast naming plugin and track; other states do not', () => {
  resetSlotRuntime()
  assert.equal(applySlotNotice({ chain: 't1', slotId: 's1', state: 'ready', pluginName: 'Gain' }, name), null)
  assert.equal(
    applySlotNotice({ chain: 't1', slotId: 's1', state: 'bypassed', pluginName: 'Gain', crashed: true, forcedBypass: true }, name),
    'Gain on Vocals stopped responding and was bypassed. Re-enable it in the track\'s plugins.'
  )
  assert.match(applySlotNotice({ chain: '@master', slotId: 's2', state: 'bypassed', pluginName: 'Verb', crashed: true }, name) ?? '', /Verb on Master/)
})

test('slot notices: untrusted shapes are ignored', () => {
  resetSlotRuntime()
  for (const bad of [null, 5, 'x', {}, { chain: 't1' }, { chain: 't1', slotId: 's1' }, { chain: 1, slotId: 's1', state: 'ready' }, { chain: 'x'.repeat(200), slotId: 's1', state: 'ready', crashed: true }]) {
    assert.equal(applySlotNotice(bad, name), null)
  }
})

test('plugin chips: names, user bypass and forced bypass show as off; junk entries skipped', () => {
  const runtime = new Map<string, SlotRuntime>([['b', { chain: 't1', slotId: 'b', pluginName: 'B', state: 'bypassed', message: null, forcedBypass: true, latency: 0 }]])
  const raw = [
    { id: 'a', bypass: false, plugin: { name: 'Comp' } },
    { id: 'b', bypass: false, plugin: { name: 'Gain' } },
    { id: 'c', bypass: true, plugin: {} },
    null,
    'junk'
  ]
  assert.deepEqual(pluginChips(raw, runtime), [
    { type: 'Comp', bypass: false, crashed: false, idle: false },
    { type: 'Gain', bypass: true, crashed: true, idle: false },
    { type: 'Plugin', bypass: true, crashed: false, idle: false }
  ])
  assert.deepEqual(pluginChips(undefined, runtime), [])
})

test('plugin chips: a crash is told apart from a user bypass; slots beyond the hosted limit are not running', () => {
  const forced = (id: string): [string, SlotRuntime] => [id, { chain: 't1', slotId: id, pluginName: id, state: 'bypassed', message: null, forcedBypass: true, latency: 0 }]
  const runtime = new Map<string, SlotRuntime>([forced('a'), forced('b')])
  // a: crashed; b: user-bypassed and also force-bypassed -> a user bypass, not a crash; c: running; d: beyond 3 hosted.
  const raw = ['a', 'b', 'c', 'd'].map((id) => ({ id, bypass: id === 'b', plugin: { name: id.toUpperCase() } }))
  const chips = pluginChips(raw, runtime, 3)
  assert.deepEqual(chips.map((c) => [c.type, c.bypass, c.crashed, c.idle]), [['A', true, true, false], ['B', true, false, false], ['C', false, false, false], ['D', true, false, true]])
  assert.equal(chipTitle({ label: 'A', bypass: true }, chips[0]), 'A: bypassed after a crash')
  assert.equal(chipTitle({ label: 'B', bypass: true }, chips[1]), 'B (bypassed)')
  assert.equal(chipTitle({ label: 'C', bypass: false }, chips[2]), 'C')
  assert.match(chipTitle({ label: 'D', bypass: true }, chips[3]), /^D: not running \(up to \d+ plugins per track\)$/)
  assert.equal(chipTitle({ label: '+3', bypass: false, more: 3 }, undefined, chips.slice(1)), '3 more inserts, 1 not running')
  assert.equal(chipTitle({ label: '+4', bypass: false, more: 4 }, undefined, chips), '4 more inserts, 1 bypassed after a crash, 1 not running')
  assert.equal(chipTitle({ label: '+2', bypass: false, more: 2 }, undefined, chips.slice(1, 3)), '2 more inserts')
})

test('plugin chips (UIREVIEW-DAW-E4a M3): with the installed list, missing / other version / ok / unreadable status', () => {
  const STUB: PluginDescription = { uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Mirage Stub Gain', vendor: 'V', version: '1.0.0', format: 'VST3', category: 'effect', layouts: [] }
  const REVERB: PluginDescription = { ...STUB, uid: '00112233445566778899AABBCCDDEEFF', name: 'Studio Plate Reverb' }
  const raw = [
    newSlot('ok', STUB),
    withState(newSlot('old', STUB), makeBlob(new TextEncoder().encode('x'), '0.9.0')),
    newSlot('gone', REVERB),
    { v: 1, id: 'bad', plugin: 'nope' },
  ]
  const none = new Map<string, SlotRuntime>()
  // installed list not known yet: no status at all (no "missing" flash)
  assert.ok(pluginChips(raw, none).every((c) => !('status' in c)))
  const chips = pluginChips(raw, none, 8, [STUB])
  assert.deepEqual(chips.map((c) => [c.type, c.status, c.bypass]), [
    ['Mirage Stub Gain', 'ok', false], ['Mirage Stub Gain', 'version-differs', false], ['Studio Plate Reverb', 'missing', true], ['Plugin', 'corrupt', true],
  ])
  assert.deepEqual(chips.map((c) => chipProblem(c)), [false, false, true, true])
  assert.equal(chipTitle({ label: 'Studio ...', bypass: true }, chips[2]), 'Missing plugin: Studio Plate Reverb. Audio passes through.')
  assert.equal(chipTitle({ label: 'Mirage...', bypass: false }, chips[1]), 'Mirage Stub Gain: saved settings from another version, not applied')
  assert.equal(chipTitle({ label: 'Mirage...', bypass: false }, chips[0]), 'Mirage...')
  assert.equal(chipTitle({ label: 'Plugin', bypass: true }, chips[3]), 'Damaged plugin slot (Plugin). Audio passes through.')
  assert.equal(chipTitle({ label: '+2', bypass: false, more: 2 }, undefined, chips.slice(2)), '2 more inserts, 1 missing, 1 could not be read')
})
