import test from 'node:test'
import assert from 'node:assert/strict'
import { commandForKey, shortcutTable, POPOUT_SHORTCUTS, NOT_DISPATCHED } from '../src/shared/shortcuts'
import { COMMANDS, commandById } from '../src/shared/commands'
import { acceleratorId } from '../src/shared/accelerator'

const ev = (key: string, m: { ctrl?: boolean; shift?: boolean; alt?: boolean; meta?: boolean } = {}) => ({
  key,
  ctrlKey: !!m.ctrl,
  shiftKey: !!m.shift,
  altKey: !!m.alt,
  metaKey: !!m.meta
})
const ok = { typing: false, unlocked: true }

test('dispatch table matches the old App.tsx handlers (Windows)', () => {
  const rows: [ReturnType<typeof ev>, string | null][] = [
    [ev('z', { ctrl: true }), 'edit.undo'],
    [ev('Z', { ctrl: true, shift: true }), 'edit.redo'],
    [ev('y', { ctrl: true }), 'edit.redo'],
    [ev('l', { ctrl: true }), 'security.lockNow'],
    [ev('F1'), 'help.tutorial'],
    [ev('n', { ctrl: true }), 'file.new'],
    [ev('o', { ctrl: true }), 'file.open'],
    [ev('s', { ctrl: true }), 'file.save'],
    [ev('S', { ctrl: true, shift: true }), 'file.saveAs'],
    [ev('n', { ctrl: true, shift: true }), 'browser.newPrivateWindow'], // BW2: was unbound
    [ev('s', { ctrl: true, alt: true }), null],
    [ev('z'), null],
    [ev('F2'), null] // TopBar owns rename
  ]
  for (const [e, id] of rows) assert.equal(commandForKey(e, 'win32', ok), id, JSON.stringify(e))
})

test('macOS uses Cmd, not Ctrl', () => {
  assert.equal(commandForKey(ev('s', { meta: true }), 'darwin', ok), 'file.save')
  assert.equal(commandForKey(ev('s', { ctrl: true }), 'darwin', ok), null)
})

test('text fields keep their own undo/redo, other shortcuts still work', () => {
  const typing = { typing: true, unlocked: true }
  assert.equal(commandForKey(ev('z', { ctrl: true }), 'win32', typing), null)
  assert.equal(commandForKey(ev('s', { ctrl: true }), 'win32', typing), 'file.save')
})

test('nothing dispatches while locked or gated', () => {
  for (const e of [ev('z', { ctrl: true }), ev('l', { ctrl: true }), ev('F1'), ev('s', { ctrl: true })])
    assert.equal(commandForKey(e, 'win32', { typing: false, unlocked: false }), null)
})

test('pop-out subset only offers the allowed ids', () => {
  assert.equal(commandForKey(ev('s', { ctrl: true }), 'win32', ok, POPOUT_SHORTCUTS), null)
  assert.equal(commandForKey(ev('z', { ctrl: true }), 'win32', ok, POPOUT_SHORTCUTS), 'edit.undo')
  for (const id of POPOUT_SHORTCUTS) assert.ok(commandById(id), id)
})

test('conflict: no two global accelerators collide; every dispatched id is bound-able', () => {
  const seen = new Map<string, string>()
  for (const { id, acc } of shortcutTable()) {
    const k = acceleratorId(acc)
    assert.equal(seen.get(k), undefined, `${k} used by ${seen.get(k)} and ${id}`)
    seen.set(k, id)
  }
  for (const id of NOT_DISPATCHED) assert.ok(commandById(id), id)
  assert.ok(COMMANDS.filter((c) => c.local).every((c) => !shortcutTable().some((e) => e.id === c.id)))
})
