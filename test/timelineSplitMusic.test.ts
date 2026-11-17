/**
 * UX-one-edit-toolbar (F5): timeline.split music-selection branch + one edit toolbar wiring.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { registerCommand, runCommand, clearCommands } from '../src/renderer/src/store/commands'
import { clearSelection } from '../src/renderer/src/store/selection'
import { selectMusic, trySplitSelectedMusicAt, getMusicSelection } from '../src/renderer/src/store/music'
import * as store from '../src/renderer/src/store/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'
import type { MusicClip } from '../src/shared/montage/model'

const item = (i: number): MediaItem => ({
  id: `m${i}`,
  path: `C:/x/${i}.jpg`,
  name: `${i}.jpg`,
  kind: 'image',
  naturalDuration: null,
  width: 10,
  height: 10,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

function loadWithMusic(): MusicClip {
  const clip: MusicClip = { id: 'mc0', sourceId: 'a0', in: 0, duration: 10, fadeIn: 0, fadeOut: 0 }
  const p = store.emptyProject(DEFAULT_RENDER_SETTINGS)
  store.load(
    {
      ...p,
      media: [item(0)],
      audio: [{ id: 'a0', path: 'C:/a0.wav', name: 'a0.wav', duration: 10 }],
      arrangement: { ...p.arrangement, edited: true, music: [clip] }
    },
    'C:/split-music.montage.json'
  )
  clearSelection()
  selectMusic('mc0')
  return clip
}

test('timeline.split music branch: trySplitSelectedMusicAt splits when only music is selected', () => {
  loadWithMusic()
  assert.equal(getMusicSelection(), 'mc0')
  assert.equal(trySplitSelectedMusicAt(4, false), true)
  const music = store.getState().project.arrangement.music ?? []
  assert.equal(music.length, 2)
  assert.equal(music[0].duration, 4)
  assert.equal(music[1].duration, 6)
  assert.equal(music[1].in, 4)
})

test('timeline.split music branch: refuses when musicLocked', () => {
  loadWithMusic()
  const p = store.getState().project
  store.load({ ...p, arrangement: { ...p.arrangement, musicLocked: true } }, 'C:/split-music-locked.montage.json')
  selectMusic('mc0')
  const before = store.getState().project.arrangement.music
  assert.equal(trySplitSelectedMusicAt(4, false), false)
  assert.deepEqual(store.getState().project.arrangement.music, before)
})

test('timeline.split music branch: skips when a video clip is also selected', () => {
  loadWithMusic()
  const before = store.getState().project.arrangement.music
  assert.equal(trySplitSelectedMusicAt(4, true), false)
  assert.deepEqual(store.getState().project.arrangement.music, before)
})

test('runCommand(timeline.split) uses the music branch when only music is selected', async () => {
  loadWithMusic()
  clearCommands()
  // Same decision TimelineView registers for timeline.split (editKey → trySplitSelectedMusicAt).
  registerCommand('timeline.split', {
    run: () => {
      if (!trySplitSelectedMusicAt(4, false)) throw new Error('expected music split')
    }
  })
  assert.equal(await runCommand('timeline.split'), true)
  assert.equal((store.getState().project.arrangement.music ?? []).length, 2)
  clearCommands()
})

test('F5 wiring: Preview has no Edit tools strip; timeline toolbar uses commandId for Split', () => {
  const advanced = readFileSync(new URL('../src/renderer/src/components/AdvancedView.tsx', import.meta.url), 'utf8')
  const timeline = readFileSync(new URL('../src/renderer/src/components/TimelineView.tsx', import.meta.url), 'utf8')
  assert.ok(!advanced.includes("aria-label=\"Edit tools\""), 'Preview must not keep an Edit tools strip')
  assert.ok(advanced.includes("aria-label=\"View\""), 'Focus stays in the Preview view cluster')
  assert.ok(advanced.includes('view.focusMode'), 'Focus remains on Preview')
  assert.ok(!advanced.includes("'timeline.split'"), 'Split is not on Preview')
  assert.ok(timeline.includes("commandId: 'timeline.split'"), 'timeline Split goes through the registry')
  assert.ok(timeline.includes("commandId: 'timeline.rippleDelete'"), 'Ripple is on the timeline toolbar')
  assert.ok(timeline.includes('trySplitSelectedMusicAt'), 'S / timeline.split uses the music branch helper')
})
