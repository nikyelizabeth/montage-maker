import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COMMANDS, commandById } from '../src/shared/commands'
import {
  MUSIC_VIEW_LABELS,
  panelsFor,
  parseViewMode,
  setMusicViewMode,
  toggleEditMix
} from '../src/renderer/src/components/music/musicViewMode'

test('view modes only rearrange existing panels', () => {
  assert.deepEqual(panelsFor('arrange'), { arrangement: true, lower: true, mixer: true })
  assert.deepEqual(panelsFor('mix'), { arrangement: false, lower: false, mixer: true })
  assert.deepEqual(panelsFor('edit'), { arrangement: true, lower: true, mixer: false })
})

test('unknown stored value falls back to arrange', () => {
  assert.equal(parseViewMode(null), 'arrange')
  assert.equal(parseViewMode('junk'), 'arrange')
  assert.equal(parseViewMode('mix'), 'mix')
})

test('visible labels keep Mix and F10 Editor (not Edit menu collision)', () => {
  assert.equal(MUSIC_VIEW_LABELS.arrange, 'Arrange')
  assert.equal(MUSIC_VIEW_LABELS.mix, 'Mix')
  assert.equal(MUSIC_VIEW_LABELS.edit, 'Editor')
})

test('toggleEditMix switches Editor ↔ Mix; Arrange goes to Mix', () => {
  setMusicViewMode('edit')
  assert.equal(toggleEditMix('edit'), 'mix')
  assert.equal(toggleEditMix('mix'), 'edit')
  assert.equal(toggleEditMix('arrange'), 'mix')
})

test('PARITY-DAW-edit-mix: view commands and shared mute/solo/arm ids', () => {
  for (const id of ['music.viewArrange', 'music.viewMix', 'music.viewEdit', 'music.toggleEditMix']) {
    const d = commandById(id)
    assert.ok(d, id)
    assert.equal(d!.scope, 'music')
  }
  assert.equal(commandById('music.toggleEditMix')!.shortcut, 'Mod+=')
  // One command id each for mute / solo / arm (Edit and Mix and detached mixer bind the same handlers).
  for (const id of ['music.muteTrack', 'music.soloTrack', 'music.armTrack']) {
    assert.equal(COMMANDS.filter((c) => c.id === id).length, 1, id)
  }
  assert.ok(commandById('window.popOutMusicMixer'), 'detached Mix still registered')
})
