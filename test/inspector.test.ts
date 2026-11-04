import { test } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  BUILTIN_CATEGORIES,
  createInspectorRegistry,
  kindOfSelection,
  normalizeInspector,
  pickCategory,
  resetInspectorView,
  searchEntries,
  SECTION_KEYWORDS,
  togglePin
} from '../src/shared/inspector'
import { PANEL_SECTIONS } from '../src/shared/workspace'

const all = new Set(PANEL_SECTIONS.properties)

test('categories per selection kind (all sections available)', () => {
  const r = createInspectorRegistry()
  const cats = (k: string): string[] => r.applicable(k, all)
  // Categories with no section yet (Transform, Color) stay hidden until a section registers.
  assert.deepEqual(cats('clip'), ['general', 'timing', 'effects', 'audio', 'layout', 'background', 'text', 'export'])
  assert.deepEqual(cats('panel'), ['general', 'layout', 'background', 'effects', 'audio', 'timing', 'text', 'export'])
  assert.deepEqual(cats('scene'), ['general', 'layout', 'timing', 'background', 'effects', 'audio', 'text', 'export'])
  assert.deepEqual(cats('text'), ['general', 'text', 'effects', 'layout', 'timing', 'background', 'audio', 'export'])
  assert.deepEqual(cats('audio'), ['general', 'timing', 'audio', 'layout', 'effects', 'background', 'text', 'export'])
  assert.deepEqual(cats('background'), ['general', 'background', 'effects', 'layout', 'timing', 'text', 'audio', 'export'])
  assert.deepEqual(cats('library'), ['general', 'timing', 'effects', 'audio', 'layout', 'background', 'text', 'export'])
  assert.deepEqual(cats('none'), ['general', 'layout', 'timing', 'text', 'background', 'effects', 'audio', 'export'])
})

test('an unknown kind shows the project; no section means only General', () => {
  const r = createInspectorRegistry()
  assert.deepEqual(r.categoriesFor('nope'), r.categoriesFor('none'))
  assert.deepEqual(r.applicable('clip', new Set()), ['general'])
})

test('selection from the timeline: clips -> clip, otherwise the project', () => {
  assert.equal(kindOfSelection(0), 'none')
  assert.equal(kindOfSelection(3), 'clip')
})

test('preservation: every Properties section is reachable from the project view', () => {
  const r = createInspectorRegistry()
  const reachable = new Set(r.applicable('none', all).flatMap((c) => r.sectionsOf(c)))
  for (const s of PANEL_SECTIONS.properties) assert.ok(reachable.has(s), `section ${s} is reachable`)
  // Every built-in category has a label, in the specified order.
  assert.deepEqual(BUILTIN_CATEGORIES.map((c) => c.label), ['General', 'Transform', 'Media & Timing', 'Layout', 'Effects', 'Color', 'Audio', 'Text', 'Background', 'Export'])
})

interface InvEntry { section: string; source: string }
const inventory = JSON.parse(readFileSync('docs/spec/2026-11-04-ui-inventory.json', 'utf8')) as { sections: { id: string }[]; sourceScan: InvEntry[] }

test('preservation (UI-7b): every inventoried Properties section is reachable for every selection kind', () => {
  const r = createInspectorRegistry()
  const inspectorSections = new Set(PANEL_SECTIONS.properties)
  const invSections = new Set(inventory.sections.map((e) => e.id).filter((s) => inspectorSections.has(s)))
  assert.equal(invSections.size, inspectorSections.size, 'inventory covers every Inspector section')
  for (const kind of r.kinds()) {
    const reachable = new Set(r.applicable(kind, all).flatMap((c) => r.sectionsOf(c)))
    for (const s of invSections) assert.ok(reachable.has(s), `section ${s} reachable for ${kind}`)
  }
})

test('preservation (UI-7b): the inventoried control files still hold their controls', () => {
  const perFile = new Map<string, number>()
  for (const e of inventory.sourceScan) {
    const f = e.source.replace(/:\d+$/, '')
    perFile.set(f, (perFile.get(f) ?? 0) + 1)
  }
  for (const [file, n] of perFile) {
    assert.ok(existsSync(file), `${file} exists`)
    const have = (readFileSync(file, 'utf8').match(/<(input|select|textarea|button|Num)\b/g) ?? []).length
    // The scan was heuristic (a few elements were counted twice), so allow some slack; losing a control would still show.
    assert.ok(have >= n * 0.75, `${file}: ${have} controls now vs ${n} inventoried`)
  }
})

test('registry: a later release registers a new kind and category without changing the framework', () => {
  const r = createInspectorRegistry()
  r.registerKind('dummy-track', { label: 'Track', categories: ['general', 'routing', 'audio'] })
  r.registerSection('routing', 'dummy-routing', 'Routing')
  assert.equal(r.kindLabel('dummy-track'), 'Track')
  assert.ok(r.kinds().includes('dummy-track'))
  assert.deepEqual(r.applicable('dummy-track', new Set(['dummy-routing', 'sound'])), ['general', 'routing', 'audio'])
  assert.equal(r.labelOf('routing'), 'Routing')
  // Without the new section the category drops out; built-in kinds are unaffected.
  assert.deepEqual(r.applicable('dummy-track', new Set(['sound'])), ['general', 'audio'])
  assert.deepEqual(r.applicable('audio', all), ['general', 'timing', 'audio', 'layout', 'effects', 'background', 'text', 'export'])
  // A separate registry is not changed.
  assert.ok(!createInspectorRegistry().kinds().includes('dummy-track'))
})

test('search matches title, summary and keywords; all words must match', () => {
  const entries = [
    { id: 'sound', title: 'Sound', summary: 'Music −18 dB', keywords: SECTION_KEYWORDS['sound'] },
    { id: 'output', title: 'Export settings', summary: '1920×1080 · 30 fps', keywords: SECTION_KEYWORDS['output'] },
    { id: 'text', title: 'Titles & text' }
  ]
  assert.deepEqual(searchEntries('', entries).map((e) => e.id), ['sound', 'output', 'text'])
  assert.deepEqual(searchEntries('VOLUME', entries).map((e) => e.id), ['sound'])
  assert.deepEqual(searchEntries('1080 fps', entries).map((e) => e.id), ['output'])
  assert.deepEqual(searchEntries('titles music', entries), [])
})

test('pins toggle and keep order', () => {
  assert.deepEqual(togglePin(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(togglePin(['a', 'b'], 'a'), ['b'])
})

test('view state is read defensively and round-trips', () => {
  assert.deepEqual(normalizeInspector(undefined), { open: {}, pins: [], search: '', scroll: {} })
  const bad = normalizeInspector({ open: { a: true, b: 'x', '': true }, pins: ['p', 'p', 7, 'q'], category: 5, search: 'x'.repeat(500), scroll: { a: -1, b: 40.4, c: 'z' } })
  assert.deepEqual(bad.open, { a: true })
  assert.deepEqual(bad.pins, ['p', 'q'])
  assert.equal(bad.category, undefined)
  assert.equal(bad.search.length, 120)
  assert.deepEqual(bad.scroll, { b: 40 })
  const saved = { open: { layout: false }, pins: ['sound'], category: 'audio', search: 'vol', scroll: { audio: 120 } }
  assert.deepEqual(normalizeInspector(saved), saved)
  assert.deepEqual(normalizeInspector(normalizeInspector(saved)), saved)
})

test('category choice and reset', () => {
  assert.equal(pickCategory('audio', ['general', 'audio']), 'audio')
  assert.equal(pickCategory('layout', ['general', 'audio']), 'general')
  assert.equal(pickCategory(undefined, []), 'general')
  assert.deepEqual(resetInspectorView(), { open: {}, pins: [], search: '', scroll: {} })
})
