import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HOME_PRESETS, defaultHomeLayout, moveSection, parseHomeLayout, repairHomeLayout, toggleSectionHidden, visibleSections } from '../src/shared/homeLayout'

test('parse: empty, bad JSON and wrong shapes give the default layout', () => {
  assert.deepEqual(parseHomeLayout(null), defaultHomeLayout())
  assert.deepEqual(parseHomeLayout('{oops'), defaultHomeLayout())
  assert.deepEqual(parseHomeLayout('42'), defaultHomeLayout())
})

test('repair: drops unknown and duplicate ids, appends missing sections', () => {
  const l = repairHomeLayout({ order: ['tools', 'x', 'tools', 'create'], hidden: ['bogus', 'recent', 'recent'] })
  assert.deepEqual(l.order, ['tools', 'create', 'continue', 'recent'])
  assert.deepEqual(l.hidden, ['recent'])
})

test('repair: hiding everything restores visibility', () => {
  const l = repairHomeLayout({ order: [], hidden: ['continue', 'create', 'recent', 'tools'] })
  assert.deepEqual(l.hidden, [])
})

test('move and hide: edges are no-ops, the last visible section stays', () => {
  const d = defaultHomeLayout()
  assert.equal(moveSection(d, 'continue', -1), d)
  assert.deepEqual(moveSection(d, 'create', -1).order, ['create', 'continue', 'recent', 'tools'])
  let l = d
  for (const s of ['continue', 'create', 'recent'] as const) l = toggleSectionHidden(l, s)
  assert.deepEqual(visibleSections(l), ['tools'])
  assert.equal(toggleSectionHidden(l, 'tools'), l)
})

test('presets are valid layouts', () => {
  for (const p of Object.values(HOME_PRESETS)) assert.deepEqual(repairHomeLayout(p.layout), p.layout)
})
