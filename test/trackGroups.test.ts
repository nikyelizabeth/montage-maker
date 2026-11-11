import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  defaultTrackGroupsView,
  expandForTrack,
  groupMusicTracks,
  isCollapsed,
  isMusicTrackHidden,
  musicGroupForType,
  musicGroupKey,
  parseTrackGroupsView,
  sectionKey,
  toggleCollapsed,
  toggleSectionGroups,
  VIDEO_PURPOSE_LABEL_FOR_BAND
} from '../src/shared/trackGroups'

test('musicGroupForType maps known types; unknown → other', () => {
  assert.equal(musicGroupForType('audio'), 'audio')
  assert.equal(musicGroupForType('midi'), 'midi')
  assert.equal(musicGroupForType('instrument'), 'midi')
  assert.equal(musicGroupForType('drum'), 'drums')
  assert.equal(musicGroupForType('bus'), 'buses')
  assert.equal(musicGroupForType('aux'), 'buses')
  assert.equal(musicGroupForType('master'), 'master')
  assert.equal(musicGroupForType('folder'), 'other')
  assert.equal(musicGroupForType('weird'), 'other')
})

test('groupMusicTracks: only non-empty groups; project order inside each group', () => {
  const tracks = [
    { id: 'a1', type: 'audio' },
    { id: 'm1', type: 'midi' },
    { id: 'a2', type: 'audio' },
    { id: 'd1', type: 'drum' },
    { id: 'b1', type: 'bus' },
    { id: 'f1', type: 'folder' }
  ]
  const g = groupMusicTracks(tracks)
  assert.deepEqual(
    g.map((x) => x.id),
    ['audio', 'midi', 'drums', 'buses', 'other']
  )
  assert.deepEqual(
    g.find((x) => x.id === 'audio')!.tracks.map((t) => t.id),
    ['a1', 'a2']
  )
  assert.equal(g.find((x) => x.id === 'midi')!.label, 'MIDI / Instruments')
  assert.equal(g.find((x) => x.id === 'master'), undefined)
})

test('collapse helpers: section hides all; group hides its types; expand-on-select', () => {
  let v = defaultTrackGroupsView()
  assert.equal(isMusicTrackHidden(v, 'midi'), false)
  v = toggleCollapsed(v, musicGroupKey('midi'))
  assert.equal(isCollapsed(v, musicGroupKey('midi')), true)
  assert.equal(isMusicTrackHidden(v, 'midi'), true)
  assert.equal(isMusicTrackHidden(v, 'audio'), false)
  v = expandForTrack(v, 'midi')
  assert.equal(isMusicTrackHidden(v, 'midi'), false)
  v = toggleCollapsed(v, sectionKey('music'))
  assert.equal(isMusicTrackHidden(v, 'audio'), true)
  v = expandForTrack(v, 'audio')
  assert.equal(isCollapsed(v, sectionKey('music')), false)
})

test('Alt+section: collapse all groups or expand all when any collapsed', () => {
  let v = defaultTrackGroupsView()
  v = toggleSectionGroups(v, 'music', ['audio', 'midi'])
  assert.ok(isCollapsed(v, musicGroupKey('audio')))
  assert.ok(isCollapsed(v, musicGroupKey('midi')))
  v = toggleSectionGroups(v, 'music', ['audio', 'midi'])
  assert.equal(isCollapsed(v, musicGroupKey('audio')), false)
  assert.equal(isCollapsed(v, musicGroupKey('midi')), false)
})

test('parseTrackGroupsView: defaults, keeps valid keys, drops junk', () => {
  assert.deepEqual(parseTrackGroupsView(null), { collapsed: [] })
  assert.deepEqual(parseTrackGroupsView({ collapsed: ['music', 'music:midi', 'nope', 1] }).collapsed.sort(), [
    'music',
    'music:midi'
  ])
  assert.deepEqual(parseTrackGroupsView({ collapsed: 'music' }), { collapsed: [] })
})

test('video band display labels follow purpose taxonomy', () => {
  assert.equal(VIDEO_PURPOSE_LABEL_FOR_BAND.panels, 'Video')
  assert.equal(VIDEO_PURPOSE_LABEL_FOR_BAND.music, 'Audio (video sound)')
  assert.equal(VIDEO_PURPOSE_LABEL_FOR_BAND.backgrounds, 'Other')
  assert.equal(VIDEO_PURPOSE_LABEL_FOR_BAND.text, 'Titles / Text')
})

test('collapsed tracks remain in the model (audible/rendered) — view hide only', () => {
  const tracks = [
    { id: 'a1', type: 'audio', mute: false },
    { id: 'm1', type: 'midi', mute: false }
  ]
  const v = toggleCollapsed(defaultTrackGroupsView(), musicGroupKey('midi'))
  // Grouping still returns every track; hide is a separate view query.
  assert.equal(groupMusicTracks(tracks).flatMap((g) => g.tracks).length, 2)
  assert.equal(isMusicTrackHidden(v, 'midi'), true)
  assert.equal(tracks.find((t) => t.id === 'm1')!.mute, false)
})
