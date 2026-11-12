import test from 'node:test'
import assert from 'node:assert/strict'
import { addZone, updateZone, removeZone, setVoices, setSampler, noteName } from '../src/shared/music/samplerEdit'
import { samplerFromInstrument } from '../src/shared/music/instrumentSampler'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import type { MusicInstrument, MusicSection } from '../src/shared/music/model'
import { sectionRefs } from '../src/shared/audioPlayback'

const base: MusicInstrument = { preset: 'piano', keep: 7 }
const ok = (r: ReturnType<typeof addZone>): MusicInstrument => { assert.equal(r.ok, true); return (r as { instrument: MusicInstrument }).instrument }

test('add, update, voices, remove keep unknown keys and a valid plan', () => {
  let i = ok(addZone(base, 'src1'))
  i = ok(addZone(i, 'src2', { lowNote: 61, highNote: 72, rootNote: 66 }))
  i = ok(updateZone(i, 0, { highNote: 60, tuneCents: -25, gain: 0.5, attack: 0.01, release: 0.4 }))
  i = ok(setVoices(i, 8))
  assert.equal(i['keep'], 7)
  const p = samplerFromInstrument(i)!
  assert.equal(p.voices, 8)
  assert.equal(p.zones.length, 2)
  assert.equal(p.zones[0]!.highNote, 60)
  i = ok(removeZone(i, 0))
  assert.equal(samplerFromInstrument(i)!.zones[0]!.media, 'src2')
  i = ok(removeZone(i, 0))
  assert.equal('sampler' in i, false)
  assert.equal(i.preset, 'piano')
})

test('invalid edits are refused and change nothing', () => {
  const i = ok(addZone(base, 's'))
  assert.equal(updateZone(i, 0, { lowNote: 100, highNote: 10 }).ok, false)
  assert.equal(updateZone(i, 5, {}).ok, false)
  assert.equal(setVoices(i, 99).ok, false)
  assert.equal(setVoices(i, 2.5).ok, false)
  assert.equal(removeZone(i, 3).ok, false)
})

test('setSampler replaces the plan, keeps unknown keys, refuses zero zones', () => {
  const inst = { preset: 'builtin.init', extra: 1 } as MusicInstrument
  const r = setSampler(inst, { voices: 8, zones: [{ media: 'a', rootNote: 60, lowNote: 0, highNote: 59 }] })
  assert.ok(r.ok)
  if (r.ok) { assert.equal((r.instrument as Record<string, unknown>)['extra'], 1); assert.equal(samplerFromInstrument(r.instrument)?.voices, 8) }
  assert.equal(setSampler(inst, { zones: [] }).ok, false)
})

test('zone cap', () => {
  let i = base
  for (let n = 0; n < 1024; n++) i = ok(addZone(i, 's'))
  assert.equal(addZone(i, 's').ok, false)
})

test('setInstrument registers sources once and undo data stays the section', () => {
  const e = emptyMusicSection()
  const sec = { ...e, tracks: [{ id: 't1', type: 'midi', name: 'S', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }] } as typeof e
  const src = { id: 'm1', ref: 'C:/a.wav', name: 'a.wav', duration: 1, channels: 1, sampleRate: 48000 }
  const inst = ok(addZone({ preset: 'x' }, 'm1'))
  const r1 = applyMusicCommand(sec, { op: 'setInstrument', id: 't1', instrument: inst, sources: [src, src] })
  assert.equal(r1.ok, true, r1.ok ? '' : r1.reason)
  assert.equal(r1.ok && r1.section.sources?.length, 1)
})

test('sectionRefs includes sampler zone sources by bare id (live Play and export need them)', () => {
  const section = { ...emptyMusicSection(), sources: [{ id: 'src1', ref: 'C:/a.wav', name: 'a', duration: 1, channels: 1, sampleRate: 48000 }],
    tracks: [{ id: 't1', type: 'midi', name: 'S', gainDb: 0, pan: 0, mute: false, solo: false, instrument: ok(addZone({ preset: 'builtin.init' }, 'src1')) }] } as unknown as MusicSection
  assert.deepEqual(sectionRefs(section), { src1: 'C:/a.wav' })
})

test('note names', () => {
  assert.equal(noteName(60), 'C4')
  assert.equal(noteName(61), 'C#4')
  assert.equal(noteName(0), 'C-1')
})
