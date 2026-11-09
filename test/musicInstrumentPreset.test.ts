import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MUSIC_CAPS, applyMusicCommand, commandLabel, emptyMusicSection, migrateMusic, readMusic } from '../src/shared/music/model'

const midi = (extra: Record<string, unknown> = {}) => ({ id: 't1', type: 'midi', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false, ...extra })
const section = (track: Record<string, unknown>) => ({ ...emptyMusicSection(), tracks: [track] })
const reason = (r: ReturnType<typeof readMusic>) => (r.status === 'corrupt' ? r.reason : r.status)

test('an instrument preset survives a JSON round trip with unknown keys kept, and the section stays editable', () => {
  const raw = section(midi({ instrument: { preset: 'builtin.pad', level: 0.5, future: { a: [1, 2] } } }))
  const r = readMusic(JSON.parse(JSON.stringify(raw)))
  assert.equal(r.status, 'ok')
  const t = (r as { section: { tracks: Record<string, unknown>[] } }).section.tracks[0]
  assert.deepEqual(t.instrument, { preset: 'builtin.pad', level: 0.5, future: { a: [1, 2] } })
})

test('an unknown preset id is accepted and kept as it was written', () => {
  const r = readMusic(section(midi({ instrument: { preset: 'third-party.synth/xyz' } })))
  assert.equal(r.status, 'ok')
  const t = (r as { section: { tracks: { instrument?: { preset: string } }[] } }).section.tracks[0]
  assert.equal(t.instrument?.preset, 'third-party.synth/xyz')
})

test('midi, instrument and drum tracks may carry an instrument; audio, folder, bus and aux may not', () => {
  for (const type of ['midi', 'instrument', 'drum']) {
    assert.equal(readMusic(section({ ...midi(), type, instrument: { preset: 'p' } })).status, 'ok', type)
  }
  for (const type of ['audio', 'folder', 'bus', 'aux']) {
    assert.match(String(reason(readMusic(section({ ...midi(), type, instrument: { preset: 'p' } })))), /cannot have an instrument/, type)
  }
})

// DAW-D18b: instrument strips also take fader, pan and lock (test/instrumentStrip.test.ts); audio-side fields stay refused.
test('an instrument track can be muted or soloed (Freeze track) but its audio-side mixer fields stay refused', () => {
  const s = section(midi()) as never
  const muted = applyMusicCommand(s, { op: 'setTrack', id: 't1', mute: true })
  assert.equal(muted.ok, true)
  assert.equal((muted as { section: { tracks: { mute: boolean }[] } }).section.tracks[0].mute, true)
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 't1', gainDb: -3 }).ok, true, 'fader allowed (DAW-D18b)')
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 't1', inputTrimDb: -3 }).ok, false, 'trim refused')
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 't1', invert: true }).ok, false, 'polarity refused')
})

test('a malformed instrument is refused with a specific reason and the raw section is not changed', () => {
  const bads: Array<[unknown, RegExp]> = [
    [null, /must be an object/],
    ['builtin.pad', /must be an object/],
    [{}, /preset must be a name/],
    [{ preset: '' }, /preset must be a name/],
    [{ preset: 42 }, /preset must be a name/],
    [{ preset: 'x'.repeat(MUSIC_CAPS.nameLength + 1) }, /preset must be a name/],
    [{ preset: 'p', blob: 'x'.repeat(MUSIC_CAPS.instrumentBytes) }, /larger than/],
  ]
  for (const [instrument, re] of bads) {
    const raw = section(midi({ instrument }))
    const before = JSON.stringify(raw)
    const r = readMusic(raw)
    assert.equal(r.status, 'corrupt', JSON.stringify(instrument))
    assert.match(String(reason(r)), re)
    assert.equal(JSON.stringify(raw), before)
  }
})

test('keys such as __proto__ inside instrument stay plain data', () => {
  const raw = section(midi()) as Record<string, unknown>
  const ins = JSON.parse('{"preset":"p","__proto__":{"polluted":true}}') as Record<string, unknown>
  ;(raw.tracks as Record<string, unknown>[])[0].instrument = ins
  const r = readMusic(JSON.parse(JSON.stringify(raw)))
  assert.equal(r.status, 'ok')
  assert.equal(({} as Record<string, unknown>).polluted, undefined)
})

test('the instrument field survives a migration pass unchanged', () => {
  const raw = section(midi({ instrument: { preset: 'builtin.pad', keep: 1 } })) as Record<string, unknown>
  const { section: out } = migrateMusic(raw, 1)
  assert.deepEqual((out.tracks as Record<string, unknown>[])[0].instrument, { preset: 'builtin.pad', keep: 1 })
})

test('setInstrument sets and clears the preset on a host track, and leaves the other track fields alone', () => {
  const raw = section(midi({ gainDb: -3 }))
  const set = applyMusicCommand(raw, { op: 'setInstrument', id: 't1', instrument: { preset: 'builtin.pad', level: 2 } })
  assert.equal(set.ok, true)
  const t = (set as { section: { tracks: Record<string, unknown>[] } }).section.tracks[0]
  assert.deepEqual(t.instrument, { preset: 'builtin.pad', level: 2 })
  assert.equal(t.gainDb, -3)
  const cleared = applyMusicCommand((set as { section: unknown }).section, { op: 'setInstrument', id: 't1', instrument: null })
  assert.equal(cleared.ok, true)
  assert.equal('instrument' in (cleared as { section: { tracks: object[] } }).section.tracks[0], false)
  assert.equal(commandLabel({ op: 'setInstrument', id: 't1', instrument: null }), 'Remove instrument')
  assert.equal(commandLabel({ op: 'setInstrument', id: 't1', instrument: { preset: 'p' } }), 'Change instrument')
})

test('setInstrument refuses other track types and a bad preset name, and does not change the input', () => {
  const audio = { id: 'a1', type: 'audio', name: 'Vox', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
  const raw = section(audio)
  const before = JSON.stringify(raw)
  const refused = applyMusicCommand(raw, { op: 'setInstrument', id: 'a1', instrument: { preset: 'builtin.pad' } })
  assert.equal(refused.ok, false)
  assert.match((refused as { reason: string }).reason, /audio tracks cannot have an instrument/)
  assert.equal(applyMusicCommand(raw, { op: 'setInstrument', id: 'missing', instrument: { preset: 'p' } }).ok, false)
  assert.equal(applyMusicCommand(section(midi()), { op: 'setInstrument', id: 't1', instrument: { preset: '' } }).ok, false)
  assert.equal(JSON.stringify(raw), before)
})
