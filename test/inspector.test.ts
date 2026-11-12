import { test } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  clipTabGroups,
  pickTab,
  BUILTIN_CATEGORIES,
  createInspectorRegistry,
  displayPropertiesMode,
  kindOfSelection,
  noteRecent,
  normalizeInspector,
  pickCategory,
  pickKind,
  preferredPropertiesMode,
  resetInspectorView,
  searchEntries,
  selectionHeaderLabel,
  setPreferredPropertiesMode,
  MOVED_TO_EXPORT,
  SECTION_KEYWORDS,
  togglePin
} from '../src/shared/inspector'
import { PANEL_SECTIONS } from '../src/shared/workspace'

const all = new Set(PANEL_SECTIONS.properties)

test('categories per selection kind (all sections available)', () => {
  const r = createInspectorRegistry()
  const cats = (k: string): string[] => r.applicable(k, all)
  // Categories with no section yet (Transform, Color) stay hidden until a section registers.
  assert.deepEqual(cats('clip'), ['general', 'effects', 'timing', 'audio', 'layout', 'background', 'text', 'export'])
  assert.deepEqual(cats('panel'), ['general', 'layout', 'background', 'effects', 'audio', 'timing', 'text', 'export'])
  assert.deepEqual(cats('scene'), ['general', 'layout', 'timing', 'background', 'effects', 'audio', 'text', 'export'])
  assert.deepEqual(cats('text'), ['general', 'text', 'effects', 'layout', 'timing', 'background', 'audio', 'export'])
  assert.deepEqual(cats('audio'), ['general', 'timing', 'audio', 'layout', 'effects', 'background', 'text', 'export'])
  assert.deepEqual(cats('background'), ['general', 'background', 'effects', 'layout', 'timing', 'text', 'audio', 'export'])
  assert.deepEqual(cats('library'), ['general', 'timing', 'effects', 'audio', 'layout', 'background', 'text', 'export'])
  assert.deepEqual(cats('none'), ['general', 'layout', 'timing', 'text', 'background', 'effects', 'audio', 'export'])
})

test('clip tabs (UX-video-inspector-tabs): every section of a clip sits under exactly one tab; other kinds are not regrouped', () => {
  const r = createInspectorRegistry()
  const cats = r.applicable('clip', all)
  const groups = clipTabGroups('clip', cats)!
  assert.deepEqual(groups.map((g) => g.label), ['Video', 'Audio', 'Speed', 'More'])
  const seen = groups.flatMap((g) => g.categories.flatMap((c) => r.sectionsOf(c).filter((s) => all.has(s))))
  const expected = cats.flatMap((c) => r.sectionsOf(c).filter((s) => all.has(s)))
  assert.deepEqual([...seen].sort(), [...expected].sort())
  assert.equal(new Set(seen).size, seen.length)
  assert.deepEqual(groups.find((g) => g.id === 'tab-more')!.categories, ['general', 'background', 'text', 'export'])
  // A registered Colour section makes the Colour tab appear; unknown categories land in More.
  r.registerSection('color', 'colorGrade')
  r.registerSection('custom', 'x')
  const g2 = clipTabGroups('clip', r.applicable('clip', new Set([...all, 'colorGrade', 'x'])))!
  assert.ok(g2.some((g) => g.label === 'Colour'))
  assert.equal(clipTabGroups('panel', r.applicable('panel', all)), null)
  assert.equal(pickTab(undefined, groups), 'tab-video')
  assert.equal(pickTab('audio', groups), 'tab-audio')
  assert.equal(pickTab('tab-speed', groups), 'tab-speed')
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

test('overlay kind (UI-7d) opens on its Background (Overlays) category and keeps every section reachable', () => {
  const r = createInspectorRegistry()
  assert.deepEqual(r.applicable('overlay', all), ['general', 'background', 'effects', 'timing', 'layout', 'text', 'audio', 'export'])
  assert.equal(r.kindLabel('overlay'), 'Overlay')
  for (const k of ['clip', 'panel', 'scene', 'text', 'overlay', 'audio', 'background', 'library', 'none']) assert.ok(r.kinds().includes(k), `kind ${k} registered`)
})

test('kind resolution (UI-7d): the most recent active selection wins, then priority, then the project', () => {
  assert.equal(pickKind({}), 'none')
  assert.equal(pickKind({ clip: true }), 'clip')
  assert.equal(pickKind({ library: true, panel: true, scene: true }), 'panel')
  assert.equal(pickKind({ text: true, overlay: true, audio: true }), 'audio')
  assert.equal(pickKind({ clip: true, panel: true }, ['panel', 'clip']), 'clip')
  assert.equal(pickKind({ clip: true, panel: true }, ['clip', 'panel']), 'panel')
  // The newest is no longer active: the next most recent active one.
  assert.equal(pickKind({ clip: true }, ['clip', 'panel']), 'clip')
  assert.equal(pickKind({ scene: false, library: false }, ['scene']), 'none')
})

test('recency (UI-7d): newly active kinds go last; inactive ones drop out', () => {
  let recent = noteRecent([], {}, { clip: true })
  assert.deepEqual(recent, ['clip'])
  recent = noteRecent(recent, { clip: true }, { clip: true, scene: true })
  assert.deepEqual(recent, ['clip', 'scene'])
  recent = noteRecent(recent, { clip: true, scene: true }, { scene: true })
  assert.deepEqual(recent, ['scene'])
  assert.equal(pickKind({ scene: true }, recent), 'scene')
  recent = noteRecent(recent, { scene: true }, {})
  assert.deepEqual(recent, [])
})

test('every real kind maps to categories through the registry, each with its own General overview (UI-7d)', () => {
  const r = createInspectorRegistry()
  const expect: Record<string, string> = { clip: 'effects', panel: 'layout', scene: 'layout', text: 'text', overlay: 'background', audio: 'timing', background: 'background', library: 'timing' }
  for (const [k, first] of Object.entries(expect)) {
    const cats = r.applicable(k, all)
    assert.equal(cats[0], 'general', `${k} starts with General`)
    assert.equal(cats[1], first, `${k} second category`)
  }
})

test('preservation: every Properties section is reachable from the project view', () => {
  const r = createInspectorRegistry()
  const reachable = new Set(r.applicable('none', all).flatMap((c) => r.sectionsOf(c)))
  for (const s of PANEL_SECTIONS.properties) if (!MOVED_TO_EXPORT.includes(s)) assert.ok(reachable.has(s), `section ${s} is reachable`)
  // Every built-in category has a label, in the specified order.
  assert.deepEqual(BUILTIN_CATEGORIES.map((c) => c.label), ['General', 'Transform', 'Media & Timing', 'Layout', 'Effects', 'Color', 'Audio', 'Text', 'Background', 'Export'])
})

interface InvEntry { section: string; source: string }
const inventory = JSON.parse(readFileSync('docs/spec/2026-11-04-ui-inventory.json', 'utf8')) as { sections: { id: string }[]; sourceScan: InvEntry[] }

test('preservation (UI-7b): every inventoried Properties section is reachable for every selection kind', () => {
  const r = createInspectorRegistry()
  // UI-8: `exportSummary` is new and `output`/`batch` moved to the Export step and dialog (checked below).
  // ED-NOTES: `notes` is new too (not in the old inventory); it must be reachable for every kind.
  const inspectorSections = new Set(PANEL_SECTIONS.properties.filter((s) => s !== 'exportSummary' && s !== 'notes'))
  const invSections = new Set(inventory.sections.map((e) => e.id).filter((s) => inspectorSections.has(s)))
  assert.equal(invSections.size, inspectorSections.size, 'inventory covers every Inspector section')
  for (const kind of r.kinds()) {
    const reachable = new Set(r.applicable(kind, all).flatMap((c) => r.sectionsOf(c)))
    for (const s of invSections) if (!MOVED_TO_EXPORT.includes(s)) assert.ok(reachable.has(s), `section ${s} reachable for ${kind}`)
    assert.ok(reachable.has('exportSummary'), `export summary reachable for ${kind}`)
    assert.ok(reachable.has('notes'), `notes reachable for ${kind}`)
  }
})

test('preservation (UI-8): every export control is reachable in the Export step and the export dialog; patch keys unchanged', () => {
  const dir = 'src/renderer/src/components/'
  const settings = readFileSync(dir + 'SettingsPanel.tsx', 'utf8')
  const dialog = readFileSync(dir + 'ExportSetup.tsx', 'utf8')
  const quick = readFileSync(dir + 'QuickView.tsx', 'utf8')
  const sections = readFileSync(dir + 'montageSections.tsx', 'utf8')
  // The controls and the render settings keys they write are the ones they always were.
  for (const key of ['resolution', 'fps', 'quality', 'batchCount', 'shuffleEachRender']) assert.match(settings, new RegExp(`onChange\\(\\{ ${key}\\b|onChange\\(\\{ ${key}:|\\{ ${key} \\}\\)`), `SettingsPanel writes ${key}`)
  // Quick step 5 holds Size/FPS/Quality (defs.output) and Several videos (defs.batch); the dialog holds the rest of the advanced controls.
  assert.match(readFileSync('src/shared/quickMode.ts', 'utf8'), /section: 'output'/)
  assert.match(quick, /defs\.batch\.body/)
  assert.doesNotMatch(quick.slice(quick.indexOf("'quickAdvanced',"), quick.indexOf('{section(defs.output)}')), /defs\.batch/)
  assert.match(dialog, /<BatchFields settings=\{s\}/)
  for (const k of ['resolution', 'fps', 'quality', 'hdr', 'audioQuality']) assert.match(dialog, new RegExp(`onRender\\(\\{ ${k}\\b`), `dialog writes ${k}`)
  // The Inspector keeps only a summary and a link; the full sections still exist for Quick and old pop-out windows.
  assert.match(sections, /exportSummary: \{/)
  assert.match(sections, /Open export settings…/)
  assert.deepEqual(createInspectorRegistry().sectionsOf('export'), ['exportSummary'])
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
  const bad = normalizeInspector({ open: { a: true, b: 'x', '': true }, pins: ['p', 'p', 7, 'q'], category: 5, search: 'x'.repeat(500), scroll: { a: -1, b: 40.4, c: 'z' }, modeByStudio: { video: 'nope', music: 'montage', combined: 'selection' } })
  assert.deepEqual(bad.open, { a: true })
  assert.deepEqual(bad.pins, ['p', 'q'])
  assert.equal(bad.category, undefined)
  assert.equal(bad.search.length, 120)
  assert.deepEqual(bad.scroll, { b: 40 })
  assert.deepEqual(bad.modeByStudio, { combined: 'selection' })
  const saved = { open: { layout: false }, pins: ['sound'], category: 'audio', search: 'vol', scroll: { audio: 120 }, modeByStudio: { video: 'selection' as const } }
  assert.deepEqual(normalizeInspector(saved), saved)
  assert.deepEqual(normalizeInspector(normalizeInspector(saved)), saved)
})

test('category choice and reset', () => {
  assert.equal(pickCategory('audio', ['general', 'audio']), 'audio')
  assert.equal(pickCategory('layout', ['general', 'audio']), 'general')
  assert.equal(pickCategory(undefined, []), 'general')
  // A selected clip opens Effects until the user picks a tab; a saved choice always wins.
  assert.equal(pickCategory(undefined, ['general', 'effects'], 'clip'), 'effects')
  assert.equal(pickCategory('general', ['general', 'effects'], 'clip'), 'general')
  assert.equal(pickCategory(undefined, ['general', 'effects'], 'none'), 'general')
  assert.deepEqual(resetInspectorView(), { open: {}, pins: [], search: '', scroll: {} })
})

test('Montage | Selection mode: preferred per studio, auto-select, empty does not force', () => {
  const base = normalizeInspector(undefined)
  assert.equal(preferredPropertiesMode(base, 'video'), 'montage')
  const videoSel = setPreferredPropertiesMode(base, 'video', 'selection')
  assert.equal(preferredPropertiesMode(videoSel, 'video'), 'selection')
  assert.equal(preferredPropertiesMode(videoSel, 'combined'), 'montage')
  const both = setPreferredPropertiesMode(videoSel, 'combined', 'montage')
  assert.deepEqual(both.modeByStudio, { video: 'selection', combined: 'montage' })
  // Selecting something auto-forces Selection; deselect restores preferred.
  assert.equal(displayPropertiesMode('montage', true, true), 'selection')
  assert.equal(displayPropertiesMode('montage', true, false), 'montage')
  assert.equal(displayPropertiesMode('selection', false, false), 'selection')
  assert.equal(displayPropertiesMode('montage', false, false), 'montage')
  assert.equal(selectionHeaderLabel('clip', 'intro.mp4', 1), 'Clip: intro.mp4')
  assert.equal(selectionHeaderLabel('clip', 'intro.mp4', 3), '3 clips')
  assert.equal(selectionHeaderLabel('panel', 'Left', 1), 'Panel: Left')
  assert.equal(selectionHeaderLabel('background', 'Background 2', 1), 'Background layer: Background 2')
})
