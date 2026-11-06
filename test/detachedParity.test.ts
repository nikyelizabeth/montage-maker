import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeStudios } from '../src/shared/layoutPrefs'
import { DEFAULT_MODE_LAYOUT, type UiPrefs } from '../src/shared/types'
import { ENABLED_FUTURE_KINDS, FUTURE_KINDS, isFutureKind, isOpenableKind, openableKeys, parseLayout } from '../src/shared/workspace'
import { studioWindowPlan, switchStudioLayouts } from '../src/shared/workspaceMode'
import { readSource } from './helpers/source'

const lay = (left: number) => ({ ...DEFAULT_MODE_LAYOUT, left })
const ui = (over: Partial<UiPrefs> = {}): UiPrefs => ({ mode: 'advanced', quick: lay(300), advanced: lay(400), workspaceMode: 'video', ...over }) as UiPrefs

test('DAW window kinds are registered but disabled', () => {
  for (const k of ['arrangement', 'pianoRoll', 'drumEditor', 'audioEditor', 'musicMixer', 'pluginBrowser', 'pluginEditor', 'instruments', 'recording', 'automation', 'meters', 'musicPreview']) assert.ok(isFutureKind(k), k)
  assert.equal(FUTURE_KINDS.length, 12)
  assert.equal(ENABLED_FUTURE_KINDS.length, 0)
  assert.equal(isOpenableKind('pianoRoll'), false)
  assert.equal(isOpenableKind('timeline'), true)
})

test('unknown and disabled kinds in a saved layout are ignored without a crash', () => {
  const b = { x: 0, y: 0, width: 800, height: 400 }
  const text = JSON.stringify({ windows: [{ panel: 'pianoRoll', bounds: b }, { panel: 'nope', bounds: b }, { panel: 'timeline', bounds: b, maximized: false }, null, 7] })
  assert.deepEqual(parseLayout(text).map((w) => w.panel), ['timeline'])
  assert.deepEqual(openableKeys(['mixer', 'pianoRoll', 'properties:sound', 'properties:bogus', 5, 'mixer', null]), ['mixer', 'properties:sound'])
  assert.deepEqual(openableKeys('x'), [])
  const s = normalizeStudios({ music: { mode: 'advanced', quick: lay(300), advanced: lay(400), detached: ['arrangement', 'pianoRoll', 'library'] } })
  assert.deepEqual(s?.music?.detached, ['arrangement', 'library'])
})

test('each workspace keeps its own detached windows and layout; switching never touches the project', () => {
  const start = ui()
  const toMusic = switchStudioLayouts(start, 'video', 'music', ['timeline', 'properties'])
  assert.deepEqual(toMusic.studios?.video?.detached, ['timeline', 'properties'])
  // Music was never visited: nothing to restore, windows stay as they are.
  assert.deepEqual(studioWindowPlan(toMusic, 'music', ['timeline', 'properties']), { dock: [], open: [] })
  // In Music the user detaches only the mixer, then goes back to Video.
  const back = switchStudioLayouts({ ...toMusic, advanced: lay(555) }, 'music', 'video', ['mixer'])
  assert.equal(back.studios?.music?.advanced.left, 555)
  assert.deepEqual(back.studios?.music?.detached, ['mixer'])
  assert.deepEqual(studioWindowPlan(back, 'video', ['mixer']), { dock: ['mixer'], open: ['timeline', 'properties'] })
  assert.equal(back.advanced.left, 400)
  assert.equal('project' in back, false)
})

test('a detached window header never shows a file path', () => {
  const src = readSource('src/renderer/src/ViewApp.tsx')
  assert.ok(!/shared\.filePath \?\? 'Untitled'/.test(src))
  assert.ok(/split\(\/\[\\\\\/\]\/\)\.pop\(\)/.test(src))
})
