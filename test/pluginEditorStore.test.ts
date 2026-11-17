// DAW-E5a: renderer side of plugin editor windows (src/renderer/src/store/plugins.ts, components/music/PluginEditorsList.tsx):
// main's list is untrusted (checked field by field), which editor a command acts on, and the names the dock list shows.
import assert from 'node:assert/strict'
import test from 'node:test'
import { EDITOR_LIST_TIPS, EDITOR_NO_TARGET, EDITOR_REFUSAL, applyEditorList, editorKeyOf, editorNames, editorOf, editorTarget, editorToggle, focusedSlot, runEditorCommand, type EditorEntry } from '../src/renderer/src/store/plugins'
import { COMMANDS } from '../src/shared/commands'

test('editor list from main: keys parsed, unknown states / bad keys dropped; which editor a command acts on', () => {
  const k1 = editorKeyOf('trk1', 's1')!
  const km = editorKeyOf('@master', 'm1')!
  assert.equal(k1, 'pluginEditor:t.trk1:s1')
  assert.equal(km, 'pluginEditor:master:m1')
  assert.equal(editorKeyOf('../x', 's'), null)
  applyEditorList({ list: [{ key: k1, state: 'detached', bounds: {} }, { key: km, state: 'parked' }, { key: 'pluginEditor:t.a', state: 'parked' }, { key: k1, state: 'open' }, 7], notice: { key: k1, message: 'This plugin has no editor window.' } })
  assert.equal(editorOf('trk1', 's1')?.state, 'detached')
  assert.equal(editorOf('@master', 'm1')?.state, 'parked')
  assert.equal(editorOf('a', 'x'), undefined, 'bad key dropped')
  applyEditorList({ list: 'nope' })
  assert.equal(editorOf('trk1', 's1'), undefined, 'malformed reply = empty list')
  const list: EditorEntry[] = [
    { key: k1, chain: 'trk1', slotId: 's1', state: 'detached' },
    { key: km, chain: '@master', slotId: 'm1', state: 'parked' },
  ]
  assert.deepEqual(editorTarget('show', list, null), { chain: '@master', slotId: 'm1', key: km }, 'Show without a focused slot -> first docked editor')
  assert.deepEqual(editorTarget('show', list, { chain: 'trk2', slotId: 'x' }), { chain: 'trk2', slotId: 'x', key: 'pluginEditor:t.trk2:x' }, 'Show acts on the focused slot')
  assert.deepEqual(editorTarget('dock', list, { chain: '@master', slotId: 'm1' }), { chain: 'trk1', slotId: 's1', key: k1 }, 'Dock: focused one is already docked -> last shown one')
  assert.deepEqual(editorTarget('dock', list, { chain: 'trk1', slotId: 's1' }), { chain: 'trk1', slotId: 's1', key: k1 })
  assert.deepEqual(editorTarget('close', list, null), { chain: '@master', slotId: 'm1', key: km }, 'Close without focus -> the last one')
  assert.equal(editorTarget('dock', [], null), null)
  assert.equal(editorTarget('close', [], null), null)
})

test('dock list names: plugin from the slot, track name, "Master"; unknown -> generic', () => {
  const section = {
    tracks: [{ id: 'trk1', name: 'Bass', pluginSlots: [{ id: 's1', plugin: { format: 'VST3', uid: 'U', name: 'Mirage Stub Gain', vendor: 'M', version: '1', category: 'effect' }, bypass: false, mix: 1 }] }],
    master: { pluginSlots: [] },
  }
  const n = editorNames(section, { chain: 'trk1', slotId: 's1' })
  assert.equal(n.track, 'Bass')
  assert.equal(typeof n.plugin, 'string')
  assert.deepEqual(editorNames(section, { chain: '@master', slotId: 'zz' }), { plugin: 'Plugin', track: 'Master' })
  assert.deepEqual(editorNames(section, { chain: 'gone', slotId: 'zz' }), { plugin: 'Plugin', track: 'Track' })
})

test('FIX-DAW-E5a M2 / POLISH P4: Editor toggle keeps a fixed aria-label; pressed docks, else shows', () => {
  const shown = editorToggle('detached', 'Comp', 'Vox')
  assert.deepEqual(shown, {
    action: 'dock',
    pressed: true,
    title: 'Dock: hide the editor window and keep it in the Plugin editors list (the plugin keeps running)',
    label: 'Comp editor on Vox',
  })
  for (const st of ['parked', undefined] as const) {
    assert.deepEqual(editorToggle(st, 'Comp', 'Vox'), { action: 'show', pressed: false, title: 'Show the plugin editor window', label: 'Comp editor on Vox' }, String(st))
  }
})

test('FIX-DAW-E5a L2/L3/L4 / POLISH P3: one Dock tip for list + toggle; Ctrl K with nothing to act on tells the user', () => {
  assert.equal(EDITOR_REFUSAL['not-running'], 'The plugin is not running, so its editor cannot open. Play the song, then try again.')
  assert.ok(!/sync/i.test(EDITOR_REFUSAL['not-running']!))
  assert.deepEqual(EDITOR_LIST_TIPS, {
    dock: 'Dock: hide the editor window and keep it in the Plugin editors list (the plugin keeps running)',
    show: 'Show the plugin editor window',
    close: 'Close the window; the plugin keeps running',
  })
  applyEditorList({ list: [] })
  assert.equal(focusedSlot(), null)
  const said: string[] = []
  for (const cmd of ['show', 'dock', 'close'] as const) runEditorCommand(cmd, (t) => void said.push(t))
  assert.deepEqual(said, ["Open a track's Plugins dialog and pick a plugin first.", EDITOR_NO_TARGET.dock, EDITOR_NO_TARGET.close])
})

test('the three editor commands are in the registry (Ctrl K), music scope, no shortcut taken', () => {
  for (const id of ['music.pluginEditorShow', 'music.pluginEditorDock', 'music.pluginEditorClose']) {
    const c = COMMANDS.find((x) => x.id === id)
    assert.ok(c, id)
    assert.equal(c!.scope, 'music')
    assert.ok(!c!.shortcut, `${id} takes no shortcut`)
  }
})
