import test from 'node:test'
import assert from 'node:assert/strict'
import { createInspectorRegistry } from '../src/shared/inspector'
import { MUSIC_SECTIONS, musicKindOf, registerMusicInspector } from '../src/shared/music/inspectorKinds'
import { starterMusicSection } from '../src/shared/music/starter'
import { stepBeat } from '../src/shared/music/snap'
import { TempoMap } from '../src/shared/music/timebase'
import { commandForKey } from '../src/shared/shortcuts'
import type { MusicSection } from '../src/shared/music/model'

const key = (k: string, extra: object = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...extra })

test('music keys are live only in Music Studio and never while typing', () => {
  const ctx = { typing: false, unlocked: true }
  // Bare L is music.loopToggle in Music Studio and video-scope shuttle forward in Video (TL-keymap-ui).
  for (const [k, id] of [[' ', 'music.playStop'], ['l', 'music.loopToggle'], ['ArrowLeft', 'music.locateBack'], ['ArrowRight', 'music.locateForward']] as const) {
    assert.equal(commandForKey(key(k), 'win32', { ...ctx, studio: 'music' }), id, k)
    const inVideo = commandForKey(key(k), 'win32', { ...ctx, studio: 'video' })
    if (k === 'l') assert.equal(inVideo, 'playback.shuttleForward', 'l in video is shuttle')
    else assert.equal(inVideo, null, `${k} in video`)
    assert.equal(commandForKey(key(k), 'win32', { ...ctx, studio: 'music', typing: true }), null, `${k} typing`)
  }
  assert.equal(commandForKey(key('z', { ctrlKey: true }), 'win32', { typing: false, unlocked: true, studio: 'music' }), 'edit.undo')
  assert.equal(commandForKey(key(' '), 'win32', { typing: false, unlocked: false, studio: 'music' }), null)
})

test('stepBeat moves to the previous / next beat line and never below 0', () => {
  const s = starterMusicSection({ bpm: 120 })
  const map = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const beat = s.sampleRate / 2 // 120 bpm, quarter-note beats
  assert.equal(stepBeat(0, 1, map), beat)
  assert.equal(stepBeat(beat, 1, map), 2 * beat)
  assert.equal(stepBeat(beat + 10, 1, map), 2 * beat)
  assert.equal(stepBeat(beat + 10, -1, map), beat)
  assert.equal(stepBeat(beat, -1, map), 0)
  assert.equal(stepBeat(0, -1, map), 0)
})

test('music Inspector kinds register their own categories and sections', () => {
  const reg = createInspectorRegistry()
  assert.ok(!reg.kinds().includes('audioClip'), 'not registered by default')
  registerMusicInspector(reg)
  for (const k of ['musicProject', 'audioTrack', 'audioClip']) assert.ok(reg.kinds().includes(k), k)
  const all = new Set(Object.values(MUSIC_SECTIONS))
  assert.deepEqual(reg.applicable('audioTrack', all), ['general', 'track'])
  assert.deepEqual(reg.applicable('audioClip', all), ['general', 'clip'])
  assert.deepEqual(reg.applicable('musicProject', all), ['general', 'song'])
  assert.deepEqual(reg.sectionsOf('clip'), ['musicClip'])
  assert.equal(reg.kindLabel('audioClip'), 'Audio clip')
  // the video kinds are unchanged
  assert.deepEqual(reg.categoriesFor('clip').slice(0, 2), ['general', 'effects'])
})

test('the selection decides the music kind; vanished ids fall back to the song', () => {
  const s: MusicSection = starterMusicSection()
  const t = s.tracks[0]!
  const withClip: MusicSection = { ...s, tracks: [{ ...t, clips: [{ id: 'c1', start: 0, length: 100, sourceStart: 0, media: { kind: 'music', id: 'm' } } as never] }, ...s.tracks.slice(1)] }
  assert.equal(musicKindOf({ clips: [], track: null }, withClip), 'musicProject')
  assert.equal(musicKindOf({ clips: [], track: t.id }, withClip), 'audioTrack')
  assert.equal(musicKindOf({ clips: ['c1'], track: null }, withClip), 'audioClip')
  assert.equal(musicKindOf({ clips: ['gone'], track: null }, withClip), 'musicProject')
  assert.equal(musicKindOf({ clips: [], track: 'gone' }, withClip), 'musicProject')
})
