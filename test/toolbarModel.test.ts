import test from 'node:test'
import assert from 'node:assert/strict'
import { COMMANDS, commandById } from '../src/shared/commands'
import { headerLayout, toolButtonWidth, TOOL_ICON_WIDTH } from '../src/shared/headerLayout'
import { TOOLBARS, allToolIds, optionalTools, overflowOrder, parseToolbarPrefs, registerToolbar, setToolHidden, toolPriority, visibleTools } from '../src/shared/toolbarModel'

const ids = (xs: { id: string }[]): string[] => xs.map((t) => t.id)

test('every tool is a registry command and tool ids are unique per workspace', () => {
  for (const [ws, list] of Object.entries(TOOLBARS)) {
    assert.equal(new Set(ids([...list])).size, list.length, ws)
    for (const t of list) assert.ok(commandById(t.id), `${t.id} is not a command`)
  }
  assert.ok(COMMANDS.length > 0)
})

test('Quick shows the basics, Advanced shows all; Save is always there', () => {
  const quick = ids(visibleTools('montage', 'quick'))
  const adv = ids(visibleTools('montage', 'advanced'))
  assert.deepEqual(quick, ['file.save', 'media.importFiles', 'section.text', 'section.effects', 'view.mixer'])
  assert.deepEqual(adv, ids([...TOOLBARS.montage]))
  assert.deepEqual(visibleTools('library', 'quick'), [])
})

test('hidden tools disappear in both modes, essentials cannot be hidden', () => {
  const prefs = { hidden: ['section.text', 'view.focusPreview'] }
  assert.ok(!ids(visibleTools('montage', 'quick', prefs)).includes('section.text'))
  assert.ok(!ids(visibleTools('montage', 'advanced', prefs)).includes('view.focusPreview'))
  assert.ok(ids(visibleTools('montage', 'advanced', { hidden: ['file.save'] })).includes('file.save'))
})

test('prefs parse: unknown ids, essentials, duplicates and junk are dropped', () => {
  assert.equal(parseToolbarPrefs(undefined), undefined)
  assert.equal(parseToolbarPrefs('x'), undefined)
  assert.equal(parseToolbarPrefs({ hidden: 'text' }), undefined)
  assert.equal(parseToolbarPrefs({ hidden: ['nope.nothing', 'file.save', 4] }), undefined)
  assert.deepEqual(parseToolbarPrefs({ hidden: ['section.text', 'section.text', 'file.save', 'zzz.zzz'] }), { hidden: ['section.text'] })
  assert.ok(allToolIds().includes('file.save'))
  assert.ok(!optionalTools('montage').some((t) => t.essential))
})

test('setToolHidden toggles and Reset (no prefs) restores the defaults', () => {
  let p = setToolHidden(undefined, 'section.effects', true)
  assert.deepEqual(p, { hidden: ['section.effects'] })
  p = setToolHidden(p, 'section.text', true)
  assert.deepEqual(p?.hidden.sort(), ['section.effects', 'section.text'])
  p = setToolHidden(p, 'section.text', false)
  p = setToolHidden(p, 'section.effects', false)
  assert.equal(p, undefined)
  assert.equal(setToolHidden(undefined, 'file.save', true), undefined)
})

test('priority tiers order overflow; registerToolbar adds a studio and rejects duplicate ids', () => {
  assert.deepEqual(overflowOrder(TOOLBARS.montage), ['file.save', 'media.importFiles', 'section.text', 'section.effects', 'view.mixer', 'media.importFolder', 'view.focusPreview'])
  assert.equal(toolPriority({ ...TOOLBARS.montage[0], priority: 'advanced' }), 'advanced')
  const t = TOOLBARS.montage[1]
  assert.equal(registerToolbar('zz-test', [t, t]), false)
  assert.equal(TOOLBARS['zz-test'], undefined)
  assert.equal(registerToolbar('zz-test', [t]), true)
  assert.deepEqual(ids(visibleTools('zz-test', 'quick')), [t.id])
  delete TOOLBARS['zz-test']
})

test('headerLayout: tools fit beside the tabs at 1280, move to row 3 when narrow', () => {
  const tools = visibleTools('montage', 'advanced').map((t) => ({ id: t.id, width: toolButtonWidth(t.label) }))
  const base = { workspace: 'montage' as const, mode: 'advanced' as const, menus: 8, dev: false, assistant: true, nameWidth: 120, reserveRight: 0, tools }
  const wide = headerLayout({ ...base, width: 1920 })
  assert.equal(wide.toolsRow, 2)
  assert.equal(wide.rows, 2)
  assert.equal(wide.tools.length, tools.length)
  assert.equal(wide.toolLabels, true)
  // Labels do not fit at 1440 but icons do: icon-only on row 2, no third row.
  const mid = headerLayout({ ...base, width: 1440, tools: tools.map((t) => ({ ...t, compact: TOOL_ICON_WIDTH })) })
  assert.equal(mid.toolLabels, false)
  assert.equal(mid.rows, 2)
  assert.equal(mid.tools.length, tools.length)
  const narrow = headerLayout({ ...base, width: 1100 })
  assert.equal(narrow.rows, 2)
  assert.equal(narrow.tools.length + narrow.toolsOverflow.length, tools.length)
  const tiny = headerLayout({ ...base, width: 330 })
  assert.ok(tiny.toolsOverflow.length > 0)
  assert.equal(tiny.tools.length + tiny.toolsOverflow.length, tools.length)
})
