import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createInspectorRegistry } from '../src/shared/inspector'
import {
  commonValue,
  DEFAULT_VIEW_PREFS,
  normalizeViewPrefs,
  patchMedia,
  SIZE_MAX,
  SIZE_MIN,
  viewMetrics
} from '../src/shared/mediaPatch'
import type { MediaItem } from '../src/shared/types'

const item = (id: string, over: Partial<MediaItem> = {}): MediaItem => ({
  id,
  path: `C:\\m\\${id}.mp4`,
  name: `${id}.mp4`,
  kind: 'video',
  naturalDuration: 4,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: [],
  ...over
})

test('batch patch changes only the chosen items and only the named fields (same store fields as the old card)', () => {
  const list = [item('a'), item('b'), item('c', { filter: 'sepia' })]
  const next = patchMedia(list, new Set(['a', 'c']), { filter: 'warm' })
  assert.deepEqual(next.map((m) => m.filter), ['warm', 'inherit', 'warm'])
  assert.equal(next[1], list[1], 'untouched items keep identity')
  assert.deepEqual(patchMedia(list, new Set(['b']), { durationOverride: 2.5 })[1].durationOverride, 2.5)
  assert.equal(patchMedia(list, new Set(['b']), { durationOverride: null })[1].durationOverride, null)
})

test('common value shows Mixed for differing selections', () => {
  assert.equal(commonValue([], 'filter'), undefined)
  assert.equal(commonValue([item('a'), item('b')], 'filter'), 'inherit')
  assert.equal(commonValue([item('a'), item('b', { filter: 'cool' })], 'filter'), 'mixed')
  assert.equal(commonValue([item('a', { durationOverride: 3 }), item('b', { durationOverride: 3 })], 'durationOverride'), 3)
})

test('view prefs: junk gives defaults, size is clamped, list view is one row', () => {
  assert.deepEqual(normalizeViewPrefs(null), DEFAULT_VIEW_PREFS)
  assert.deepEqual(normalizeViewPrefs({ view: 'nope', size: 'x' }), DEFAULT_VIEW_PREFS)
  assert.equal(normalizeViewPrefs({ view: 'compact', size: 9999 }).size, SIZE_MAX)
  assert.equal(normalizeViewPrefs({ view: 'compact', size: 1 }).size, SIZE_MIN)
  assert.equal(normalizeViewPrefs({ view: 'compact' }).size, 110)
  const list = viewMetrics({ view: 'list', size: 160 }, false)
  assert.ok(list.minWidth > 5000, 'one column')
  const comfy = viewMetrics({ view: 'comfortable', size: 160 }, false)
  const det = viewMetrics({ view: 'detailed', size: 160 }, false)
  assert.ok(det.cardH > comfy.cardH, 'detailed shows more')
  assert.ok(viewMetrics({ view: 'comfortable', size: 160 }, true).cardH > comfy.cardH, 'usage line adds height')
  assert.ok(viewMetrics({ view: 'comfortable', size: 260 }, false).thumbH > comfy.thumbH, 'bigger slider, bigger thumbnail')
})

test('preservation (UI-3): the per-item filter and length left the card face but stay reachable', () => {
  const dir = 'src/renderer/src/components/'
  const lib = readFileSync(dir + 'MediaLibrary.tsx', 'utf8')
  const menu = readFileSync(dir + 'mediaLibraryMenu.ts', 'utf8')
  const card = lib.slice(lib.indexOf('const Card = memo'))
  assert.doesNotMatch(card, /<select/, 'no dropdown on the card face')
  assert.doesNotMatch(card, /aria-label="Filter"/)
  // Hover action, right-click menu (batch-aware) and the Detailed view's length box.
  assert.match(card, /aria-label="More actions"/)
  assert.match(menu, /label: many \? 'Filter for selected…' : 'Filter…'/)
  assert.match(menu, /patchSelectedMedia\(ids, 'Change filter', \{ filter: f \}\)/)
  assert.match(menu, /patchSelectedMedia\(ids, 'Change length'/)
  assert.match(card, /durationOverride/)
  // Inspector "Media item" holds both fields for the selection.
  const fields = readFileSync(dir + 'MediaItemFields.tsx', 'utf8')
  assert.match(fields, /aria-label="Filter"/)
  assert.match(fields, /durationOverride/)
  const sections = readFileSync(dir + 'montageSections.tsx', 'utf8')
  assert.match(sections, /mediaItem: \{/)
  assert.match(sections, /<MediaItemFields \/>/)
  const reg = createInspectorRegistry()
  for (const kind of reg.kinds()) assert.ok(reg.applicable(kind, new Set(['mediaItem', 'lengths'])).flatMap((c) => reg.sectionsOf(c)).includes('mediaItem'), `mediaItem reachable for ${kind}`)
})

test('preservation (UI-3): hover play, duplicates, randomise, sources and selection are still wired', () => {
  const lib = [
    readFileSync('src/renderer/src/components/MediaLibrary.tsx', 'utf8'),
    readFileSync('src/renderer/src/components/mediaLibraryToolbar.tsx', 'utf8'),
    readFileSync('src/renderer/src/components/mediaLibraryMenu.ts', 'utf8')
  ].join('\n')
  assert.match(lib, /<Thumb file=\{item\.path\} kind=\{item\.kind\} missing=\{item\.missing\} preview/)
  assert.match(lib, /Remove duplicates…/)
  assert.match(lib, /Randomize/)
  assert.match(lib, /From Library…/)
  assert.match(lib, /selectAllMatching/)
  assert.match(lib, /Where it is used/)
  assert.match(lib, /sessionStorage/, 'view is remembered per window, not in the project')
})

test('preservation (UI-4): toolbar groups and the empty state use the real import handlers', () => {
  const main = readFileSync('src/renderer/src/components/MediaLibrary.tsx', 'utf8')
  const toolbar = readFileSync('src/renderer/src/components/mediaLibraryToolbar.tsx', 'utf8')
  const lib = main + '\n' + toolbar
  for (const g of ['Import', 'Find', 'Manage']) assert.match(lib, new RegExp(`aria-label="${g}"`))
  // One import path: toolbar and empty state both call addFiles / addFolder, which call the existing picker + onImport.
  assert.match(main, /const addFiles = async \(\): Promise<void> => onImport\(await window\.api\.pickFiles\('media'\)\)/)
  assert.match(main, /const addFolder = async \(\): Promise<void> => onImport\(await window\.api\.pickFolder\(\), recursive\)/)
  assert.equal(lib.split('onClick={addFiles}').length - 1, 2, 'Add files + Import Media')
  assert.equal(lib.split('onClick={addFolder}').length - 1, 2, 'Add folder in both places')
  assert.equal(lib.split('onClick={onFromLibrary}').length - 1, 2, 'From Library in both places')
  assert.match(main, /Start with your media/)
  assert.match(main, /Import Media/)
  // The drop target still imports via onImport and nothing here touches the timeline.
  assert.match(main, /onImport\(Array\.from\(e\.dataTransfer\.files\)/)
  assert.doesNotMatch(lib, /addToTimeline|insertClip/)
})
