import assert from 'node:assert/strict'
import test from 'node:test'
import { newInsert } from '../src/shared/audioInserts'
import { musicAudioLimitations, musicRenderRefusal } from '../src/shared/music/availability'
import { starterMusicSection } from '../src/shared/music/starter'
import { VIEW_READY, isOpenableKind } from '../src/shared/workspace'

test('finished direct audio projects remain renderable and archived recording passes do not block the latest clip', () => {
  const section = starterMusicSection()
  assert.equal(musicRenderRefusal(section), null)
  section.takeLanes = [{ id: 'lane', trackId: section.tracks[0]!.id, takeIds: [] }]
  assert.deepEqual(musicAudioLimitations(section), [])
})

test('saved effects, routing, non-audio tracks and comps get an explicit render refusal without losing data', () => {
  const section = starterMusicSection()
  section.master.inserts = [newInsert('master-eq', 'eq')]
  section.tracks[0]!.inserts = [newInsert('track-eq', 'eq')]
  section.tracks[1]!.type = 'bus'
  section.tracks[0]!.parent = section.tracks[1]!.id
  section.tracks[0]!.invert = true
  section.comps = [{ id: 'comp', trackId: section.tracks[0]!.id, regions: [], fadeLength: 0, fadeCurve: 'linear' }]
  const before = JSON.stringify(section)
  const reason = musicRenderRefusal(section)!
  assert.match(reason, /Saved insert effects/)
  assert.match(reason, /routing/)
  assert.match(reason, /Non-audio/)
  assert.match(reason, /Take comping/)
  assert.match(reason, /Saved data is kept/)
  assert.equal(JSON.stringify(section), before)
})

test('unwired settings are detected even on ordinary audio tracks', () => {
  for (const change of [{ invert: true }, { parent: 'folder' }, { sends: [{ id: 'send', to: 'aux', level: -6, post: true }] }, { output: { to: 'bus' } }]) {
    const section = starterMusicSection()
    Object.assign(section.tracks[0]!, change)
    assert.match(musicRenderRefusal(section)!, /routing/)
  }
  const section = starterMusicSection()
  section.tracks[0]!.inserts = [newInsert('eq', 'eq')]
  assert.match(musicRenderRefusal(section)!, /insert/)
})

test('plugin hosting and unfinished detached music panels remain unavailable', () => {
  assert.equal(isOpenableKind('pluginBrowser'), false)
  assert.equal(isOpenableKind('pluginEditor'), false)
  assert.equal(VIEW_READY.includes('arrangement'), false)
  assert.equal(VIEW_READY.includes('musicMixer'), false)
  assert.equal(VIEW_READY.includes('transport'), true)
})
