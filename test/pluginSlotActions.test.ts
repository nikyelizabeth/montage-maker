// DAW-E4a2 cp2: the plugin slot settings UI. Notices per slot state (missing / version-differs / not restored / old settings
// kept), the five registry commands, and the setPluginSlots payloads of Apply saved settings, Discard old settings, Relink and
// Load preset (other entries, corrupt ones included, carried over unchanged).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement as h } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { COMMANDS, commandById } from '../src/shared/commands'
import { STATE_NOT_RESTORED_NOTICE, makeBlob, newSlot, readSlot, relinkSlot, slotView, withState, type PluginSlot } from '../src/shared/plugins/pluginState'
import {
  SLOT_ACTIONS, SLOT_ACTION_COMMAND, SLOT_ACTION_LABEL, applySavedEdit, discardOldEdit, installedFromRows, loadPresetEdit, relinkEdit, relinkOptions,
  runSlotAction, slotActions, slotNotices,
} from '../src/shared/plugins/slotActions'
import type { PluginDescription, PluginRow } from '../src/shared/plugins/scan'

;(globalThis as unknown as { window: unknown }).window = { api: { ops: {}, library: { op: async () => ({}) } } }
const { applySlotNotice, resetSlotRuntime, parsePresetList, slotRuntime } = await import('../src/renderer/src/store/plugins')
const { SlotSettingsNotices, slotMenuEntries } = await import('../src/renderer/src/components/music/PluginSlotSettings')

const STUB: PluginDescription = { uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Mirage Stub Gain', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'VST3', category: 'effect', layouts: [] }
const STUB2: PluginDescription = { ...STUB, version: '2.0.0' }
const OTHER: PluginDescription = { ...STUB, uid: '00112233445566778899AABBCCDDEEFF', name: 'Mirage Stub Gain', vendor: 'Montage Mirage Test' }
const BYTES = new TextEncoder().encode('gain=0.25')
const CORRUPT = { v: 1, id: 'bad', plugin: 'nope' }

const withBlob = (id: string, version = '1.0.0'): PluginSlot => withState(newSlot(id, STUB), makeBlob(BYTES, version))
const viewOf = (s: PluginSlot, installed: PluginDescription[]) => slotView(readSlot(s), installed)

test('notices per state: missing -> Relink, version differs -> Apply saved settings, not restored, old settings kept -> Discard', () => {
  const s = withBlob('a')
  assert.deepEqual(slotNotices(s, viewOf(s, [STUB]), null), [])
  const missing = slotNotices(s, viewOf(s, []), null)
  assert.equal(missing.length, 1)
  assert.equal(missing[0]!.action, 'relink')
  assert.match(missing[0]!.text, /^Missing plugin: Mirage Stub Gain .*Audio passes through/)
  const differs = slotNotices(s, viewOf(s, [STUB2]), null)
  assert.equal(differs[0]!.action, 'applySaved')
  assert.match(differs[0]!.text, /version 1\.0\.0 \(installed: 2\.0\.0\)/)
  const failed = slotNotices(s, viewOf(s, [STUB]), `Mirage Stub Gain: ${STATE_NOT_RESTORED_NOTICE}`)
  assert.deepEqual(failed.map((n) => [n.kind, n.action]), [['settings', null]])
  const relinked = relinkSlot(s, OTHER)
  assert.ok(relinked.ok)
  const prev = slotNotices(relinked.slot, viewOf(relinked.slot, [OTHER]), null)
  assert.deepEqual(prev.map((n) => [n.kind, n.action]), [['previous', 'discardOld']])

  // rendered with the shared Notice + Button; texts and test ids present
  const out = html(h(SlotSettingsNotices, { chain: 't1', slot: s, view: viewOf(s, [STUB2]), settings: `Mirage Stub Gain: ${STATE_NOT_RESTORED_NOTICE}` }))
  assert.ok(out.includes('data-testid="plugin-slot-notice-status"') && out.includes('data-testid="plugin-slot-notice-settings"'))
  assert.ok(out.includes('>Apply saved settings</button>') && out.includes('could not be restored'))
  assert.ok(out.includes('ui-btn'), 'shared Button')
})

test('actions per slot and the slot menu entries', () => {
  const s = withBlob('a')
  assert.deepEqual(slotActions(s, viewOf(s, [STUB])), ['savePreset', 'loadPreset'])
  assert.deepEqual(slotActions(newSlot('b', STUB), viewOf(newSlot('b', STUB), [STUB])), ['loadPreset'], 'no settings yet: nothing to save')
  assert.deepEqual(slotActions(s, viewOf(s, [])), ['relink'])
  assert.deepEqual(slotActions(s, viewOf(s, [STUB2])), ['applySaved', 'savePreset', 'loadPreset'])
  assert.deepEqual(slotActions(null, slotView(readSlot(CORRUPT), [STUB])), [])
  // DAW-E7d: every slot menu ends with the lane entries ("Automate dry/wet"; an instrument: "Automate level")
  assert.deepEqual(slotMenuEntries('t1', s, viewOf(s, [])).map((e) => e.label), ['Relink plugin...', 'Automate dry/wet'])
})

test('the five commands are in the registry (Ctrl K), music scope, behind the Music Studio needs', () => {
  for (const a of SLOT_ACTIONS) {
    const c = commandById(SLOT_ACTION_COMMAND[a])
    assert.ok(c, a)
    // UIREVIEW-DAW-E4a L3: every Ctrl K label says "plugin"; the in-row labels stay short (the plugin is named next to them)
    assert.match(c!.label, /plugin/i, a)
    assert.equal(c!.label.replace(' plugin settings', ' settings'), SLOT_ACTION_LABEL[a])
    assert.ok(c!.needs?.includes('unlocked') && c!.needs?.includes('studio:music+combined'), a)
  }
  // + DAW-E5a: music.pluginEditorShow / Dock / Close (pluginEditorStore.test.ts)
  assert.equal(COMMANDS.filter((c) => c.id.startsWith('music.plugin') && c.id !== 'music.pluginBrowser' && !c.id.startsWith('music.pluginEditor')).length, 5)
  assert.equal(COMMANDS.filter((c) => c.id.startsWith('music.pluginEditor')).length, 3)
})

test('payloads: apply / discard / relink / load preset change one slot; corrupt entries carried byte for byte', () => {
  const chain = [withBlob('a'), CORRUPT, withBlob('c')]
  const apply = applySavedEdit(chain, 'a')
  assert.ok(apply.ok)
  assert.equal((apply.slots[0] as PluginSlot).applyAnyway, true)
  assert.equal(apply.slots[1], CORRUPT)
  assert.equal(apply.slots[2], chain[2])

  const rel = relinkEdit(chain, 'a', OTHER)
  assert.ok(rel.ok)
  const r0 = rel.slots[0] as PluginSlot
  assert.equal(r0.plugin.uid, OTHER.uid)
  assert.equal(r0.state, undefined)
  assert.deepEqual(r0.previous?.state, (chain[0] as PluginSlot).state, 'old blob kept in previous')
  // a second relink while the old settings are kept is refused with relinkSlot's text
  const blocked = relinkEdit(rel.slots.map((x, i) => (i === 0 ? withState(r0, makeBlob(BYTES, '1.0.0')) : x)), 'a', { ...STUB, uid: 'FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF' })
  assert.deepEqual(blocked, { ok: false, reason: 'This slot still keeps the settings of an earlier plugin. Discard them first.' })

  const disc = discardOldEdit(rel.slots, 'a')
  assert.ok(disc.ok)
  assert.equal((disc.slots[0] as PluginSlot).previous, undefined)

  const blob = makeBlob(new TextEncoder().encode('gain=0.75'), '1.0.0')
  const load = loadPresetEdit(apply.slots, 'a', blob, 'Loud')
  assert.ok(load.ok)
  assert.equal(load.label, 'Load preset Loud')
  assert.deepEqual((load.slots[0] as PluginSlot).state, blob)
  assert.equal((load.slots[0] as PluginSlot).applyAnyway, undefined, 'a loaded preset clears applyAnyway')

  assert.deepEqual(applySavedEdit(chain, 'zz'), { ok: false, reason: 'That plugin slot is no longer there.' })
  assert.deepEqual(applySavedEdit(chain, 'bad'), { ok: false, reason: 'That plugin slot is no longer there.' }, 'corrupt slots are never edited')

  // every payload is accepted by the model (one setPluginSlots each)
  let s: MusicSection = emptyMusicSection()
  const add = applyMusicCommand(s, { op: 'addTrack', id: 't1', name: 'Vox' })
  assert.ok(add.ok)
  if (add.ok) s = add.section
  const put = applyMusicCommand(s, { op: 'setPluginSlots', target: 't1', slots: [withBlob('a')] })
  assert.ok(put.ok)
  if (put.ok) s = put.section
  for (const e of [applySavedEdit, discardOldEdit].map((f) => f(s.tracks[0]!.pluginSlots, 'a'))) {
    assert.ok(e.ok)
    if (e.ok) assert.ok(applyMusicCommand(s, { op: 'setPluginSlots', target: 't1', slots: e.slots, label: e.label }).ok)
  }
})

test('runSlotAction: prefers the focused slot, falls back to the first that offers it, else none', () => {
  const chain = [withBlob('a'), withBlob('b', '0.9.0')]
  assert.deepEqual(runSlotAction('applySaved', chain, [STUB]), { kind: 'edit', edit: applySavedEdit(chain, 'b') })
  assert.deepEqual(runSlotAction('loadPreset', chain, [STUB], 'b'), { kind: 'panel', panel: { action: 'loadPreset', slotId: 'b' } })
  assert.deepEqual(runSlotAction('relink', chain, [STUB]), { kind: 'none' })
  assert.deepEqual(runSlotAction('relink', chain, []), { kind: 'panel', panel: { action: 'relink', slotId: 'a' } })
  assert.deepEqual(relinkOptions(chain, 'a', [OTHER, { ...OTHER, uid: 'X1', category: 'instrument' }]).map((d) => d.uid), [OTHER.uid])
})

test('scan rows -> installed: usable rows only, uid from the key', () => {
  const rows = [
    { key: 'C:\\x.vst3:ABCDEF0123456789ABCDEF0123456789', name: 'Mirage Stub Gain', vendor: 'V', version: '1.0.0', category: 'effect', status: 'ok' },
    { key: 'k:Q', name: 'Q', vendor: '', version: '', category: 'effect', status: 'quarantined' },
    { key: 'k:N', name: 'N', vendor: '', version: '', category: null, status: 'ok' },
  ] as unknown as PluginRow[]
  assert.deepEqual(installedFromRows(rows).map((d) => [d.uid, d.category]), [['ABCDEF0123456789ABCDEF0123456789', 'effect']])
})

test('store: a settings notice keeps the slot state; a state event keeps the settings notice; preset list checked', () => {
  resetSlotRuntime()
  const name = (): string => 'Vox'
  applySlotNotice({ chain: 't1', slotId: 'a', state: 'running', pluginName: 'G', message: null, forcedBypass: false, latency: 64 }, name)
  applySlotNotice({ chain: 't1', slotId: 'a', state: 'ready', pluginName: 'G', message: `G: ${STATE_NOT_RESTORED_NOTICE}`, stateNotice: true }, name)
  assert.deepEqual([slotRuntime('t1', 'a')?.state, slotRuntime('t1', 'a')?.latency, slotRuntime('t1', 'a')?.settings], ['running', 64, `G: ${STATE_NOT_RESTORED_NOTICE}`])
  // a later running-state event keeps the settings text; a null settings notice clears it
  applySlotNotice({ chain: 't1', slotId: 'a', state: 'bypassed', pluginName: 'G', message: null, latency: 0 }, name)
  assert.deepEqual([slotRuntime('t1', 'a')?.state, slotRuntime('t1', 'a')?.settings], ['bypassed', `G: ${STATE_NOT_RESTORED_NOTICE}`])
  applySlotNotice({ chain: 't1', slotId: 'a', state: 'ready', pluginName: 'G', message: null, stateNotice: true }, name)
  assert.deepEqual([slotRuntime('t1', 'a')?.state, slotRuntime('t1', 'a')?.settings], ['bypassed', null])
  assert.deepEqual(parsePresetList({ ok: true, presets: [{ id: 'p1', name: 'Loud', pluginVersion: '1.0.0' }, { id: 5 }] }), { ok: true, presets: [{ id: 'p1', name: 'Loud', pluginVersion: '1.0.0' }] })
  assert.deepEqual(parsePresetList({ ok: false, error: 'This project is protected.' }), { ok: false, error: 'This project is protected.' })
  assert.deepEqual(parsePresetList(null), { ok: false, error: 'The presets could not be read.' })
})
