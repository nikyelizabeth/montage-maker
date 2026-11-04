import { test } from 'node:test'
import assert from 'node:assert/strict'
import { acceleratorId, formatAccelerator, matchesEvent, parseAccelerator, toElectronAccelerator, type Accelerator, type KeyEventLike } from '../src/shared/accelerator'

const P = (s: string): Accelerator => parseAccelerator(s)!
const ev = (key: string, mods: Partial<KeyEventLike> = {}): KeyEventLike => ({ key, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...mods })

test('parse: modifiers, aliases and keys', () => {
  assert.deepEqual(P('Ctrl+Shift+p'), { mod: false, ctrl: true, alt: false, shift: true, meta: false, key: 'P' })
  assert.equal(P('CmdOrCtrl+S').mod, true)
  assert.equal(P('Esc').key, 'Escape')
  assert.equal(P('f2').key, 'F2')
  assert.equal(P('Alt+Left').key, 'ArrowLeft')
  assert.equal(P('Space').key, 'Space')
  assert.equal(P('Ctrl++').key, '+')
  assert.equal(P('Ctrl+=').key, '=')
})

test('parse rejects bad input', () => {
  for (const bad of ['', 'Ctrl+', '+Ctrl', 'Ctrl+Ctrl+S', 'Ctrl+Foo', 'Ctrl+Shift', 'F25', 'a'.repeat(50), 'Ctrl+S+T']) assert.equal(parseAccelerator(bad), null, bad)
  assert.equal(parseAccelerator(5 as unknown as string), null)
})

test('match: exact modifiers only', () => {
  const save = P('CmdOrCtrl+S')
  assert.ok(matchesEvent(save, ev('s', { ctrlKey: true }), 'win32'))
  assert.ok(matchesEvent(save, ev('S', { ctrlKey: true }), 'linux'))
  assert.ok(!matchesEvent(save, ev('s', { ctrlKey: true, shiftKey: true }), 'win32'))
  assert.ok(!matchesEvent(save, ev('s', { ctrlKey: true, altKey: true }), 'win32'))
  assert.ok(!matchesEvent(save, ev('s'), 'win32'))
  assert.ok(!matchesEvent(save, ev('s', { metaKey: true }), 'win32'))
  assert.ok(matchesEvent(save, ev('s', { metaKey: true }), 'darwin'))
  assert.ok(!matchesEvent(save, ev('s', { ctrlKey: true }), 'darwin'))
  assert.ok(matchesEvent(P('Ctrl+Shift+S'), ev('S', { ctrlKey: true, shiftKey: true }), 'win32'))
  assert.ok(!matchesEvent(P('Ctrl+Shift+S'), ev('s', { ctrlKey: true }), 'win32'))
})

test('match: plain keys, function keys, space, symbols typed with Shift', () => {
  assert.ok(matchesEvent(P('F2'), ev('F2'), 'win32'))
  assert.ok(!matchesEvent(P('F2'), ev('F2', { ctrlKey: true }), 'win32'))
  assert.ok(matchesEvent(P('Space'), ev(' '), 'win32'))
  assert.ok(matchesEvent(P('Escape'), ev('Escape'), 'win32'))
  assert.ok(matchesEvent(P('Ctrl++'), ev('+', { ctrlKey: true, shiftKey: true }), 'win32'))
  assert.ok(!matchesEvent(P('Shift+S'), ev('s'), 'win32'))
  assert.ok(!matchesEvent(P('S'), ev('S', { shiftKey: true }), 'win32'))
})

test('format per platform', () => {
  assert.equal(formatAccelerator(P('CmdOrCtrl+Shift+P'), 'win32'), 'Ctrl+Shift+P')
  assert.equal(formatAccelerator(P('CmdOrCtrl+Shift+P'), 'darwin'), '⇧⌘P')
  assert.equal(formatAccelerator(P('Alt+Left'), 'win32'), 'Alt+Left')
  assert.equal(formatAccelerator(P('Delete'), 'linux'), 'Del')
  assert.equal(formatAccelerator(P('F11'), 'win32'), 'F11')
})

test('electron string and id', () => {
  assert.equal(toElectronAccelerator(P('Mod+Shift+S')), 'CmdOrCtrl+Shift+S')
  assert.equal(toElectronAccelerator(P('Ctrl++')), 'Ctrl+Plus')
  assert.equal(acceleratorId(P('Shift+Ctrl+S')), acceleratorId(P('Ctrl+Shift+s')))
  assert.notEqual(acceleratorId(P('Ctrl+S')), acceleratorId(P('CmdOrCtrl+S')))
})
