import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'
import * as store from '../src/renderer/src/store/project'
import { setSelection } from '../src/renderer/src/store/selection'
import { confirmStackOnSelected, splitTakeOnSelected, stackGroupOnSelected, swapTakeOnSelected } from '../src/renderer/src/store/clipEdits'

;(globalThis as unknown as { window: unknown }).window = { api: { ops: { audit: async () => {} }, library: { op: async () => ({}) } } }

const video = (id: string, path = `C:/lib/${id}.mp4`): MediaItem => ({
  id,
  path,
  name: `${id}.mp4`,
  kind: 'video',
  naturalDuration: 10,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

const panel = (id: string, index: number, clips: ClipInstance[]): ScenePanel => ({ id, index, mirrorOf: null, flip: 'none', offset: 0, length: 8, clips, itemCount: clips.length, passLength: 8 })

function load(media: MediaItem[], withSecondLane: boolean): void {
  const p = store.emptyProject(DEFAULT_RENDER_SETTINGS)
  p.media = media
  const c1: ClipInstance = { id: 'c1', sourceId: 'A', start: 0, duration: 8, hold: 0, filter: 'none', in: 0 }
  const arr: Arrangement = {
    scenes: [{ id: 's1', start: 0, duration: 8, panels: [panel('p1', 0, [c1]), ...(withSecondLane ? [panel('p2', 1, [])] : [])], layout: { kind: 'auto-grid', count: 2 } }],
    duration: 8,
    mediaDuration: 8,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'take-stacks-store-test',
    edited: false
  }
  p.arrangement = arr
  store.load(p, null)
  setSelection(['s1/p1/c1'], 's1/p1/c1')
}

const clip = (panelId = 'p1'): ClipInstance => store.getState().project.arrangement.scenes[0].panels.find((x) => x.id === panelId)!.clips[0]

test('stack, swap, confirm: one undo step each, originals stay in the library', () => {
  load([video('A'), video('B'), video('C')], false)
  assert.equal(stackGroupOnSelected({ ids: ['A', 'B', 'C'] }), 2)
  assert.equal(clip().alts?.length, 2)
  assert.equal(store.getState().undoLabel, 'Stack takes (1 clip)')
  const altB = clip().alts!.find((a) => a.sourceId === 'B')!.id
  assert.ok(swapTakeOnSelected(altB))
  assert.equal(clip().sourceId, 'B')
  assert.equal(confirmStackOnSelected(), 2)
  assert.equal(clip().alts, undefined)
  assert.equal(clip().sourceId, 'B')
  assert.equal(store.getState().project.media.length, 3)
  store.undo()
  assert.equal(clip().alts?.length, 2)
  store.undo()
  assert.equal(clip().sourceId, 'A')
  store.undo()
  assert.equal(clip().alts, undefined)
  assert.equal(store.getState().project.media.length, 3)
})

test('protected media is never stacked', () => {
  load([video('A'), video('B', 'mmlib:B.mp4')], false)
  assert.equal(stackGroupOnSelected({ ids: ['A', 'B'] }), 0)
  assert.equal(clip().alts, undefined)
})

test('split moves a take to the next free lane at the same time; undo puts it back', () => {
  load([video('A'), video('B')], true)
  stackGroupOnSelected({ ids: ['A', 'B'] })
  const alt = clip().alts![0].id
  assert.ok(splitTakeOnSelected(alt))
  assert.equal(clip().alts, undefined)
  const moved = store.getState().project.arrangement.scenes[0].panels[1].clips
  assert.equal(moved.length, 1)
  assert.equal(moved[0].sourceId, 'B')
  assert.equal(moved[0].start, 0)
  store.undo()
  assert.equal(store.getState().project.arrangement.scenes[0].panels[1].clips.length, 0)
  assert.equal(clip().alts?.length, 1)
})

test('split with no free lane changes nothing', () => {
  load([video('A'), video('B')], false)
  stackGroupOnSelected({ ids: ['A', 'B'] })
  assert.equal(splitTakeOnSelected(clip().alts![0].id), false)
  assert.equal(clip().alts?.length, 1)
})
