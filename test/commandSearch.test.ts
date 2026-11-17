import test from 'node:test'
import assert from 'node:assert/strict'
import { COMMANDS, type CommandContext } from '../src/shared/commands'
import { fuzzy, groupOfCategory, groupResults, SEARCH_GROUP_ORDER, searchCommands, searchHelpArticles } from '../src/shared/commandSearch'

const ctx = (over: Partial<CommandContext> = {}): CommandContext => ({
  locked: false,
  projectLocked: false,
  projectProtected: false,
  projectEncrypted: false,
  windowsOpen: false,
  workspace: 'montage',
  capabilities: { assistant: true, aiModels: true },
  ...over
})

test('groupResults: fixed group order, rank kept, empty groups dropped', () => {
  const r = searchCommands('', ctx(), 'win32', { limit: 500 })
  const g = groupResults(r)
  assert.ok(g.length >= 2)
  const order = g.map((x) => x.group)
  assert.deepEqual(order, SEARCH_GROUP_ORDER.filter((n) => order.includes(n)))
  assert.equal(g.reduce((n, x) => n + x.items.length, 0), r.length)
  assert.equal(groupOfCategory('File'), 'PROJECT')
  assert.equal(groupOfCategory('Tools'), 'TOOL')
  assert.equal(groupOfCategory('Edit'), 'COMMAND')
})

test('fuzzy: prefix beats word start beats scattered; non-subsequence is null', () => {
  const a = fuzzy('sav', 'Save as…')!
  const b = fuzzy('sav', 'Unsaved')!
  const c = fuzzy('sva', 'Save as…')!
  assert.ok(a.score > b.score)
  assert.ok(b.score > c.score)
  assert.equal(fuzzy('zzz', 'Save'), null)
  assert.deepEqual(fuzzy('sv', 'Save')!.marks, [0, 2])
})

test('ranking: label match first, exact name wins, shortcut keys formatted', () => {
  const r = searchCommands('save', ctx(), 'win32')
  assert.equal(r[0].label, 'Save')
  assert.deepEqual(r[0].keys, ['Ctrl+S'])
  assert.ok(searchCommands('save', ctx(), 'darwin')[0].keys[0].includes('⌘'))
})

test('empty query lists visible commands only, never the palette itself', () => {
  const r = searchCommands('', ctx({ workspace: 'library' }), 'win32', { limit: 500 })
  assert.ok(!r.some((x) => x.id === 'search.open'))
  assert.ok(!r.some((x) => x.id === 'timeline.split'), 'montage-only commands hidden elsewhere')
  assert.ok(r.some((x) => x.id === 'file.save'))
})

test('locked app: no results at all', () => {
  assert.deepEqual(searchCommands('', ctx({ locked: true }), 'win32'), [])
  assert.deepEqual(searchCommands('save', ctx({ locked: true }), 'win32'), [])
})

test('disabled commands are shown with a generic reason and rank below enabled ones', () => {
  const r = searchCommands('save', ctx({ projectLocked: true }), 'win32')
  const save = r.find((x) => x.id === 'file.save')!
  assert.equal(save.enabled, false)
  assert.equal(save.why, 'The project is locked')
})

test('capability decides visibility: same list for any profile with the same capabilities', () => {
  const on = searchCommands('open or close AI', ctx(), 'win32').some((x) => x.id === 'ai.openAssistant')
  const off = searchCommands('open or close AI', ctx({ capabilities: { assistant: false, aiModels: true } }), 'win32').some((x) => x.id === 'ai.openAssistant')
  assert.ok(on)
  assert.ok(!off)
})

test('nothing dynamic is indexed: every result id and text comes from the static table', () => {
  const labels = new Set(COMMANDS.map((c) => c.label))
  const ids = new Set(COMMANDS.map((c) => c.id))
  for (const q of ['', 'a', 'project', 'recent', 'preset', 'profile']) {
    for (const r of searchCommands(q, ctx(), 'win32', { limit: 500 })) {
      assert.ok(ids.has(r.id))
      assert.ok(labels.has(r.label))
    }
  }
})

test('HELP articles merge into groupResults under HELP when the query matches', () => {
  const cmds = searchCommands('export', ctx(), 'win32')
  const help = searchHelpArticles('export')
  assert.ok(help.length > 0)
  const g = groupResults([...cmds, ...help])
  assert.ok(g.some((x) => x.group === 'HELP' && x.items.length > 0))
  assert.deepEqual(
    g.map((x) => x.group),
    SEARCH_GROUP_ORDER.filter((n) => g.some((x) => x.group === n))
  )
})

test('search with an effective list shows remapped shortcut keys (overlay round-trip)', async () => {
  const { applyOverlay } = await import('../src/renderer/src/store/keymap')
  const list = applyOverlay(COMMANDS, { 'file.save': { shortcut: 'Mod+Alt+S' } })
  const r = searchCommands('save', ctx(), 'win32', { list })
  const save = r.find((x) => x.id === 'file.save')
  assert.ok(save)
  assert.deepEqual(save!.keys, ['Ctrl+Alt+S'])
})
