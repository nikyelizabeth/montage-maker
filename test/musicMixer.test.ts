import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { isAudibleInMix, isMutedInMix, isTrackSoloSafe, nextMixName, returnInputs, sendTapDb } from '../src/shared/music/mixer'

// DAW-C7: track types, folders, sends, markers and ranges as data and pure mixer logic. Commands are pure, so the
// input value is never changed; the round-trip test goes through JSON (what save and load do).

function run(raw: unknown, ...cmds: MusicCommand[]): MusicSection {
  let cur = raw
  for (const cmd of cmds) {
    const r = applyMusicCommand(cur, cmd)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    cur = r.section
  }
  return cur as MusicSection
}

function project(): MusicSection {
  return run(
    emptyMusicSection(),
    { op: 'addTrack', id: 'f', name: 'Drums', type: 'folder' },
    { op: 'addTrack', id: 'a', name: 'Kick' },
    { op: 'addTrack', id: 'r', name: 'Verb', type: 'aux' },
    { op: 'setParent', id: 'a', parent: 'f' }
  )
}

test('folder mute propagates to its children and solo to a folder\'s children', () => {
  let s = run(project(), { op: 'setTrack', id: 'f', mute: true })
  assert.equal(isMutedInMix(s, 'a'), true)
  assert.equal(isAudibleInMix(s, 'a'), false)
  s = run(s, { op: 'setTrack', id: 'f', mute: false })
  assert.equal(isAudibleInMix(s, 'a'), true)
  // Soloing the folder makes its members audible; another soloed track silences the rest.
  s = run(s, { op: 'addTrack', id: 'b', name: 'Bass' }, { op: 'setTrack', id: 'f', solo: true })
  assert.equal(isAudibleInMix(s, 'a'), true)
  assert.equal(isAudibleInMix(s, 'b'), false)
})

test('a pre-fader send is unaffected by fader moves; a post-fader send follows the fader', () => {
  let s = run(project(), { op: 'setSend', trackId: 'a', send: { id: 'pre', to: 'r', level: -6, post: false } }, { op: 'setSend', trackId: 'a', send: { id: 'post', to: 'r', level: -6, post: true } })
  const tap = (id: string): number => sendTapDb(s.tracks.find((t) => t.id === 'a')!, s.tracks.find((t) => t.id === 'a')!.sends!.find((x) => x.id === id)!)
  assert.equal(tap('pre'), -6)
  assert.equal(tap('post'), -6)
  s = run(s, { op: 'setTrack', id: 'a', gainDb: -12 })
  assert.equal(tap('pre'), -6, 'pre-fader tap does not move with the fader')
  assert.equal(tap('post'), -18, 'post-fader tap follows the fader')
  assert.deepEqual(returnInputs(s, 'r').map((x) => x.sendId).sort(), ['post', 'pre'])
})

test('sends must go to an aux return and only audio or group tracks can send', () => {
  const s = project()
  assert.equal(applyMusicCommand(s, { op: 'setSend', trackId: 'a', send: { id: 'x', to: 'a', level: 0, post: false } }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setSend', trackId: 'r', send: { id: 'x', to: 'r', level: 0, post: false } }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setSend', trackId: 'a', send: { id: 'x', to: 'r', level: 30, post: false } }).ok, false)
})

test('a folder cannot hold itself and a track cannot go in an audio track', () => {
  const s = project()
  assert.equal(applyMusicCommand(s, { op: 'setParent', id: 'f', parent: 'a' }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setParent', id: 'f', parent: 'f' }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setParent', id: 'r', parent: 'a' }).ok, false)
})

test('removing a folder or return releases its members and sends', () => {
  let s = run(project(), { op: 'setSend', trackId: 'a', send: { id: 'x', to: 'r', level: -3, post: true } }, { op: 'removeTrack', id: 'f' })
  assert.equal(s.tracks.find((t) => t.id === 'a')!.parent, null)
  s = run(s, { op: 'removeTrack', id: 'r' })
  assert.deepEqual(s.tracks.find((t) => t.id === 'a')!.sends, [])
})

test('markers, memory locations, loop and punch ranges survive save and load (unknown fields kept)', () => {
  let s = run(
    project(),
    { op: 'addMarker', id: 'm1', sample: 48000, name: 'Verse' },
    { op: 'addMarker', id: 'mem1', sample: 96000, name: 'Chorus', kind: 'memory' },
    { op: 'setLoop', range: { start: 0, end: 192000, enabled: true } },
    { op: 'setPunch', range: { start: 48000, end: 96000, enabled: false } }
  )
  // A field this build does not know yet is written by a later build; it must survive an edit here.
  s = { ...s, markers: s.markers.map((m) => (m.id === 'mem1' ? { ...m, colour: '#f80' } : m)) } as MusicSection
  const saved = JSON.parse(JSON.stringify(s)) as MusicSection
  const read = readMusic(saved)
  assert.equal(read.status, 'ok')
  const back = (read as { section: MusicSection }).section
  assert.equal(back.markers.find((m) => m.id === 'mem1')!.kind, 'memory')
  assert.equal((back.markers.find((m) => m.id === 'mem1') as Record<string, unknown>).colour, '#f80')
  assert.deepEqual(back.loop, { start: 0, end: 192000, enabled: true })
  assert.deepEqual(back.punch, { start: 48000, end: 96000, enabled: false })
  const cleared = run(back, { op: 'setPunch', range: null })
  assert.equal(cleared.punch, undefined)
  assert.equal(applyMusicCommand(back, { op: 'setLoop', range: { start: 5, end: 5, enabled: true } }).ok, false)
})

test('mixer names are the smallest free number', () => {
  const s = run(emptyMusicSection(), { op: 'addTrack', id: 'f', name: 'Folder 1', type: 'folder' })
  assert.equal(nextMixName(s, 'Folder'), 'Folder 2')
  assert.equal(nextMixName(s, 'Return'), 'Return 1')
})

test('solo-safe returns stay audible when another strip is soloed; opt-out mutes them', () => {
  let s = project()
  const ret = s.tracks.find((t) => t.id === 'r')!
  assert.equal(ret.type, 'aux')
  assert.equal(isTrackSoloSafe(ret), true, 'new returns are solo-safe by default')
  assert.equal(ret.soloSafe, true)
  // Solo the kick: the return must stay audible (send path), and soloing the return itself never mutes it.
  s = run(s, { op: 'setTrack', id: 'a', solo: true })
  assert.equal(isAudibleInMix(s, 'a'), true)
  assert.equal(isAudibleInMix(s, 'r'), true, 'solo-safe return stays up')
  s = run(s, { op: 'setTrack', id: 'r', solo: true })
  assert.equal(isAudibleInMix(s, 'r'), true, 'soloing the return does not mute itself')
  // Opt out of solo-safe: with only the kick soloed, the return mutes.
  s = run(s, { op: 'setTrack', id: 'r', solo: false, soloSafe: false }, { op: 'setTrack', id: 'a', solo: true })
  assert.equal(isTrackSoloSafe(s.tracks.find((t) => t.id === 'r')!), false)
  assert.equal(isAudibleInMix(s, 'r'), false, 'opted-out return follows normal solo')
  assert.equal(isAudibleInMix(s, 'a'), true)
})
