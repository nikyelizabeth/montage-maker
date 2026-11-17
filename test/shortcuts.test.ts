import test from 'node:test'
import assert from 'node:assert/strict'
import {
  commandForKey,
  shortcutTable,
  POPOUT_SHORTCUTS,
  NOT_DISPATCHED,
  reservedAcceleratorReason,
  rebindProblem,
  popoutCommandForKey,
  KEYMAP_FILE_MAX_CHARS,
  KEYMAP_FILE_PRESETS,
  acceptSettingsKeymap,
  applyKeymapFile,
  createKeymapFileSession,
  exportKeymapFile,
  keymapFileConflicts,
  previewKeymapFile,
  resetKeymapFile,
  stateFromFilePreset,
  undoKeymapFile
} from '../src/shared/shortcuts'
import { COMMANDS, commandById } from '../src/shared/commands'
import { acceleratorId } from '../src/shared/accelerator'
import { applyOverlay, setBinding, stateFromPreset } from '../src/renderer/src/store/keymap'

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

test('conflict: no two colliding-scope accelerators share a chord; every dispatched id is bound-able', () => {
  // Scopes collide when equal or either is global (same rule as validateCommands / findConflicts).
  // Video-scoped J/K/L shuttle may share a bare key with music-scoped commands (e.g. L).
  const byKey = new Map<string, { id: string; scope: string }[]>()
  for (const { id, acc, scope } of shortcutTable()) {
    const k = acceleratorId(acc)
    const rows = byKey.get(k) ?? []
    rows.push({ id, scope })
    byKey.set(k, rows)
  }
  for (const [k, rows] of byKey) {
    for (let i = 0; i < rows.length; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        const a = rows[i]!
        const b = rows[j]!
        const collide = a.scope === b.scope || a.scope === 'global' || b.scope === 'global'
        assert.equal(collide, false, `${k} used by ${a.id} (${a.scope}) and ${b.id} (${b.scope})`)
      }
    }
  }
  for (const id of NOT_DISPATCHED) assert.ok(commandById(id), id)
  assert.ok(COMMANDS.filter((c) => c.local).every((c) => !shortcutTable().some((e) => e.id === c.id)))
})

test('reserved/platform keys are refused; ordinary chords are allowed', () => {
  assert.match(reservedAcceleratorReason('Alt+F4', 'win32') ?? '', /reserved/i)
  assert.match(reservedAcceleratorReason('Alt+Tab', 'win32') ?? '', /reserved/i)
  assert.match(reservedAcceleratorReason('Mod+Q', 'darwin') ?? '', /reserved/i)
  assert.match(reservedAcceleratorReason('Mod+Tab', 'darwin') ?? '', /reserved/i)
  assert.match(reservedAcceleratorReason('Alt+F4', 'linux') ?? '', /reserved/i)
  assert.equal(reservedAcceleratorReason('Mod+S', 'win32'), null)
  assert.equal(reservedAcceleratorReason('Mod+Alt+S', 'darwin'), null)
  assert.match(reservedAcceleratorReason('NotAKey', 'win32') ?? '', /valid/i)
})

test('rebindProblem: reserved and scope conflicts; free chord OK', () => {
  assert.match(rebindProblem('Alt+F4', 'win32', COMMANDS, 'file.save') ?? '', /reserved/i)
  assert.match(rebindProblem('Mod+O', 'win32', COMMANDS, 'file.save') ?? '', /file\.open/)
  assert.equal(rebindProblem('Mod+Alt+S', 'win32', COMMANDS, 'file.save'), null)
})

test('overlay remaps dispatch; reset restores default; typing still keeps edit.*', () => {
  const remapped = applyOverlay(COMMANDS, { 'file.save': { shortcut: 'Mod+Alt+S' } })
  const table = shortcutTable(remapped)
  assert.equal(commandForKey(ev('s', { ctrl: true }), 'win32', ok, undefined, table), null)
  assert.equal(commandForKey(ev('s', { ctrl: true, alt: true }), 'win32', ok, undefined, table), 'file.save')
  assert.equal(commandForKey(ev('z', { ctrl: true }), 'win32', { typing: true, unlocked: true }, undefined, table), null)
  assert.equal(commandForKey(ev('s', { ctrl: true, alt: true }), 'win32', { typing: true, unlocked: true }, undefined, table), 'file.save')

  let state = stateFromPreset('default')
  state = setBinding(state, 'file.save', { shortcut: 'Mod+Alt+S' })
  assert.equal(state.activePresetId, 'custom')
  state = setBinding(state, 'file.save', null)
  assert.equal(state.activePresetId, 'default')
  assert.equal(Object.keys(state.overlay).length, 0)
  const restored = shortcutTable(applyOverlay(COMMANDS, state.overlay))
  assert.equal(commandForKey(ev('s', { ctrl: true }), 'win32', ok, undefined, restored), 'file.save')
})

test('popoutCommandForKey uses effective bindings for the allowed subset only', () => {
  const remapped = applyOverlay(COMMANDS, {
    'edit.undo': { shortcut: 'Mod+Alt+Z' },
    'file.save': { shortcut: 'Mod+Alt+S' }
  })
  assert.equal(popoutCommandForKey(ev('z', { ctrl: true }), 'win32', ok, remapped), null)
  assert.equal(popoutCommandForKey(ev('z', { ctrl: true, alt: true }), 'win32', ok, remapped), 'edit.undo')
  assert.equal(popoutCommandForKey(ev('s', { ctrl: true, alt: true }), 'win32', ok, remapped), null)
  assert.equal(popoutCommandForKey(ev('z', { ctrl: true, alt: true }), 'win32', { typing: false, unlocked: false }, remapped), null)
})

test('KEYMAP_FILE_PRESETS: five neutral tables, known ids, no conflicts', () => {
  assert.equal(KEYMAP_FILE_PRESETS.length, 5)
  assert.deepEqual(
    KEYMAP_FILE_PRESETS.map((p) => p.id),
    ['default', 'video-nle', 'color-timeline', 'page-timeline', 'music-production']
  )
  for (const p of KEYMAP_FILE_PRESETS) {
    assert.equal(/premiere|resolve|pro\s*tools|logic|ableton|final\s*cut/i.test(p.name), false, p.name)
    const list = applyOverlay(COMMANDS, p.overlay)
    assert.equal(keymapFileConflicts(list).length, 0, p.id)
    for (const id of Object.keys(p.overlay)) assert.ok(COMMANDS.some((c) => c.id === id), `${p.id} ${id}`)
  }
})

test('previewKeymapFile: oversized / garbage / path / prototype refused', () => {
  assert.equal(previewKeymapFile('').ok, false)
  assert.equal(previewKeymapFile('x'.repeat(KEYMAP_FILE_MAX_CHARS + 1)).ok, false)
  assert.equal(previewKeymapFile('not-json').ok, false)
  assert.equal(previewKeymapFile('{"version":99,"activePresetId":"default","overlay":{}}').ok, false)
  const pathful = previewKeymapFile(
    JSON.stringify({ version: 1, activePresetId: 'default', overlay: {}, path: 'C:\\\\evil.json' })
  )
  assert.equal(pathful.ok, false)
  if (!pathful.ok) assert.match(pathful.error, /path|URL/i)
  const proto = previewKeymapFile('{"version":1,"activePresetId":"default","overlay":{},"__proto__":{"x":1}}')
  assert.equal(proto.ok, false)
  if (!proto.ok) assert.match(proto.error, /reserved/i)
  const ctor = previewKeymapFile(
    JSON.stringify({
      version: 1,
      activePresetId: 'default',
      overlay: { constructor: { shortcut: 'Mod+S' } }
    })
  )
  assert.equal(ctor.ok, false)
})

test('previewKeymapFile surfaces conflicts without applying; apply/undo/reset are atomic', () => {
  const bad = exportKeymapFile({
    version: 1,
    activePresetId: 'custom',
    overlay: { 'file.save': { shortcut: 'Mod+O' } }
  })
  const preview = previewKeymapFile(bad)
  assert.equal(preview.ok, true)
  if (!preview.ok) return
  assert.ok(preview.conflicts.length > 0)
  let session = createKeymapFileSession(stateFromFilePreset('music-production'))
  const before = session.current.activePresetId
  const refused = applyKeymapFile(session, preview)
  assert.equal(refused.ok, false)
  assert.equal(session.current.activePresetId, before)

  const good = previewKeymapFile(exportKeymapFile(stateFromFilePreset('video-nle')))
  assert.equal(good.ok, true)
  if (!good.ok) return
  assert.equal(good.conflicts.length, 0)
  const applied = applyKeymapFile(session, good)
  assert.equal(applied.ok, true)
  if (!applied.ok) return
  session = applied.session
  assert.equal(session.current.activePresetId, 'video-nle')
  session = undoKeymapFile(session)
  assert.equal(session.current.activePresetId, 'music-production')
  session = resetKeymapFile(session)
  assert.equal(session.current.activePresetId, 'default')
  assert.deepEqual(session.current.overlay, {})
  session = undoKeymapFile(session)
  assert.equal(session.current.activePresetId, 'music-production')
})

test('acceptSettingsKeymap cleans valid maps and refuses polluted settings blobs', async () => {
  const okMap = acceptSettingsKeymap({
    version: 1,
    activePresetId: 'pro-audio',
    overlay: { 'music.metronomeToggle': { shortcut: 'Mod+M' } }
  })
  assert.ok(okMap)
  assert.equal(okMap?.overlay['music.metronomeToggle']?.shortcut, 'Mod+M')
  assert.equal(acceptSettingsKeymap({ version: 1, path: '/tmp/x', overlay: {} }), null)
  assert.equal(
    acceptSettingsKeymap(JSON.parse('{"version":1,"activePresetId":"default","overlay":{},"__proto__":{"a":1}}')),
    null
  )
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = await import('node:path')
  process.env.MM_STUB_USERDATA = mkdtempSync(path.join(tmpdir(), 'mm-keymap-files-'))
  const { normalizeUi } = await import('../src/main/settings')
  const kept = normalizeUi({
    keymap: { version: 1, activePresetId: 'default', overlay: { 'file.save': { shortcut: 'Mod+Alt+S' } } }
  })
  assert.equal(kept.keymap?.overlay['file.save']?.shortcut, 'Mod+Alt+S')
  const refused = normalizeUi({
    keymap: { version: 1, activePresetId: 'default', overlay: {}, href: 'https://evil.example' } as never
  })
  assert.equal(refused.keymap, undefined)
})
