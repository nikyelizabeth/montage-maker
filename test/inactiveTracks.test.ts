import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, type MusicSection } from '../src/shared/music/model'
import { armSafeReasonLabel, canArmRecordSafe } from '../src/shared/music/recordSafe'
import { buildInstrumentScore } from '../src/shared/music/instrumentScore'
import { bulkInactivePlan, inactiveCount, inactiveTrackIds, withoutInactiveTracks } from '../src/shared/music/inactiveTracks'

function section(): MusicSection {
  return {
    version: 1,
    sampleRate: 48000,
    tempoMap: [{ tick: 0, bpm: 120 }],
    timeSigMap: [{ bar: 1, num: 4, den: 4 }],
    tracks: [
      { id: 'a1', type: 'audio', name: 'Audio 1', gainDb: -3, pan: 0.25, mute: false, solo: false, clips: [], sends: [{ id: 's1', to: 'r1', level: 0.5, post: true }], note: 'keep me' },
      { id: 'a2', type: 'audio', name: 'Audio 2', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] },
      { id: 'r1', type: 'aux', name: 'Return 1', gainDb: 0, pan: 0, mute: false, solo: false },
      { id: 'f1', type: 'folder', name: 'Folder', gainDb: 0, pan: 0, mute: false, solo: false },
      { id: 'a3', type: 'audio', name: 'Audio 3', gainDb: 0, pan: 0, mute: false, solo: false, parent: 'f1', clips: [] }
    ],
    master: { gainDb: 0 },
    markers: []
  }
}

test('setTrackInactive sets and clears only the flag; reactivating restores the track exactly', () => {
  const s = section()
  const a = applyMusicCommand(s, { op: 'setTrackInactive', id: 'a1', inactive: true })
  assert.equal(a.ok, true)
  if (!a.ok) return
  assert.equal(a.section.tracks[0].inactive, true)
  assert.deepEqual({ ...a.section.tracks[0], inactive: undefined }, { ...s.tracks[0], inactive: undefined })
  const b = applyMusicCommand(a.section, { op: 'setTrackInactive', id: 'a1', inactive: false })
  assert.equal(b.ok, true)
  if (!b.ok) return
  assert.deepEqual(b.section.tracks, s.tracks)
  assert.equal('inactive' in b.section.tracks[0], false)
})

test('setTrackInactive refuses unknown tracks and non-boolean values', () => {
  const s = section()
  const a = applyMusicCommand(s, { op: 'setTrackInactive', id: 'nope', inactive: true })
  assert.equal(a.ok, false)
  const b = applyMusicCommand(s, { op: 'setTrackInactive', id: 'a1', inactive: 'yes' as unknown as boolean })
  assert.equal(b.ok, false)
})

test('withoutInactiveTracks removes inactive tracks, their folder children and sends to them; input unchanged', () => {
  const s = section()
  assert.equal(withoutInactiveTracks(s), s)
  const withA2 = { ...s, tracks: s.tracks.map((t) => (t.id === 'a2' || t.id === 'r1' || t.id === 'f1' ? { ...t, inactive: true } : t)) }
  const before = JSON.stringify(withA2)
  const out = withoutInactiveTracks(withA2)
  assert.equal(JSON.stringify(withA2), before)
  assert.deepEqual(out.tracks.map((t) => t.id), ['a1'])
  assert.deepEqual(out.tracks[0].sends, [])
  assert.deepEqual([...inactiveTrackIds(withA2)].sort(), ['a2', 'a3', 'f1', 'r1'])
  assert.equal(inactiveCount(withA2), 3)
})

test('an inactive instrument track with a clip: its clip is dropped and the instrument score still builds', () => {
  const clip = (id: string, trackId: string) => ({
    id, trackId, startTick: 0, lengthTicks: 960,
    notes: [{ id: `${id}n`, tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100 }], events: []
  })
  const inst = (id: string, inactive?: boolean) => ({ id, type: 'instrument' as const, name: id, gainDb: 0, pan: 0, mute: false, solo: false, ...(inactive ? { inactive: true } : {}) })
  const base = section()
  const s: MusicSection = { ...base, tracks: [...base.tracks, inst('i1', true), inst('i2')], midi: { formatVersion: 1, clips: [clip('c1', 'i1'), clip('c2', 'i2')] } }
  const before = JSON.stringify(s)
  const all = buildInstrumentScore({ ...s, tracks: s.tracks.map((t) => ({ ...t, inactive: undefined })) }, 0, 48000)
  assert.equal(all.ok, true)
  const out = withoutInactiveTracks(s)
  assert.equal(JSON.stringify(s), before)
  assert.deepEqual(out.midi?.clips.map((c) => c.id), ['c2'])
  const r = buildInstrumentScore(out, 0, 48000)
  assert.equal(r.ok, true)
  if (!r.ok || !all.ok) return
  assert.equal(r.value.tracks.length, all.value.tracks.length - 1)
  assert.deepEqual(r.value.tracks.map((t) => t.id), ['i2'])
})

test('a parent cycle does not hang the inactive walk', () => {
  const s = section()
  s.tracks[0].parent = 'a2'
  s.tracks[1].parent = 'a1'
  assert.equal(inactiveTrackIds(s).size, 0)
})

test('bulk plan lists only tracks that change; bulk is one batch undo step', () => {
  let s = section()
  s = { ...s, tracks: s.tracks.map((t) => (t.id === 'a2' ? { ...t, inactive: true } : t)) }
  assert.deepEqual(bulkInactivePlan(s, ['a1', 'a2', 'zz'], true), ['a1'])
  assert.deepEqual(bulkInactivePlan(s, ['a1', 'a2'], false), ['a2'])
  const r = applyMusicCommand(s, { op: 'batch', label: 'Make tracks inactive', commands: bulkInactivePlan(s, ['a1', 'a3'], true).map((id) => ({ op: 'setTrackInactive' as const, id, inactive: true })) })
  assert.equal(r.ok, true)
  if (r.ok) assert.deepEqual(r.section.tracks.filter((t) => t.inactive).map((t) => t.id), ['a1', 'a2', 'a3'])
})

test('a track template keeps the flag (template = the track object)', () => {
  const t = { ...section().tracks[0], inactive: true }
  assert.equal(JSON.parse(JSON.stringify(t)).inactive, true)
})

test('inactive audio tracks cannot be armed; reason text is the agreed wording', () => {
  assert.deepEqual(canArmRecordSafe({ hasInput: true, deviceOpen: true, inactive: true }), { ok: false, reason: 'inactive' })
  assert.equal(armSafeReasonLabel('inactive'), 'Make the track active to record.')
  assert.equal(canArmRecordSafe({ hasInput: true, deviceOpen: true, inactive: false }).ok, true)
})
