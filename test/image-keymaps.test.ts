import test from 'node:test'
import assert from 'node:assert/strict'
import { COMMANDS, commandById } from '../src/shared/commands'
import { APP_COMMAND_IDS } from '../src/renderer/src/store/menuItems'
import {
  KEYMAP_PRESETS,
  applyOverlay,
  builtinPreset,
  exportKeymap,
  findConflicts,
  globalCommandForKey,
  importKeymap,
  stateFromPreset
} from '../src/renderer/src/store/keymap'

const IMAGE_IDS = ['workspace.image', 'image.editIn', 'image.rotateLeft', 'image.rotateRight', 'image.resetEdits']
const PRESETS = ['image-pixel', 'image-layout']

test('IMG-keymaps: the new Image Studio commands are registered once, flag-gated, and App-bound', () => {
  for (const id of ['image.rotateLeft', 'image.rotateRight', 'image.resetEdits']) {
    const c = commandById(id)
    assert.ok(c, `${id} is registered`)
    assert.deepEqual(c.needs, ['unlocked', 'image-studio'], `${id} is hidden while the imageStudio flag is off`)
    assert.equal(COMMANDS.filter((x) => x.id === id).length, 1, `${id} is registered once`)
    assert.ok(APP_COMMAND_IDS.includes(id), `${id} has an App binding`)
    assert.equal(c.shortcut, undefined, `${id} has no default key; presets bind it`)
  }
})

test('IMG-keymaps: both Image presets are selectable and only touch Image Studio commands', () => {
  for (const pid of PRESETS) {
    const p = builtinPreset(pid)
    assert.ok(p, `${pid} is a built-in preset`)
    assert.ok(KEYMAP_PRESETS.some((x) => x.id === pid))
    for (const id of Object.keys(p.overlay)) assert.ok(IMAGE_IDS.includes(id), `${pid} touches ${id}`)
    assert.equal(Object.keys(p.overlay).length, IMAGE_IDS.length, `${pid} binds every Image command`)
  }
})

test('IMG-keymaps: each Image preset applies with no key conflicts', () => {
  for (const pid of PRESETS) {
    const list = applyOverlay(COMMANDS, stateFromPreset(pid).overlay)
    assert.deepEqual(findConflicts(list), [], `${pid} conflicts`)
  }
})

test('IMG-keymaps: the Pixel preset rotates on Mod+[ and Mod+] and the Layout preset on Mod+Shift+Arrow', () => {
  const pixel = applyOverlay(COMMANDS, stateFromPreset('image-pixel').overlay)
  const layout = applyOverlay(COMMANDS, stateFromPreset('image-layout').overlay)
  const key = (ev: { key: string; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean }, list: typeof COMMANDS) =>
    globalCommandForKey({ key: ev.key, ctrlKey: !!ev.ctrlKey, altKey: !!ev.altKey, shiftKey: !!ev.shiftKey, metaKey: false }, 'win32', { typing: false, unlocked: true }, list)
  assert.equal(key({ key: '[', ctrlKey: true }, pixel), 'image.rotateLeft')
  assert.equal(key({ key: ']', ctrlKey: true }, pixel), 'image.rotateRight')
  assert.equal(key({ key: 'ArrowLeft', ctrlKey: true, shiftKey: true }, layout), 'image.rotateLeft')
  assert.equal(key({ key: 'ArrowRight', ctrlKey: true, shiftKey: true }, layout), 'image.rotateRight')
  assert.equal(key({ key: 'z', ctrlKey: true }, pixel), 'edit.undo', 'Mod+Z stays Undo, not reset')
})

test('IMG-keymaps: a locked workspace dispatches no Image key', () => {
  const pixel = applyOverlay(COMMANDS, stateFromPreset('image-pixel').overlay)
  const ev = { key: '[', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false }
  assert.equal(globalCommandForKey(ev, 'win32', { typing: false, unlocked: false }, pixel), null)
})

test('IMG-keymaps: an Image preset survives export and import unchanged', () => {
  const state = stateFromPreset('image-layout')
  const res = importKeymap(exportKeymap(state))
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.state.activePresetId, 'image-layout')
  assert.equal(res.state.overlay['image.rotateLeft']?.shortcut, 'Mod+Shift+Left')
})
