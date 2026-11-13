import assert from 'node:assert/strict'
import test from 'node:test'
import { INSERT_TYPES, newInsert } from '../src/shared/audioInserts'
import { musicAudioLimitations, musicRenderRefusal } from '../src/shared/music/availability'
import { starterMusicSection } from '../src/shared/music/starter'
import { VIEW_READY, isOpenableKind } from '../src/shared/workspace'

test('finished direct audio projects remain renderable and archived recording passes do not block the latest clip', () => {
  const section = starterMusicSection()
  assert.equal(musicRenderRefusal(section), null)
  section.takeLanes = [{ id: 'lane', trackId: section.tracks[0]!.id, takeIds: [] }]
  assert.deepEqual(musicAudioLimitations(section), [])
})

test('non-audio tracks get an explicit render refusal without losing data; built-in effects, routing and comps do not', () => {
  const section = starterMusicSection()
  section.master.inserts = [newInsert('master-eq', 'eq')]
  section.tracks[0]!.inserts = [newInsert('track-eq', 'eq')]
  section.tracks[1]!.type = 'midi'
  section.comps = [{ id: 'comp', trackId: section.tracks[0]!.id, regions: [], fadeLength: 0, fadeCurve: 'linear' }]
  const before = JSON.stringify(section)
  const reason = musicRenderRefusal(section)!
  assert.doesNotMatch(reason, /insert/i) // 3589a: built-in inserts play and export
  assert.doesNotMatch(reason, /routing/)
  assert.match(reason, /Non-audio/)
  assert.doesNotMatch(reason, /comping/) // 3436e: comps play and render
  assert.match(reason, /Saved data is kept/)
  assert.equal(JSON.stringify(section), before)
})

test('routing and the 8 built-in insert types are renderable; an unknown future type and too many delay/reverb still refuse', () => {
  const routed = starterMusicSection()
  routed.tracks[1]!.type = 'bus'
  Object.assign(routed.tracks[0]!, { invert: true, parent: routed.tracks[1]!.id, sends: [{ id: 'send', to: 'aux', level: -6, post: true }], output: { to: routed.tracks[1]!.id } })
  assert.equal(musicRenderRefusal(routed), null)
  const section = starterMusicSection()
  section.tracks[0]!.inserts = INSERT_TYPES.slice(0, 6).map((t) => newInsert(`a-${t}`, t))
  section.tracks[1]!.inserts = [newInsert('b-delay', 'delay'), newInsert('b-reverb', 'reverb')]
  section.master.inserts = [newInsert('m-limiter', 'limiter')]
  assert.equal(musicRenderRefusal(section), null)
  assert.deepEqual(musicAudioLimitations(section), [])
  const future = structuredClone(section)
  ;(future.tracks[0]!.inserts![0] as { type: string }).type = 'chorus'
  const before = JSON.stringify(future)
  assert.match(musicRenderRefusal(future)!, /Unknown insert effects/)
  assert.equal(JSON.stringify(future), before, 'saved data is kept')
  const heavy = starterMusicSection()
  heavy.master.inserts = Array.from({ length: 5 }, (_, i) => newInsert(`m${i}`, 'reverb'))
  heavy.tracks[0]!.inserts = Array.from({ length: 4 }, (_, i) => newInsert(`d${i}`, 'delay'))
  assert.match(musicRenderRefusal(heavy)!, /More than 8 delay or reverb inserts/)
})

test('plugin hosting and unfinished detached music panels remain unavailable', () => {
  assert.equal(isOpenableKind('pluginBrowser'), false)
  assert.equal(isOpenableKind('pluginEditor'), false)
  // DAW-CARRY-5b: the arrangement has a real pop-out body (record arm and file drops stay editor-only).
  assert.equal(VIEW_READY.includes('arrangement'), true)
  // DAW-CARRY-5: the music mixer has a real pop-out body (ViewApp MusicBody); recording/tuner/metronome stay editor-only.
  assert.equal(VIEW_READY.includes('musicMixer'), true)
  assert.equal(VIEW_READY.includes('pianoRoll'), true)
  assert.equal(VIEW_READY.includes('transport'), true)
})
