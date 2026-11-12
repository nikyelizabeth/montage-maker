import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applySlotNotice, chipTitle, pluginChips, resetSlotRuntime, type SlotRuntime } from '../src/renderer/src/store/plugins'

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
