import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clampBounds, mayRestore, mayWrite, MIN_SIZE, OpenPanels, PANELS, parseLayout, serializeLayout, type Area, type SavedWindow } from '../src/shared/workspace'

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
  assert.deepEqual([...PANELS], ['library', 'preview', 'timeline', 'properties', 'mixer', 'jobs', 'browser'])
})

test('main wiring: layout saved before windows close, never from the window manager when locked', () => {
  const idx = readFileSync('src/main/index.ts', 'utf8')
  assert.match(idx, /shutdown \?\?= \(async \(\) => \{\s+void saveLayout\(\)[^\n]*\s+closeViews\(\)/)
  assert.match(idx, /win\.on\('close', \(\) => void saveLayout\(\)\)/)
  const ww = readFileSync('src/main/workspaceWindows.ts', 'utf8')
  assert.match(ww, /createAppWindow\('workspace'/)
  assert.match(ww, /mayWrite\(session\(true\)\)/)
})
