import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  cancelPointEditPreview,
  getArmedPointEditMode,
  getPointEditGhost,
  getProgramMarks,
  marksForEdit,
  resetPointEditUiForTests,
  resolveTargetPanel,
  setProgramIn,
  setProgramOut,
  setPointEditGhost
} from '../src/renderer/src/components/pointEditUi'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
import type { MediaItem } from '../src/shared/types'
import { commandById, validateCommands } from '../src/shared/commands'

const FPS = 30

const video = (id: string, natural = 10): MediaItem => ({
  id,
  path: `C:/lib/${id}.mp4`,
  name: `${id}.mp4`,
  kind: 'video',
  naturalDuration: natural,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: [],
  marks: { in: 1, out: 3 }
})

function panel(id: string, clips: ClipInstance[]): ScenePanel {
  let t = 0
  for (const c of clips) {
    c.start = t
    t += c.duration
  }
  return {
    id,
    index: 0,
    mirrorOf: null,
    flip: 'none',
    offset: 0,
    length: t,
    clips,
    itemCount: clips.filter((c) => c.sourceId).length,
    passLength: t
  }
}

function arrangement(panels: ScenePanel[]): Arrangement {
  return {
    scenes: [{ id: 's1', start: 0, duration: 6, panels, layout: { kind: 'auto-grid', count: 1 } }],
    duration: 6,
    mediaDuration: 6,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'point-edit-ui-test',
    edited: true
  }
}

test('CE-3pt-ui commands are registered with the task defaults', () => {
  assert.equal(commandById('timeline.insert')?.shortcut, ',')
  assert.equal(commandById('timeline.overwrite')?.shortcut, '.')
  assert.equal(commandById('timeline.replace')?.shortcut, 'F11')
  assert.equal(commandById('timeline.fitToFill')?.shortcut, 'Shift+F11')
  assert.deepEqual(validateCommands(), [])
})

test('marksForEdit: 3-point insert infers program Out from source span', () => {
  resetPointEditUiForTests()
  const item = video('a')
  const r = marksForEdit(item, FPS, 2, 'insert')
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.srcIn, 1)
  assert.equal(r.srcOut, 3)
  assert.equal(r.timelineIn, 2)
  assert.equal(r.timelineOut, 4)
})

test('marksForEdit: fit-to-fill refuses without program Out', () => {
  resetPointEditUiForTests()
  const r = marksForEdit(video('a'), FPS, 1, 'fitToFill')
  assert.equal(r.ok, false)
})

test('program marks + resolveTargetPanel', () => {
  resetPointEditUiForTests()
  setProgramIn(1.5, FPS)
  setProgramOut(3.5, FPS)
  assert.deepEqual(getProgramMarks(), { in: 1.5, out: 3.5 })
  const a = arrangement([
    panel('p1', [{ id: 'c1', sourceId: 'a', start: 0, duration: 4, hold: 0, filter: 'none' }])
  ])
  const t = resolveTargetPanel(a, 1, 0)
  assert.ok(t)
  assert.equal(t?.panelId, 'p1')
  assert.equal(t?.panelIndex, 0)
})

test('cancelPointEditPreview clears ghost and arm', () => {
  resetPointEditUiForTests()
  setPointEditGhost({
    mode: 'insert',
    mediaId: 'a',
    sceneId: 's1',
    panelId: 'p1',
    panelIndex: 0,
    timelineIn: 0,
    timelineOut: 2,
    srcIn: 0,
    srcOut: 2
  })
  assert.ok(getPointEditGhost())
  cancelPointEditPreview()
  assert.equal(getPointEditGhost(), null)
  assert.equal(getArmedPointEditMode(), null)
})
