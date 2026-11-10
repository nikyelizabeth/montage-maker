/**
 * FC3 cp4: cross-studio music+video edit is one immer atomic group (one undo restores both).
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { TempoMap } from '../src/shared/music/timebase'
import { relocateArrangementClipsAfterTempoChange, setVideoClipAnchor } from '../src/shared/music/videoAnchors'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import * as store from '../src/renderer/src/store/project'

const SR = 48000
const sig = [{ bar: 1, num: 4, den: 4 }]

test('one edit() that changes music tempo and beat-anchored video undoes as a single step', () => {
  const base = store.emptyProject(DEFAULT_RENDER_SETTINGS)
  const scene = base.arrangement.scenes[0]
  assert.ok(scene, 'empty project has a scene')
  const panel = scene.panels[0]
  assert.ok(panel, 'empty project has a panel')
  panel.clips = [{ id: `${panel.id}.0`, sourceId: null, start: 2, duration: 1, hold: 0, filter: 'none' }]
  base.arrangement.edited = true
  const music = emptyMusicSection(SR)
  store.load({ ...base, music }, 'C:/fc3-cross.montage.json')

  const beforeMap = { tempo: [{ tick: 0, bpm: 120 }], sig }
  const afterMap = { tempo: [{ tick: 0, bpm: 90 }], sig }
  const before = new TempoMap(beforeMap, SR)
  const after = new TempoMap(afterMap, SR)
  const fps = { num: 30, den: 1 }

  store.edit('Cross-studio tempo + beat video', (d) => {
    const c = d.arrangement.scenes[0].panels[0].clips[0]
    setVideoClipAnchor(c, 'beat', before, fps)
    const startBeat = c.start
    relocateArrangementClipsAfterTempoChange(d.arrangement.scenes, before, after, fps)
    assert.notEqual(c.start, startBeat)
    const r = applyMusicCommand(d.music, { op: 'setTempo', tick: 0, bpm: 90 })
    assert.equal(r.ok, true, r.ok ? '' : r.reason)
    d.music = (r as { section: MusicSection }).section as typeof d.music
    d.arrangement.edited = true
  })

  const mid = store.getState().project
  const clipMid = mid.arrangement.scenes[0].panels[0].clips[0]
  assert.equal(clipMid.timeAnchor, 'beat')
  assert.ok(clipMid.anchorTick !== undefined)
  assert.notEqual(clipMid.start, 2)
  assert.equal((mid.music as MusicSection).tempoMap[0].bpm, 90)

  assert.equal(store.getState().undoLabel, 'Cross-studio tempo + beat video')
  store.undo()
  const undone = store.getState().project
  const clip0 = undone.arrangement.scenes[0].panels[0].clips[0]
  assert.equal(clip0.timeAnchor, undefined)
  assert.equal(clip0.anchorTick, undefined)
  assert.equal(clip0.start, 2)
  assert.equal((undone.music as MusicSection).tempoMap[0].bpm, 120)

  store.redo()
  const redone = store.getState().project
  assert.equal(redone.arrangement.scenes[0].panels[0].clips[0].timeAnchor, 'beat')
  assert.equal((redone.music as MusicSection).tempoMap[0].bpm, 90)
})
