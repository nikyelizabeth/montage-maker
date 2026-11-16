import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { clampBounds, mayRestore, mayWrite, MIN_SIZE, openRule, OpenPanels, PANEL_SECTIONS, PANELS, parseKey, parseLayout, serializeLayout, windowKey, type Area, type SavedWindow } from '../src/shared/workspace'

const left: Area = { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } }
const right: Area = { id: 2, workArea: { x: 1920, y: 0, width: 1280, height: 720 } }
const win = (panel: SavedWindow['panel'], over: Partial<SavedWindow> = {}): SavedWindow => ({ panel, bounds: { x: 10, y: 20, width: 800, height: 400 }, maximized: false, displayId: 1, ...over })

test('bounds inside a display are kept', () => {
  assert.deepEqual(clampBounds({ x: 100, y: 100, width: 800, height: 400 }, [left, right]), { x: 100, y: 100, width: 800, height: 400 })
})

test('a window on an unplugged display moves onto the nearest work area', () => {
  const b = clampBounds({ x: 3000, y: 100, width: 800, height: 400 }, [left])
  assert.deepEqual(b, { x: 1120, y: 100, width: 800, height: 400 })
  // partly off the edge: pulled back in
  assert.deepEqual(clampBounds({ x: 1700, y: -50, width: 800, height: 400 }, [left]), { x: 1120, y: 0, width: 800, height: 400 })
})

test('DAW-CARRY-5b: a remembered music pop-out on a removed display comes back inside the remaining one', () => {
  // Saved on the right display (mixer maximized-size, piano roll, arrangement), restored with only the left one connected.
  const saved = serializeLayout([
    win('musicMixer', { bounds: { x: 1920, y: 0, width: 1280, height: 720 }, displayId: 2 }),
    win('pianoRoll', { bounds: { x: 2400, y: 300, width: 1100, height: 560 }, displayId: 2 }),
    win('arrangement', { bounds: { x: 3100, y: 600, width: 1100, height: 420 }, displayId: 2 })
  ])
  const back = parseLayout(saved)
  assert.deepEqual(back.map((w) => w.panel), ['musicMixer', 'pianoRoll', 'arrangement'])
  for (const w of back) {
    const b = clampBounds(w.bounds, [left], w.displayId)
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1920 && b.y + b.height <= 1040, `${w.panel} ${JSON.stringify(b)}`)
    assert.ok(b.width >= MIN_SIZE.width && b.height >= MIN_SIZE.height, w.panel)
  }
})

test('the display with the most overlap wins; size is limited and has a minimum', () => {
  const b = clampBounds({ x: 2000, y: 10, width: 4000, height: 10 }, [left, right])
  assert.equal(b.width, 1280)
  assert.equal(b.x, 1920)
  assert.equal(b.height, MIN_SIZE.height)
  assert.deepEqual(clampBounds({ x: 5, y: 5, width: 1, height: 1 }, []), { x: 5, y: 5, width: 1, height: 1 })
})

test('layout files round-trip and drop bad entries', () => {
  const list = [win('timeline'), win('jobs', { maximized: true, displayId: null })]
  assert.deepEqual(parseLayout(serializeLayout(list)), list)
  assert.deepEqual(parseLayout('not json'), [])
  assert.deepEqual(parseLayout(JSON.stringify({ windows: [win('timeline'), win('timeline'), { panel: 'nonsense', bounds: win('jobs').bounds }, { panel: 'mixer', bounds: { x: 'a' } }] })).map((w) => w.panel), ['timeline'])
  assert.ok(!/project|path|name/i.test(serializeLayout(list).replace(/"displayId"/g, '')), 'no project names or paths')
})

test('restore and write rules: decoy, locked, setting, project', () => {
  const ok = { decoy: false, locked: false, projectOpen: true, remember: true }
  assert.equal(mayRestore(ok), true)
  for (const k of ['decoy', 'locked'] as const) assert.equal(mayRestore({ ...ok, [k]: true }), false)
  assert.equal(mayRestore({ ...ok, remember: false }), false)
  assert.equal(mayRestore({ ...ok, projectOpen: false }), false)
  assert.equal(mayWrite({ decoy: true, locked: false }), false)
  assert.equal(mayWrite({ decoy: false, locked: true }), false)
  assert.equal(mayWrite({ decoy: false, locked: false }), true)
})

test('one window per panel; the detached list follows the panel order', () => {
  const o = new OpenPanels()
  assert.equal(o.open(win('timeline')), true)
  assert.equal(o.open(win('timeline')), false)
  o.open(win('library'))
  assert.deepEqual(o.detached(), ['library', 'timeline'])
  o.update('timeline', { maximized: true })
  assert.equal(o.windows().find((w) => w.panel === 'timeline')?.maximized, true)
  o.close('library')
  assert.deepEqual(o.detached(), ['timeline'])
  o.clear()
  assert.deepEqual(o.detached(), [])
  assert.deepEqual([...PANELS], ['library', 'preview', 'timeline', 'properties', 'mixer', 'jobs', 'browser', 'transport', 'arrangement', 'musicMixer', 'pianoRoll', 'history', 'editIndex'])
})

test('main wiring: layout saved before windows close, never from the window manager when locked', () => {
  const idx = readSource('src/main/index.ts')
  assert.match(idx, /shutdown \?\?= \(async \(\) => \{\s+await flushed\s+await stopRecordingSafely\(reason\)\s+(?:setHomePreviewBlocked\(false\)\s+)?void saveLayout\(\)[^\n]*\s+markExit\(\)\s+closeViews\(\)/)
  assert.match(idx, /win\.on\('close', \(\) => void saveLayout\(\)\)/)
  const ww = readSource('src/main/workspaceWindows.ts')
  assert.match(ww, /createAppWindow\('workspace'/)
  assert.match(ww, /mayWrite\(session\(true\)\)/)
})

test('sections are windows too (D3.6): keys, one window per key, a whole panel absorbs its sections', () => {
  assert.deepEqual(parseKey('properties:sound'), { panel: 'properties', section: 'sound' })
  assert.deepEqual(parseKey('timeline'), { panel: 'timeline' })
  assert.equal(parseKey('properties:nonsense'), null)
  assert.equal(parseKey('timeline:clips'), null, 'a section belongs to its own panel')
  assert.equal(parseKey('nonsense'), null)
  assert.equal(parseKey(5), null)
  assert.equal(windowKey('library', 'music'), 'library:music')
  // every listed section is unique per panel and has a title
  for (const p of PANELS) assert.equal(new Set(PANEL_SECTIONS[p]).size, PANEL_SECTIONS[p].length)
  assert.deepEqual(openRule([], 'properties:sound'), { allowed: true, absorbed: [] })
  assert.equal(openRule(['properties:sound'], 'properties:sound').focus, 'properties:sound')
  assert.deepEqual(openRule(['properties'], 'properties:sound'), { allowed: false, focus: 'properties', absorbed: [] })
  assert.deepEqual(openRule(['properties:sound', 'properties:text', 'library'], 'properties'), { allowed: true, absorbed: ['properties:sound', 'properties:text'] })
  assert.equal(openRule([], 'bogus').allowed, false)

  const o = new OpenPanels()
  assert.equal(o.open(win('properties', { section: 'text' })), true)
  assert.equal(o.open(win('properties', { section: 'text' })), false)
  assert.equal(o.open(win('properties')), true, 'the panel and a section are different keys (main absorbs the section)')
  o.open(win('library', { section: 'music' }))
  assert.deepEqual(o.detached(), ['library:music', 'properties', 'properties:text'])
  o.update('properties:text', { maximized: true })
  assert.equal(o.windows().find((w) => w.section === 'text')?.maximized, true)
  o.close('properties')
  assert.deepEqual(o.detached(), ['library:music', 'properties:text'])
})

test('layout files keep sections and drop unknown ones', () => {
  const list = [win('timeline'), win('properties', { section: 'sound' }), win('properties')]
  const back = parseLayout(serializeLayout(list))
  assert.deepEqual(back.map((w) => [w.panel, w.section]), [['timeline', undefined], ['properties', 'sound'], ['properties', undefined]])
  const bad = parseLayout(JSON.stringify({ windows: [win('properties', { section: 'sound' }), win('properties', { section: 'sound' }), { ...win('timeline'), section: 'clips' }, { ...win('jobs'), section: 7 }] }))
  assert.equal(bad.length, 1)
  assert.ok(!/project|path|name/i.test(serializeLayout(list).replace(/"displayId"/g, '')))
})

test('main wiring: sections are windows with a section in the url; the window is made by the registry', () => {
  const ww = readSource('src/main/workspaceWindows.ts')
  assert.match(ww, /view=\$\{panel\}\$\{section \? `&section=\$\{section\}` : ''\}/)
  assert.match(ww, /openRule\(/)
  const ui = readSource('src/renderer/src/components/AdvancedView.tsx')
  // ARCH-B1: sections come from the live panel registry (panelOfSection), which reads PANEL_SECTIONS.
  assert.match(ui, /panelOfSection\(/)
})
