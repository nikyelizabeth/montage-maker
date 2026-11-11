import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  HOME_PRESETS,
  addBookmarkToHome,
  applyHomePreset,
  defaultHomeLayout,
  hideBox,
  moveBox,
  moveSection,
  parseHomeLayout,
  removeBookmarkFromHome,
  reorderBox,
  reorderSection,
  repairHomeLayout,
  resetHomeLayout,
  showBox,
  toggleBoxHidden,
  toggleSectionHidden,
  visibleCreateBoxes,
  visibleSections,
  visibleToolsBoxes
} from '../src/shared/homeLayout'

test('parse: empty, bad JSON and wrong shapes give the default layout', () => {
  assert.deepEqual(parseHomeLayout(null), defaultHomeLayout())
  assert.deepEqual(parseHomeLayout('{oops'), defaultHomeLayout())
  assert.deepEqual(parseHomeLayout('42'), defaultHomeLayout())
})

test('repair: drops unknown and duplicate ids, appends missing sections', () => {
  const l = repairHomeLayout({ order: ['tools', 'x', 'tools', 'create'], hidden: ['bogus', 'recent', 'recent'] })
  assert.deepEqual(l.order, ['tools', 'create', 'continue', 'recent', 'bookmarks'])
  assert.ok(l.hidden.includes('recent'))
  assert.ok(l.hidden.includes('bookmarks')) // legacy layouts keep Bookmarks hidden until shown
})

test('repair: hiding every section falls back so Bookmarks alone is not the only restore', () => {
  const l = repairHomeLayout({ order: [], hidden: ['continue', 'create', 'recent', 'tools', 'bookmarks'] })
  assert.deepEqual(l.hidden, ['bookmarks'])
})

test('move and hide: edges are no-ops, the last visible section stays', () => {
  const d = defaultHomeLayout()
  assert.equal(moveSection(d, 'continue', -1), d)
  assert.deepEqual(moveSection(d, 'create', -1).order.slice(0, 2), ['create', 'continue'])
  let l = d
  for (const s of ['continue', 'create', 'recent'] as const) l = toggleSectionHidden(l, s)
  assert.deepEqual(visibleSections(l), ['tools'])
  assert.equal(toggleSectionHidden(l, 'tools'), l)
})

test('presets are valid layouts after repair', () => {
  for (const p of Object.values(HOME_PRESETS)) {
    const repaired = repairHomeLayout(p.layout)
    assert.deepEqual(repaired.order, [...p.layout.order])
    assert.deepEqual(repaired.hidden, [...p.layout.hidden])
  }
})

test('reorder section by index persists through repair', () => {
  const l = reorderSection(defaultHomeLayout(), 'tools', 0)
  assert.equal(l.order[0], 'tools')
  assert.deepEqual(repairHomeLayout(l).order, l.order)
})

test('box reorder + hide/show round-trip', () => {
  let l = defaultHomeLayout()
  l = reorderBox(l, 'create', 'new-video', 0)
  assert.equal(l.createOrder[0], 'new-video')
  l = moveBox(l, 'tools', 'browser', -1)
  assert.ok(l.toolsOrder.indexOf('browser') < l.toolsOrder.indexOf('convert') || l.toolsOrder[0] === 'browser')
  l = hideBox(l, 'player')
  assert.ok(!visibleToolsBoxes(l).includes('player'))
  l = showBox(l, 'player')
  assert.ok(visibleToolsBoxes(l).includes('player'))
  l = toggleBoxHidden(l, 'new-music')
  assert.ok(!visibleCreateBoxes(l).includes('new-music'))
})

test('bookmarks: add, remove keeps layout; remove does not need browser delete', () => {
  let l = defaultHomeLayout()
  l = addBookmarkToHome(l, { id: 'b1', url: 'https://example.com', title: 'Example' })
  assert.equal(l.bookmarks.length, 1)
  assert.ok(!l.hidden.includes('bookmarks'))
  l = removeBookmarkFromHome(l, 'b1')
  assert.equal(l.bookmarks.length, 0)
})

test('reset Home layout restores defaults including background', () => {
  let l = addBookmarkToHome(defaultHomeLayout(), { id: 'x', url: 'https://x.test', title: 'X' })
  l = hideBox(l, 'library')
  l = { ...l, background: { source: 'computer', cacheKey: 'abc', fit: 'fit', dim: 10, blur: 4 } }
  const r = resetHomeLayout()
  assert.deepEqual(r, defaultHomeLayout())
  assert.equal(applyHomePreset(l, 'focused').hidden.includes('tools'), true)
})
