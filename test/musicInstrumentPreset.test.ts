import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MUSIC_CAPS, emptyMusicSection, migrateMusic, readMusic } from '../src/shared/music/model'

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
