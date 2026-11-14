import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  EDIT_MODES,
  editModeAction,
  getEditMode,
  parseEditMode,
  parseSpotTime,
  planShuffleMove,
  planShuffleRemove,
  planSpotMove,
  resetEditModeForTests,
  setEditMode,
  slipSourceByDelta,
  snapGridForEditMode,
  type EditMode,
  type EditModeGesture
} from '../src/shared/music/editMode'
import type { MusicClip, MusicSection, MusicTrack } from '../src/shared/music/model'

function clip(id: string, start: number, length: number, sourceStart = 0): MusicClip {
  return {
    id,
    media: { kind: 'music', id: `m-${id}` },
    sourceStart,
    length,
    start,
    anchor: 'absolute',
    gainDb: 0,
    fadeIn: 0,
    fadeOut: 0
  }
}

function section(clips: MusicClip[]): MusicSection {
  const track = {
    id: 't1',
    type: 'audio',
    name: 'Audio 1',
    gainDb: 0,
    pan: 0,
    mute: false,
    solo: false,
    clips
  } as MusicTrack
  return {
    version: 1,
    sampleRate: 48000,
    tracks: [track],
    sources: [],
    tempoMap: [{ tick: 0, bpm: 120 }],
    timeSigMap: [{ bar: 1, num: 4, den: 4 }],
    markers: [],
    master: { gainDb: 0 }
  } as unknown as MusicSection
}

test('parseEditMode: known modes and default grid', () => {
  assert.equal(parseEditMode('shuffle'), 'shuffle')
  assert.equal(parseEditMode('slip'), 'slip')
  assert.equal(parseEditMode('spot'), 'spot')
  assert.equal(parseEditMode('grid'), 'grid')
  assert.equal(parseEditMode('nope'), 'grid')
  assert.equal(parseEditMode(null), 'grid')
})

test('behaviour matrix: mode × gesture → action id', () => {
  const gestures: EditModeGesture[] = ['dragBody', 'trim', 'drop', 'delete']
  const expected: Record<EditMode, Record<EditModeGesture, string>> = {
    grid: { dragBody: 'move-snapped', trim: 'trim-snapped', drop: 'drop-snapped', delete: 'delete-gap' },
    slip: { dragBody: 'slip-source', trim: 'trim-free', drop: 'drop-free', delete: 'delete-gap' },
    shuffle: { dragBody: 'move-ripple', trim: 'trim-snapped', drop: 'drop-ripple', delete: 'delete-ripple' },
    spot: { dragBody: 'spot-time', trim: 'trim-free', drop: 'drop-spot', delete: 'delete-gap' }
  }
  for (const mode of EDIT_MODES) {
    for (const g of gestures) {
      assert.equal(editModeAction(mode, g), expected[mode][g], `${mode}/${g}`)
    }
  }
})

test('snapGridForEditMode: Grid refuses off; Spot forces off', () => {
  assert.equal(snapGridForEditMode('grid', 'off'), 'beat')
  assert.equal(snapGridForEditMode('grid', '1/16'), '1/16')
  assert.equal(snapGridForEditMode('spot', 'beat'), 'off')
  assert.equal(snapGridForEditMode('slip', 'off'), 'off')
  assert.equal(snapGridForEditMode('shuffle', 'bar'), 'bar')
})

test('slipSourceByDelta: clamps to source length', () => {
  assert.equal(slipSourceByDelta({ sourceStart: 100 }, 50), 150)
  assert.equal(slipSourceByDelta({ sourceStart: 100 }, -200), 0)
  assert.equal(slipSourceByDelta({ sourceStart: 100 }, 500, 200), 200)
})

test('planShuffleRemove: later same-track clips close the gap', () => {
  const s = section([clip('a', 0, 1000), clip('b', 1000, 500), clip('c', 2000, 500)])
  const cmd = planShuffleRemove(s, ['a'])
  assert.equal(cmd.op, 'batch')
  if (cmd.op !== 'batch') return
  assert.equal(cmd.label, 'Shuffle delete')
  const moves = cmd.commands.filter((c) => c.op === 'moveClip') as { id: string; start: number }[]
  assert.deepEqual(
    moves.map((m) => [m.id, m.start]).sort(),
    [
      ['b', 0],
      ['c', 1000]
    ]
  )
  assert.ok(cmd.commands.some((c) => c.op === 'removeClip' && c.id === 'a'))
})

test('planShuffleMove: same-track ripple places clip and shifts peers', () => {
  const s = section([clip('a', 0, 1000), clip('b', 1000, 500), clip('c', 2000, 500)])
  const cmd = planShuffleMove(s, 'a', 1500)
  assert.equal(cmd.op, 'batch')
  if (cmd.op !== 'batch') return
  const byId = Object.fromEntries(
    cmd.commands.filter((c): c is { op: 'moveClip'; id: string; start: number } => c.op === 'moveClip').map((c) => [c.id, c.start])
  )
  assert.equal(byId.a, 1500)
  // b was at 1000; after removing a's hole it is at 0; dest 1500 pushes it? start 0 < 1500 so stays 0
  assert.equal(byId.b, 0)
  // c was at 2000 → after hole close 1000; 1000 < 1500 stays 1000 — wait: after close, c at 1000, dest 1500, 1000 < 1500 no push.
  // Actually a length 1000 moved to 1500: after close hole, timeline is b@0 len500, c@1000 len500; insert a at 1500 → c stays 1000.
  assert.equal(byId.c, 1000)
})

test('planSpotMove: clamps start', () => {
  assert.deepEqual(planSpotMove('x', -10), { op: 'moveClip', id: 'x', start: 0 })
  assert.deepEqual(planSpotMove('x', 123.7), { op: 'moveClip', id: 'x', start: 124 })
})

test('parseSpotTime: samples, seconds, mm:ss, bar.beat', () => {
  assert.equal(parseSpotTime('48000', 48000), 48000)
  assert.equal(parseSpotTime('1.5s', 48000), 72000)
  assert.equal(parseSpotTime('1:02', 48000), 62 * 48000)
  assert.equal(parseSpotTime('2.1', 48000, 24000), 4 * 24000) // bar2 beat1 = 4 beats * 24000
  assert.equal(parseSpotTime('', 48000), null)
  assert.equal(parseSpotTime('nope', 48000), null)
})

test('session store: set/get transitions', () => {
  resetEditModeForTests('grid')
  assert.equal(getEditMode(), 'grid')
  setEditMode('slip')
  assert.equal(getEditMode(), 'slip')
  setEditMode('spot')
  assert.equal(getEditMode(), 'spot')
  setEditMode('shuffle')
  assert.equal(getEditMode(), 'shuffle')
  setEditMode('grid')
  assert.equal(getEditMode(), 'grid')
  resetEditModeForTests('grid')
})
