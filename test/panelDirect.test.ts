import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/src/store/project'
import { setSceneLayout } from '../src/renderer/src/store/sceneLayout'
import { generateArrangement } from '../src/shared/montage/generate'
import { baseOf, dragPanel, editedLayout, rawRects, withRect } from '../src/shared/montage/layoutEdit'
import { DRAG_START_PX, dragStarted, grabAt, handleBoxes, showDirectHandles, type DirectState } from '../src/shared/montage/panelDirect'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type Layout, type MediaItem, type Project } from '../src/shared/types'

const W = 1920
const H = 1080

test('a press is a click until it moves the threshold, then a drag', () => {
  assert.equal(dragStarted(0, 0), false)
  assert.equal(dragStarted(DRAG_START_PX - 1, 0), false)
  assert.equal(dragStarted(2, 2), false)
  assert.equal(dragStarted(0, -DRAG_START_PX), true)
  assert.equal(dragStarted(3, 3), true)
})

const on: DirectState = { pick: 'clip', playing: false, busy: false, sceneShowing: true }

test('handles show on a selected panel only while paused and no other mode is on', () => {
  assert.equal(showDirectHandles(on), true)
  assert.equal(showDirectHandles({ ...on, pick: null }), false) // deselected (Esc, click on empty space)
  assert.equal(showDirectHandles({ ...on, pick: 'cover' }), false) // a text or overlay is selected instead
  assert.equal(showDirectHandles({ ...on, playing: true }), false)
  assert.equal(showDirectHandles({ ...on, busy: true }), false) // Draw panel, layout editing, framing
  assert.equal(showDirectHandles({ ...on, sceneShowing: false }), false)
})

test('handle hit areas stay inside the panel, never overlap, and leave a body to move even on small panels', () => {
  for (const [w, h] of [[400, 300], [60, 40], [30, 30], [24, 90], [12, 12]]) {
    const hs = handleBoxes(w, h)
    assert.ok(hs.length >= 4)
    for (const a of hs) {
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= h, `${a.id} inside ${w}x${h}`)
      for (const b of hs) {
        if (a === b) continue
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y
        assert.ok(apart, `${a.id} and ${b.id} overlap on ${w}x${h}`)
      }
    }
  }
  // A 30 × 30 panel: the centre is the body, the corners are handles.
  assert.equal(grabAt(15, 15, 30, 30), 'body')
  assert.equal(grabAt(1, 1, 30, 30), 'tl')
  assert.equal(grabAt(29, 29, 30, 30), 'br')
  assert.equal(grabAt(200, 1, 400, 300), 't')
  assert.equal(grabAt(-1, 5, 30, 30), null)
  assert.equal(grabAt(200, 150, 400, 300), 'body')
  assert.equal(handleBoxes(400, 300).length, 8)
})

const item = (id: string): MediaItem => ({ id, path: `C:/lib/${id}.jpg`, name: id, kind: 'image', naturalDuration: null, width: 1920, height: 1080, durationOverride: 2, filter: 'inherit', panels: [] })

function project(layout: Layout = 4): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: '1920x1080' as const, layout, panelTiming: 'independent' as const }
  const r = { media: Array.from({ length: 8 }, (_, i) => item(`m${i}`)), audio: [], render, panels: normalizePanels([], layout), seed: 7 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

test('a direct drag is one undo step; Esc (cancelStep) leaves nothing; a generated layout becomes custom with its base', () => {
  store.load(project(4), null)
  const scene = (): Project['arrangement']['scenes'][number] => store.getState().project.arrangement.scenes[0]
  const id = scene().id
  const before = JSON.stringify(scene().layout)
  assert.equal(baseOf(scene().layout), null)
  const start = rawRects(scene().layout, W, H)
  // One drag: many moves under one key = one step.
  for (const dx of [-20, -60, -140]) {
    const r = dragPanel(start, 3, { b: true, r: true }, dx, -dx / 2, { W, H, snap: false, tol: 0 }, 4).rect
    setSceneLayout(id, editedLayout(scene().layout, withRect(start, 3, r) ?? start, W, H), 'Resize panel', 'pdirect:1', true)
  }
  assert.equal(scene().layout.kind, 'custom')
  assert.ok(baseOf(scene().layout))
  assert.equal(store.getState().undoLabel, 'Resize panel')
  store.undo()
  assert.equal(JSON.stringify(scene().layout), before)
  // The next drag taken back with Esc leaves no step to undo.
  const labelBefore = store.getState().undoLabel
  const r2 = dragPanel(start, 0, {}, 100, 50, { W, H, snap: false, tol: 0 }, 4).rect
  setSceneLayout(id, editedLayout(scene().layout, withRect(start, 0, r2) ?? start, W, H), 'Move panel', 'pdirect:2', true)
  assert.equal(scene().layout.kind, 'custom')
  assert.equal(store.cancelStep('pdirect:2'), true)
  assert.equal(JSON.stringify(scene().layout), before)
  assert.equal(store.getState().undoLabel, labelBefore)
})
