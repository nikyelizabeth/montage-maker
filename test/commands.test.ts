import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COMMANDS, commandById, commandState, isCommandId, shortcutGroups, validateCommands, type CommandContext } from '../src/shared/commands'
import { MENU_MODEL, menuCommandIds, unresolvedMenuIds } from '../src/shared/menuModel'
import { registerCommand, runCommand, clearCommands, hasBinding } from '../src/renderer/src/store/commands'

const base: CommandContext = {
  locked: false,
  projectLocked: false,
  projectProtected: false,
  projectEncrypted: false,
  windowsOpen: false,
  workspace: 'montage',
  capabilities: { assistant: true, aiModels: true }
}
const state = (id: string, over: Partial<CommandContext> = {}) => commandState(commandById(id)!, { ...base, ...over })

test('command table is sound: unique ids, parsable accelerators, no global collisions', () => {
  assert.deepEqual(validateCommands(), [])
})

test('validateCommands catches duplicates and collisions', () => {
  const a = { ...COMMANDS[0] }
  const b = { ...COMMANDS[1], id: 'file.other', shortcut: a.shortcut ?? 'Mod+N' }
  const problems = validateCommands([a, a, b])
  assert.ok(problems.some((p) => p.startsWith('duplicate id')))
  assert.ok(problems.some((p) => p.includes('share')))
})

test('every menu entry resolves to a registered command; unresolved ids are reported', () => {
  const known = new Set(COMMANDS.map((c) => c.id))
  assert.deepEqual(unresolvedMenuIds(known), [])
  assert.deepEqual(unresolvedMenuIds(known, [{ id: 'x', label: 'X', items: [{ command: 'nope.nothing' }] }]), ['nope.nothing'])
})

test('a command appears at most once within one menu', () => {
  for (const m of MENU_MODEL) {
    const ids = menuCommandIds([m])
    assert.equal(new Set(ids).size, ids.length, m.id)
  }
})

test('local commands in menus only apply in the Montage workspace', () => {
  for (const id of menuCommandIds()) {
    const d = commandById(id)
    if (d?.local) assert.ok(d.needs?.includes('workspace:montage'), id)
  }
})

test('H6 menus: selection-dependent rows are disabled without a selection; other workspaces hide the timeline menus', () => {
  const dup = commandById('timeline.duplicate')!
  assert.deepEqual(commandState(dup, base), { visible: true, enabled: false, why: 'Select an item on the timeline first' })
  assert.equal(commandState(dup, { ...base, clipSelected: true }).enabled, true)
  assert.equal(commandState(dup, { ...base, workspace: 'library', clipSelected: true }).visible, false)
  assert.equal(commandState(commandById('timeline.split')!, base).enabled, true)
  for (const id of ['playback.stop', 'timeline.zoomIn', 'preview.playPause']) assert.equal(commandState(commandById(id)!, { ...base, workspace: 'jobs' }).visible, false, id)
})

test('H7 menus: Media, Security sign-out and Help shortcuts resolve; import follows the project lock; AI follows the capability', () => {
  const menu = (id: string) => menuCommandIds(MENU_MODEL.filter((m) => m.id === id))
  assert.deepEqual(menu('media'), ['media.importFiles', 'media.importFolder', 'workspace.library'])
  assert.ok(menu('security').includes('security.signOut'))
  assert.ok(menu('help').includes('help.shortcuts'))
  assert.equal(state('media.importFiles', { projectLocked: true }).enabled, false)
  assert.equal(state('media.importFiles', { workspace: 'library' }).enabled, true)
  assert.equal(state('security.signOut', { locked: true }).visible, false)
  assert.equal(state('ai.openAssistant', { capabilities: { assistant: false, aiModels: false } }).visible, false)
})

test('shortcut list is generated from the registry, formatted per platform, with no duplicates', () => {
  const win = shortcutGroups('win32')
  const rows = win.flatMap((g) => g.rows)
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
  assert.deepEqual(rows.find((r) => r.id === 'edit.redo')?.keys, ['Ctrl+Y', 'Ctrl+Shift+Z'])
  assert.ok(rows.some((r) => r.id === 'help.tutorial' && r.keys[0] === 'F1'))
  assert.ok(!rows.some((r) => r.id === 'file.cover'))
  const mac = shortcutGroups('darwin').flatMap((g) => g.rows)
  assert.notDeepEqual(mac.find((r) => r.id === 'file.save')?.keys, rows.find((r) => r.id === 'file.save')?.keys)
})

test('the command map document lists every command id', () => {
  const doc = readFileSync(new URL('../docs/spec/2026-11-03-ui-command-map.md', import.meta.url), 'utf8')
  for (const c of COMMANDS) assert.ok(doc.includes('`' + c.id + '`'), `${c.id} missing from the command map`)
})

test('descriptors name no project or path text', () => {
  for (const c of COMMANDS) assert.ok(!/\\|\.(mmproj|mp4|mov)\b/i.test(c.label + c.description), c.id)
})

test('locked app hides every command that needs unlocked', () => {
  for (const c of COMMANDS.filter((x) => x.needs?.includes('unlocked'))) assert.equal(commandState(c, { ...base, locked: true }).visible, false, c.id)
})

test('project lock state: writable items disabled, password items switch', () => {
  assert.equal(state('file.save').enabled, true)
  const locked = state('file.save', { projectLocked: true })
  assert.equal(locked.enabled, false)
  assert.equal(locked.why, 'The project is locked')
  assert.equal(state('project.unlock').visible, false)
  assert.equal(state('project.unlock', { projectLocked: true }).visible, true)
  assert.equal(state('project.protect').visible, true)
  assert.equal(state('project.protect', { projectProtected: true }).visible, false)
  assert.equal(state('project.lock').visible, false)
  assert.equal(state('project.lock', { projectProtected: true }).visible, true)
  assert.equal(state('project.lock', { projectProtected: true, projectLocked: true }).visible, false)
  assert.equal(state('file.saveUnencrypted').visible, false)
  assert.equal(state('file.saveUnencrypted', { projectEncrypted: true }).visible, true)
})

test('capability and workspace conditions', () => {
  assert.equal(state('ai.openAssistant').visible, true)
  assert.equal(state('ai.openAssistant', { capabilities: { assistant: false, aiModels: false } }).visible, false)
  assert.equal(state('view.focusPreview', { workspace: 'library' }).visible, false)
  assert.equal(state('window.dockAll').enabled, false)
  assert.equal(state('window.dockAll', { windowsOpen: true }).enabled, true)
})

test('checked comes from the supplied context only', () => {
  assert.equal(state('view.mixer').checked, undefined)
  assert.equal(state('view.mixer', { checked: { 'view.mixer': true } }).checked, true)
})

test('isCommandId is a closed list', () => {
  assert.equal(isCommandId('file.save'), true)
  assert.equal(isCommandId('file.nope'), false)
  assert.equal(isCommandId(42), false)
})

test('store: unknown ids are refused, last registration wins, unregister only removes its own', async () => {
  clearCommands()
  assert.throws(() => registerCommand('nope.nothing', { run: () => {} }))
  const calls: string[] = []
  const off1 = registerCommand('file.save', { run: () => void calls.push('a') })
  const off2 = registerCommand('file.save', { run: () => void calls.push('b') })
  assert.equal(await runCommand('file.save'), true)
  off1()
  assert.equal(hasBinding('file.save'), true)
  off2()
  assert.equal(hasBinding('file.save'), false)
  assert.equal(await runCommand('file.save'), false)
  assert.deepEqual(calls, ['b'])
  void MENU_MODEL
})
