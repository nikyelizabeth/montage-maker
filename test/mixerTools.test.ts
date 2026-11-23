import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_MIXER_TOOLS,
  FLOAT_MIN,
  clampFloat,
  closeMixerTools,
  dockMixerTools,
  keyStep,
  moveFloat,
  resetMixerToolsFloat,
  resizeFloat,
  setMixerToolsFloat,
  openMixerTools,
  parseMixerTools,
  undockMixerTools
} from '../src/shared/music/mixerTools'
import { clampLowerHeight, LOWER_DEFAULT, LOWER_MAX, LOWER_MIN, setHeight } from '../src/shared/music/lowerPanel'

test('parseMixerTools accepts docked / undocked / closed', () => {
  assert.deepEqual(parseMixerTools(null), DEFAULT_MIXER_TOOLS)
  assert.deepEqual(parseMixerTools({ mode: 'undocked' }), { mode: 'undocked' })
  assert.deepEqual(parseMixerTools({ mode: 'closed' }), { mode: 'closed' })
  assert.deepEqual(parseMixerTools({ mode: 'nope' }), DEFAULT_MIXER_TOOLS)
})

test('undock / dock / close / open remember mode', () => {
  const u = undockMixerTools(DEFAULT_MIXER_TOOLS)
  assert.equal(u.mode, 'undocked')
  assert.equal(dockMixerTools(u).mode, 'docked')
  const c = closeMixerTools(u)
  assert.equal(c.mode, 'closed')
  assert.equal(openMixerTools(c).mode, 'docked')
  assert.equal(openMixerTools(DEFAULT_MIXER_TOOLS).mode, 'docked')
})

test('float rect: parse, move, resize, clamp, remember, reset', () => {
  const r = { x: 100, y: 100, w: 400, h: 300 }
  assert.deepEqual(parseMixerTools({ mode: 'undocked', float: r }), { mode: 'undocked', float: r })
  assert.deepEqual(parseMixerTools({ mode: 'undocked', float: { x: 'a' } }), { mode: 'undocked' })
  assert.deepEqual(moveFloat(r, 50, -500, 1366, 768), { x: 150, y: 0, w: 400, h: 300 })
  assert.deepEqual(moveFloat(r, 5000, 5000, 1366, 768), { x: 966, y: 468, w: 400, h: 300 })
  assert.deepEqual(resizeFloat(r, -999, -999, 1366, 768), { x: 100, y: 100, w: FLOAT_MIN.w, h: FLOAT_MIN.h })
  assert.deepEqual(resizeFloat(r, 9999, 9999, 1366, 768), { x: 0, y: 0, w: 1366, h: 768 })
  assert.deepEqual(clampFloat({ x: 900, y: 600, w: 400, h: 300 }, 800, 600), { x: 400, y: 300, w: 400, h: 300 })
  assert.equal(keyStep(true), 40)
  const s = setMixerToolsFloat(undockMixerTools(DEFAULT_MIXER_TOOLS), r)
  assert.deepEqual(dockMixerTools(s).float, r)
  assert.deepEqual(openMixerTools(closeMixerTools(s)).float, r)
  assert.equal(resetMixerToolsFloat(s).float, undefined)
})

test('lower splitter height clamps and resets to default', () => {
  assert.equal(clampLowerHeight(1), LOWER_MIN)
  assert.equal(clampLowerHeight(9999), LOWER_MAX)
  assert.equal(setHeight({ open: true, tab: 'piano', height: 200 }, LOWER_DEFAULT).height, LOWER_DEFAULT)
})
