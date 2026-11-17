import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addRowOpensMenu,
  bottomGroupBodyScrubs,
  clipTrimEdge,
  groupHeaderAction,
  isAdditiveSelect,
  isSlipModifier,
  musicMixBtnEdit,
  nextLaneColor,
  nextSceneSelection,
  panelLabelBtnIndex,
  panelLaneBtnEdit,
  panelSoundBtnEdit,
  panelTrackBtnEdit,
  panelsSummaryScrubs,
  rulerBandKind
} from '../src/renderer/src/components/timelineViewPointerDownHelpers'

test('groupHeaderAction prefers add, then Alt toggle-all, else toggle', () => {
  assert.equal(groupHeaderAction(true, true, false), 'add')
  assert.equal(groupHeaderAction(true, true, true), 'add')
  assert.equal(groupHeaderAction(false, true, true), 'toggleAll')
  assert.equal(groupHeaderAction(true, false, true), 'toggleAll')
  assert.equal(groupHeaderAction(true, false, false), 'toggle')
  assert.equal(groupHeaderAction(false, false, false), 'toggle')
})

test('musicMixBtnEdit mute/solo labels and patches', () => {
  assert.deepEqual(musicMixBtnEdit(0, undefined), { label: 'Mute the music', patch: { musicMute: true } })
  assert.deepEqual(musicMixBtnEdit(0, { musicMute: true }), { label: 'Unmute the music', patch: { musicMute: false } })
  assert.deepEqual(musicMixBtnEdit(1, undefined), { label: 'Solo the music', patch: { musicSolo: true } })
  assert.deepEqual(musicMixBtnEdit(1, { musicSolo: true }), { label: 'Unsolo the music', patch: { musicSolo: false } })
  assert.equal(musicMixBtnEdit(2, undefined), null)
})

test('panelSoundBtnEdit mute/solo copy and clear-on-unmute', () => {
  assert.equal(panelSoundBtnEdit(-1, 0, undefined), null)
  assert.deepEqual(panelSoundBtnEdit(0, 2, undefined), { patch: { mute: true }, label: 'Mute panel 3' })
  assert.deepEqual(panelSoundBtnEdit(0, 2, { mute: true }), { patch: { mute: undefined }, label: 'Unmute panel 3' })
  assert.deepEqual(panelSoundBtnEdit(1, 0, undefined), { patch: { solo: true }, label: 'Solo panel 1' })
  assert.deepEqual(panelSoundBtnEdit(1, 0, { solo: true }), { patch: { solo: undefined }, label: 'Unsolo panel 1' })
  assert.equal(panelSoundBtnEdit(2, 0, undefined), null)
})

test('panelLaneBtnEdit lock and sync labels', () => {
  assert.equal(panelLaneBtnEdit(0, { label: 'Main' }), null)
  const lock = panelLaneBtnEdit(2, { locked: false, label: 'Main' })
  assert.equal(lock?.kind, 'lock')
  assert.equal(lock?.next, true)
  assert.equal(lock?.aria, 'Lock track')
  const sync = panelLaneBtnEdit(3, { syncLock: true, label: 'Music' })
  assert.equal(sync?.kind, 'sync')
  assert.equal(sync?.next, false)
  assert.equal(sync?.aria, 'Clear sync lock')
})

test('panelTrackBtnEdit hide and colour cycle', () => {
  const hide = panelTrackBtnEdit(4, { hidden: false, label: 'Main' })
  assert.equal(hide?.kind, 'hide')
  assert.equal(hide?.next, true)
  const show = panelTrackBtnEdit(4, { hidden: true, label: 'Main' })
  assert.equal(show?.kind, 'hide')
  assert.equal(show?.next, false)
  const palette = [
    { hex: '#e5484d', name: 'Red' },
    { hex: '#0090ff', name: 'Blue' }
  ]
  const c1 = panelTrackBtnEdit(5, { label: 'Main', palette })
  assert.equal(c1?.kind, 'color')
  assert.equal(c1?.next, '#e5484d')
  const c2 = panelTrackBtnEdit(5, { color: '#e5484d', label: 'Main', palette })
  assert.equal(c2?.kind, 'color')
  assert.equal(c2?.next, '#0090ff')
  const c3 = panelTrackBtnEdit(5, { color: '#0090ff', label: 'Main', palette })
  assert.equal(c3?.kind, 'color')
  assert.equal(c3?.next, '')
  assert.equal(panelTrackBtnEdit(0, { label: 'Main' }), null)
  assert.equal(nextLaneColor(undefined, palette), '#e5484d')
  assert.equal(nextLaneColor('#0090ff', palette), '')
})

test('panelLabelBtnIndex requires a valid row with mute/solo chrome', () => {
  assert.equal(panelLabelBtnIndex(-1, true, 0), -1)
  assert.equal(panelLabelBtnIndex(0, false, 0), -1)
  assert.equal(panelLabelBtnIndex(1, true, 0), 0)
  assert.equal(panelLabelBtnIndex(1, true, 1), 1)
})

test('rulerBandKind marker then scrub then none', () => {
  assert.equal(rulerBandKind({ y: 4, rulerH: 20, x: 100, labelW: 80, hasMarker: true, inMusic: false }), 'marker')
  assert.equal(rulerBandKind({ y: 4, rulerH: 20, x: 100, labelW: 80, hasMarker: false, inMusic: false }), 'scrub')
  assert.equal(rulerBandKind({ y: 40, rulerH: 20, x: 100, labelW: 80, hasMarker: false, inMusic: true }), 'scrub')
  assert.equal(rulerBandKind({ y: 40, rulerH: 20, x: 40, labelW: 80, hasMarker: false, inMusic: true }), 'none')
  assert.equal(rulerBandKind({ y: 40, rulerH: 20, x: 100, labelW: 80, hasMarker: true, inMusic: false }), 'none')
})

test('addRow / bottom body / panels summary scrub gates', () => {
  assert.equal(addRowOpensMenu(true, 10, 80), true)
  assert.equal(addRowOpensMenu(true, 90, 80), false)
  assert.equal(addRowOpensMenu(false, 10, 80), false)
  assert.equal(bottomGroupBodyScrubs(false, 100, 80), true)
  assert.equal(bottomGroupBodyScrubs(true, 100, 80), false)
  assert.equal(bottomGroupBodyScrubs(false, 40, 80), false)
  assert.equal(panelsSummaryScrubs(true, 100, 80), true)
  assert.equal(panelsSummaryScrubs(true, 40, 80), false)
  assert.equal(panelsSummaryScrubs(false, 100, 80), false)
})

test('clipTrimEdge prefers end when both near, skips early/cut', () => {
  assert.equal(clipTrimEdge({ x: 10, x0: 10, x1: 100, edgePx: 6, early: false, cut: false }), 'start')
  assert.equal(clipTrimEdge({ x: 100, x0: 10, x1: 100, edgePx: 6, early: false, cut: false }), 'end')
  assert.equal(clipTrimEdge({ x: 10, x0: 10, x1: 100, edgePx: 6, early: true, cut: false }), null)
  assert.equal(clipTrimEdge({ x: 100, x0: 10, x1: 100, edgePx: 6, early: false, cut: true }), null)
  assert.equal(clipTrimEdge({ x: 50, x0: 10, x1: 100, edgePx: 6, early: false, cut: false }), null)
  // Both edges near (tiny clip): end wins, matching prior nearEnd || nearStart order with end first in helper.
  assert.equal(clipTrimEdge({ x: 10, x0: 10, x1: 12, edgePx: 6, early: false, cut: false }), 'end')
})

test('modifier helpers', () => {
  assert.equal(isSlipModifier(true, false, false, false), true)
  assert.equal(isSlipModifier(true, true, false, false), false)
  assert.equal(isAdditiveSelect(true, false, false), true)
  assert.equal(isAdditiveSelect(false, true, false), true)
  assert.equal(isAdditiveSelect(false, false, true), true)
  assert.equal(isAdditiveSelect(false, false, false), false)
})

test('nextSceneSelection additive toggle and sole-clear', () => {
  assert.deepEqual(nextSceneSelection(['a'], 'a', false), [])
  assert.deepEqual(nextSceneSelection(['a', 'b'], 'a', false), ['a'])
  assert.deepEqual(nextSceneSelection(['a'], 'b', false), ['b'])
  assert.deepEqual(nextSceneSelection(['a'], 'b', true), ['a', 'b'])
  assert.deepEqual(nextSceneSelection(['a', 'b'], 'a', true), ['b'])
})
