import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addAlternate, cycleAlternate } from '../src/shared/montage/alternates'
import { locate, refKey, splitClip, type ClipRef } from '../src/shared/montage/edit'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

;(globalThis as unknown as { window: unknown }).window = { api: { ops: { audit: async () => {} }, library: { op: async () => ({}) } } }

const FPS = 30

const video = (id: string, len = 20): MediaItem => ({
  id,
  path: `C:/lib/${id}.mp4`,
  name: `${id}.mp4`,
  kind: 'video',
  naturalDuration: len,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

function arrangementWithAlts(): { a: Arrangement; ref: ClipRef; item: MediaItem } {
  const item = video('A')
  const c: ClipInstance = {
    id: 'c1',
    sourceId: 'A',
    start: 0,
    duration: 8,
    hold: 0,
    filter: 'none',
    in: 1,
    title: 'Angle A',
    alts: [
      { id: 'alt1', sourceId: 'B', in: 2, title: 'Angle B', kind: 'take' },
      { id: 'alt2', sourceId: 'C', in: 3, title: 'Angle C', kind: 'take' }
    ]
  }
  const panel: ScenePanel = {
    id: 'p1',
    index: 0,
    mirrorOf: null,
    flip: 'none',
    offset: 0,
    length: 8,
    clips: [c],
    itemCount: 1,
    passLength: 8
  }
  const a: Arrangement = {
    scenes: [{ id: 's1', start: 0, duration: 8, panels: [panel], layout: { kind: 'auto-grid', count: 1 } }],
    duration: 8,
    mediaDuration: 8,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'split-clip-alts-test',
    edited: false
  }
  return { a, ref: { scene: 's1', panel: 'p1', clip: 'c1' }, item }
}

const snap = (c: ClipInstance) => ({
  sourceId: c.sourceId,
  in: c.in,
  title: c.title,
  alts: (c.alts ?? []).map((x) => ({ ...x }))
})

test('splitClip deep-copies alts: cycling one half does not change the other', () => {
  const { a, ref, item } = arrangementWithAlts()
  const first = locate(a, ref)!.clip
  const before = snap(first)
  const secondRef = splitClip(a, ref, 4, FPS, item)
  assert.ok(secondRef)
  const left = locate(a, ref)!.clip
  const right = locate(a, secondRef)!.clip
  assert.notEqual(left.alts, right.alts)
  assert.notEqual(left.alts![0], right.alts![0])
  assert.deepEqual(snap(left), before)
  assert.deepEqual(snap(right).alts, before.alts)
  assert.ok(cycleAlternate(right, 1))
  assert.equal(right.sourceId, 'B')
  assert.deepEqual(snap(left), before)
  assert.notDeepEqual(snap(right), before)
})

test('split then cycle alternate: undo restores both halves', async () => {
  const store = await import('../src/renderer/src/store/project')
  const sel = await import('../src/renderer/src/store/selection')
  const edits = await import('../src/renderer/src/store/clipEdits')
  const { a, ref, item } = arrangementWithAlts()
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, fps: FPS, layout: 1 })
  store.load(
    {
      ...p,
      media: [item, video('B'), video('C')],
      arrangement: a
    },
    null
  )
  sel.setSelection([refKey(ref)])
  assert.equal(edits.splitAt(4, 'selected'), 1)
  const panel = store.getState().project.arrangement.scenes[0].panels[0]
  assert.equal(panel.clips.length, 2)
  const leftId = panel.clips[0].id
  const rightId = panel.clips[1].id
  const leftBefore = snap(panel.clips[0])
  const rightBefore = snap(panel.clips[1])
  sel.setSelection([refKey({ scene: 's1', panel: 'p1', clip: rightId })])
  assert.equal(edits.cycleSelectedAlternates(1), 1)
  const after = store.getState().project.arrangement.scenes[0].panels[0].clips
  assert.equal(after.find((c) => c.id === rightId)!.sourceId, 'B')
  assert.deepEqual(snap(after.find((c) => c.id === leftId)!), leftBefore)
  store.undo()
  const restored = store.getState().project.arrangement.scenes[0].panels[0].clips
  assert.deepEqual(snap(restored.find((c) => c.id === leftId)!), leftBefore)
  assert.deepEqual(snap(restored.find((c) => c.id === rightId)!), rightBefore)
})

test('addAlternate then split keeps independent stacks', () => {
  const item = video('A')
  const c: ClipInstance = { id: 'c1', sourceId: 'A', start: 0, duration: 6, hold: 0, filter: 'none' }
  assert.ok(addAlternate(c, { sourceId: 'B', kind: 'shot' }))
  const panel: ScenePanel = {
    id: 'p1',
    index: 0,
    mirrorOf: null,
    flip: 'none',
    offset: 0,
    length: 6,
    clips: [c],
    itemCount: 1,
    passLength: 6
  }
  const a: Arrangement = {
    scenes: [{ id: 's1', start: 0, duration: 6, panels: [panel], layout: { kind: 'auto-grid', count: 1 } }],
    duration: 6,
    mediaDuration: 6,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'split-clip-alts-test',
    edited: false
  }
  const ref: ClipRef = { scene: 's1', panel: 'p1', clip: 'c1' }
  const second = splitClip(a, ref, 3, FPS, item)!
  const left = locate(a, ref)!.clip
  const right = locate(a, second)!.clip
  assert.ok(addAlternate(right, { sourceId: 'C', kind: 'shot' }))
  assert.equal(left.alts?.length, 1)
  assert.equal(right.alts?.length, 2)
})
