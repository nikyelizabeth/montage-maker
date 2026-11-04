import test from 'node:test'
import assert from 'node:assert/strict'
import { assignMnemonics, firstIndex, lastIndex, mnemonicIndex, navKey, stepBar, stepIndex, stripMnemonicMarker, typeaheadIndex, type NavRow } from '../src/shared/menuNav'

test('assignMnemonics: unique letters, explicit marker wins, later labels fall back to another letter', () => {
  assert.deepEqual(assignMnemonics(['File', 'Edit', 'View', 'AI', 'Tools', 'Security', 'Window', 'Help']), ['f', 'e', 'v', 'a', 't', 's', 'w', 'h'])
  assert.deepEqual(assignMnemonics(['Window', 'Wa&rp', 'Wide']), ['w', 'r', 'i'])
  assert.deepEqual(assignMnemonics(['&Edit', 'Exit']), ['e', 'x'])
  assert.deepEqual(assignMnemonics(['aa', 'a']), ['a', ''])
})

test('mnemonicIndex and stripMnemonicMarker', () => {
  const m = assignMnemonics(['File', 'Edit'])
  assert.equal(mnemonicIndex(m, 'E'), 1)
  assert.equal(mnemonicIndex(m, 'z'), -1)
  assert.equal(mnemonicIndex(m, 'Enter'), -1)
  assert.equal(stripMnemonicMarker('Wa&rp'), 'Warp')
})

test('stepBar wraps and handles nothing focused', () => {
  assert.equal(stepBar(3, 2, 1), 0)
  assert.equal(stepBar(3, 0, -1), 2)
  assert.equal(stepBar(3, -1, 1), 0)
  assert.equal(stepBar(3, -1, -1), 2)
  assert.equal(stepBar(0, -1, 1), -1)
})

const rows: NavRow[] = [
  { label: 'New project' },
  { label: 'Open', sub: true },
  { label: '', separator: true },
  { label: 'Save', disabled: true },
  { label: 'Save as' },
  { label: 'Settings' }
]

test('stepIndex skips separators and disabled rows, wraps both ways', () => {
  assert.equal(stepIndex(rows, 1, 1), 4)
  assert.equal(stepIndex(rows, 5, 1), 0)
  assert.equal(stepIndex(rows, 0, -1), 5)
  assert.equal(stepIndex(rows, 4, -1), 1)
  assert.equal(stepIndex(rows, -1, 1), 0)
  assert.equal(stepIndex(rows, -1, -1), 5)
})

test('stepIndex: nothing selectable gives -1; first/last', () => {
  assert.equal(stepIndex([{ label: 'a', disabled: true }, { label: '', separator: true }], 0, 1), -1)
  assert.equal(stepIndex([], -1, 1), -1)
  assert.equal(firstIndex(rows), 0)
  assert.equal(lastIndex(rows), 5)
  assert.equal(firstIndex([{ label: 'x', disabled: true }, { label: 'y' }]), 1)
})

test('typeahead: prefix, cycling on a repeated letter, ignores disabled', () => {
  assert.equal(typeaheadIndex(rows, 0, 's'), 4)
  assert.equal(typeaheadIndex(rows, 4, 's'), 5)
  assert.equal(typeaheadIndex(rows, 5, 's'), 4)
  assert.equal(typeaheadIndex(rows, 0, 'ss'), 4)
  assert.equal(typeaheadIndex(rows, 4, 'save a'), 4)
  assert.equal(typeaheadIndex(rows, 0, 'save'), 4)
  assert.equal(typeaheadIndex(rows, 0, 'z'), -1)
  assert.equal(typeaheadIndex(rows, 0, ''), -1)
})

test('navKey: arrows, Home/End, Enter and Space', () => {
  const s = { rows, index: 0, depth: 0 }
  assert.deepEqual(navKey('ArrowDown', s), { type: 'focus', index: 1 })
  assert.deepEqual(navKey('ArrowUp', s), { type: 'focus', index: 5 })
  assert.deepEqual(navKey('Home', { ...s, index: 4 }), { type: 'focus', index: 0 })
  assert.deepEqual(navKey('End', s), { type: 'focus', index: 5 })
  assert.deepEqual(navKey('Enter', s), { type: 'activate', index: 0 })
  assert.deepEqual(navKey(' ', { ...s, index: 1 }), { type: 'openSub', index: 1 })
  assert.deepEqual(navKey('Enter', { ...s, index: 3 }), { type: 'none' })
  assert.deepEqual(navKey('Enter', { ...s, index: -1 }), { type: 'none' })
})

test('navKey: submenu rules', () => {
  const top = { rows, index: 1, depth: 0 }
  assert.deepEqual(navKey('ArrowRight', top), { type: 'openSub', index: 1 })
  assert.deepEqual(navKey('ArrowRight', { ...top, index: 0 }), { type: 'none' })
  assert.deepEqual(navKey('ArrowLeft', top), { type: 'none' })
  assert.deepEqual(navKey('ArrowLeft', { ...top, depth: 1 }), { type: 'closeSub' })
  assert.deepEqual(navKey('Escape', { ...top, depth: 2 }), { type: 'closeSub' })
  assert.deepEqual(navKey('Escape', top), { type: 'close' })
  assert.deepEqual(navKey('Tab', { ...top, depth: 1 }), { type: 'close' })
})

test('navKey: in a menu bar Left/Right at the top level move to the neighbour menu', () => {
  const bar = { rows, index: 0, depth: 0, inBar: true }
  assert.deepEqual(navKey('ArrowRight', bar), { type: 'sibling', dir: 1 })
  assert.deepEqual(navKey('ArrowLeft', bar), { type: 'sibling', dir: -1 })
  assert.deepEqual(navKey('ArrowRight', { ...bar, index: 1 }), { type: 'openSub', index: 1 })
  assert.deepEqual(navKey('ArrowLeft', { ...bar, depth: 1 }), { type: 'closeSub' })
})

test('navKey: letters use the type-ahead buffer, unknown keys are ignored', () => {
  const s = { rows, index: 0, depth: 0 }
  assert.deepEqual(navKey('s', s, 's'), { type: 'focus', index: 4 })
  assert.deepEqual(navKey('q', s, 'q'), { type: 'none' })
  assert.deepEqual(navKey('F5', s, ''), { type: 'none' })
})
