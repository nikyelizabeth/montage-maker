import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applySlotNotice, pluginChips, resetSlotRuntime, type SlotRuntime } from '../src/renderer/src/store/plugins'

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
    { type: 'Comp', bypass: false },
    { type: 'Gain', bypass: true },
    { type: 'Plugin', bypass: true }
  ])
  assert.deepEqual(pluginChips(undefined, runtime), [])
})
