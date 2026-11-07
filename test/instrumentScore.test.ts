import { test } from 'node:test'
import assert from 'node:assert/strict'
import { audioOnlySection, buildInstrumentScore } from '../src/shared/music/instrumentScore'
import { musicRenderRefusal } from '../src/shared/music/availability'
import { validMidiBatch } from '../src/shared/audioMidi'
import { validateRequest } from '../src/shared/audioProtocol'
import { builtinPreset } from '../src/shared/music/instrumentPresets'
import { readMusic, type MusicSection } from '../src/shared/music/model'
import { starterMusicSection } from '../src/shared/music/starter'

const SR = 48000
// 120 bpm: one quarter = 24000 samples, 480 ticks.
const base = (extra: Record<string, unknown> = {}) => ({
  sampleRate: SR,
  tempoMap: [{ tick: 0, bpm: 120 }],
  timeSigMap: [{ bar: 1, num: 4, den: 4 }],
  tracks: [
    { id: 'i1', type: 'instrument', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false },
    { id: 'i2', type: 'midi', name: 'B', gainDb: 0, pan: 0, mute: false, solo: false },
    { id: 'a1', type: 'audio', name: 'Au', gainDb: 0, pan: 0, mute: false, solo: false }
  ],
  midi: { formatVersion: 1, clips: [
    { id: 'c1', trackId: 'i1', startTick: 0, lengthTicks: 1920, events: [{ id: 'e1', tick: 0, channel: 0, type: 'program', value: 5 }], notes: [
      { id: 'n1', tick: 0, duration: 480, channel: 0, pitch: 60, velocity: 100 },
      { id: 'n2', tick: 480, duration: 480, channel: 0, pitch: 62, velocity: 90 }
    ] },
    { id: 'c2', trackId: 'i2', startTick: 960, lengthTicks: 960, events: [], notes: [{ id: 'n3', tick: 0, duration: 480, channel: 1, pitch: 40, velocity: 80 }] }
  ] },
  ...extra
}) as never

test('maps notes and controllers to a sorted valid wire score', () => {
  const r = buildInstrumentScore(base(), 0, SR * 4)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.deepEqual(r.value.tracks, [{ id: 'i1', track: 1 }, { id: 'i2', track: 2 }])
  assert.ok(validMidiBatch(r.value.score, 4096, 0))
  const s = r.value.score
  assert.equal(s.length, 7)
  assert.deepEqual([s[0].kind, s[0].sample], ['program', 0])
  assert.deepEqual([s[1].kind, s[1].sample, s[1].number], ['noteOn', 0, 60])
  // note-off of n1 and note-on of n2 share sample 24000: off first.
  assert.deepEqual([s[2].kind, s[3].kind, s[2].sample, s[3].sample], ['noteOff', 'noteOn', 24000, 24000])
  assert.deepEqual(s.map((e) => e.eventId), [0, 1, 2, 3, 4, 5, 6])
})

test('DAW-D9: a known preset sends its voice; no or unknown preset sends none (id stays in the project)', () => {
  const tracks = [
    { id: 'i1', type: 'instrument', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, instrument: { preset: 'builtin.pad' } },
    { id: 'i2', type: 'midi', name: 'B', gainDb: 0, pan: 0, mute: false, solo: false, instrument: { preset: 'thirdparty.unknown' } }
  ]
  const r = buildInstrumentScore(base({ tracks }), 0, SR * 4)
  assert.ok(r.ok)
  if (!r.ok) return
  assert.deepEqual(r.value.tracks[0].voice, builtinPreset('builtin.pad')?.voice)
  assert.equal('voice' in r.value.tracks[1], false)
  assert.ok(validateRequest({ type: 'instrumentPrepare', id: 1, tracks: r.value.tracks }).ok)
  assert.equal(r.value.tracks[0].voice === builtinPreset('builtin.pad')?.voice, false, 'the wire voice is a copy of the frozen preset')
})

test('render range: relative times, sounding note starts at 0, later notes dropped', () => {
  const r = buildInstrumentScore(base(), 12000, 24000)
  assert.ok(r.ok)
  if (!r.ok) return
  const on = r.value.score.filter((e) => e.kind === 'noteOn')
  // n1 is sounding at the start (plays from 0); n2 starts 12000 in; n3 (48000+) is past the range.
  assert.deepEqual(on.map((e) => e.sample), [0, 12000])
  assert.equal(r.value.score.find((e) => e.kind === 'noteOff')?.sample, 12000)
  assert.equal(r.value.score.find((e) => e.kind === 'program')?.sample, 0)
})

test('mute and solo choose tracks; empty and bad inputs are refused', () => {
  const t = base() as { tracks: { id: string; mute: boolean; solo: boolean }[] }
  t.tracks[1].mute = true
  const muted = buildInstrumentScore(t as never, 0, SR)
  assert.ok(muted.ok && muted.value.tracks.length === 1 && muted.value.tracks[0].id === 'i1')
  const s = base() as { tracks: { solo: boolean }[] }
  s.tracks[1].solo = true
  const solo = buildInstrumentScore(s as never, 0, SR * 4)
  assert.ok(solo.ok && solo.value.score.every((e) => e.track === 2))
  assert.equal(buildInstrumentScore(base({ midi: undefined }), 0, SR).ok, false)
  assert.equal(buildInstrumentScore(base(), -1, SR).ok, false)
  assert.equal(buildInstrumentScore(base(), 0, 0).ok, false)
})

test('solo spans audio and instrument tracks (graph flags and score)', () => {
  // Audio track soloed, instruments not: the score has no tracks (instruments silenced), the audio graph is unchanged.
  const a = base() as { tracks: { solo: boolean }[] }
  a.tracks[2].solo = true
  const r1 = buildInstrumentScore(a as never, 0, SR * 4)
  assert.ok(r1.ok && r1.value.tracks.length === 0 && r1.value.score.length === 0)
  const g1 = audioOnlySection(a as never) as unknown as { tracks: { id: string; mute: boolean }[] }
  assert.deepEqual(g1.tracks.map((t) => [t.id, t.mute]), [['a1', false]])
  // Instrument soloed, audio not: the audio track is muted in the graph view, the score plays.
  const b = base() as { tracks: { solo: boolean }[] }
  b.tracks[0].solo = true
  const r2 = buildInstrumentScore(b as never, 0, SR * 4)
  assert.ok(r2.ok && r2.value.tracks.length === 1 && r2.value.score.every((e) => e.track === 1))
  const g2 = audioOnlySection(b as never) as unknown as { tracks: { id: string; mute: boolean }[] }
  assert.deepEqual(g2.tracks.map((t) => [t.id, t.mute]), [['a1', true]])
  // Both soloed: both play.
  const c = base() as { tracks: { solo: boolean }[] }
  c.tracks[0].solo = true
  c.tracks[2].solo = true
  const g3 = audioOnlySection(c as never) as unknown as { tracks: { mute: boolean }[] }
  assert.equal(g3.tracks[0].mute, false)
})

test('audioOnlySection drops MIDI and instrument tracks, keeps audio, passes the render refusal', () => {
  const s = base({ master: { gainDb: 0 } }) as unknown as { tracks: { id: string }[]; midi?: unknown }
  assert.ok(musicRenderRefusal(s as never))
  const a = audioOnlySection(s as never) as unknown as { tracks: { id: string }[]; midi?: unknown }
  assert.deepEqual(a.tracks.map((t) => t.id), ['a1'])
  assert.equal(a.midi, undefined)
  assert.equal(musicRenderRefusal(a as never), null)
  assert.equal(s.tracks.length, 3, 'input not mutated')
})

test('save and reopen: the reopened section builds the identical score', () => {
  const start = starterMusicSection({})
  const built = base() as unknown as { tracks: unknown[]; midi: unknown }
  const section = { ...start, tracks: [...start.tracks, ...built.tracks.slice(0, 2)], midi: built.midi } as unknown as MusicSection
  const read = readMusic(JSON.parse(JSON.stringify(section)))
  assert.equal(read.status, 'ok', read.status === 'ok' ? '' : JSON.stringify(read))
  if (read.status !== 'ok') return
  const before = buildInstrumentScore(section, 0, SR * 4)
  const after = buildInstrumentScore(read.section, 0, SR * 4)
  assert.ok(before.ok && after.ok)
  assert.deepEqual(after, before)
  // A second save of the reopened section is byte-identical (nothing lost, nothing added).
  assert.equal(JSON.stringify(readMusic(JSON.parse(JSON.stringify(read.section)))), JSON.stringify(read))
})

test('SysEx and too many tracks are refused, never dropped', () => {
  const m = base() as { midi: { clips: { events: unknown[] }[] } }
  m.midi.clips[0].events.push({ id: 'sx', tick: 10, channel: 0, type: 'sysex', data: [1, 2] })
  const r = buildInstrumentScore(m as never, 0, SR * 4)
  assert.equal(r.ok, false)
  const many = base() as { tracks: unknown[]; midi: { clips: unknown[] } }
  many.tracks = Array.from({ length: 9 }, (_, i) => ({ id: `t${i}`, type: 'instrument', name: 'x', gainDb: 0, pan: 0, mute: false, solo: false }))
  many.midi.clips = many.tracks.map((t, i) => ({ id: `c${i}`, trackId: (t as { id: string }).id, startTick: 0, lengthTicks: 480, events: [], notes: [{ id: 'n', tick: 0, duration: 10, channel: 0, pitch: 60, velocity: 100 }] }))
  assert.equal(buildInstrumentScore(many as never, 0, SR).ok, false)
})
