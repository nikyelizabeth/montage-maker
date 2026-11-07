import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildGraphDescription, serializeGraph } from '../src/shared/audioGraph'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'

const base = (): MusicSection => ({
  ...emptyMusicSection(),
  tracks: [{ id: 't1', type: 'audio', name: 'Vox', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }]
})
const trimOf = (s: MusicSection): unknown => s.tracks[0].inputTrimDb

test('MX-1b2 inputTrimDb: set, clamp, default omitted, unknown fields kept', () => {
  const s = { ...base(), tracks: [{ ...base().tracks[0], futureField: { keep: 1 } }] }
  const a = applyMusicCommand(s, { op: 'setTrack', id: 't1', inputTrimDb: -6.5 })
  assert.ok(a.ok)
  if (!a.ok) return
  assert.equal(trimOf(a.section), -6.5)
  assert.deepEqual(a.section.tracks[0].futureField, { keep: 1 })
  const edge = applyMusicCommand(a.section, { op: 'setTrack', id: 't1', inputTrimDb: 24 })
  assert.ok(edge.ok && trimOf(edge.section) === 24)
  for (const bad of [24.01, -24.01, Number.NaN, Infinity]) assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 't1', inputTrimDb: bad }).ok, false, String(bad))
  const zero = applyMusicCommand(a.section, { op: 'setTrack', id: 't1', inputTrimDb: 0 })
  assert.ok(zero.ok)
  if (zero.ok) assert.equal('inputTrimDb' in zero.section.tracks[0], false, '0 dB is not stored')
})

test('MX-1b2 inputTrimDb: saved value survives a read, an out-of-range saved value is refused', () => {
  const a = applyMusicCommand(base(), { op: 'setTrack', id: 't1', inputTrimDb: 9 })
  assert.ok(a.ok)
  if (!a.ok) return
  const reread = readMusic(JSON.parse(JSON.stringify(a.section)))
  assert.equal(reread.status, 'ok')
  const broken = JSON.parse(JSON.stringify(a.section))
  broken.tracks[0].inputTrimDb = 99
  assert.notEqual(readMusic(broken).status, 'ok')
})

test('MX-1b2 graph: trim is written only when not 0 dB, so untrimmed graphs are byte-equal', () => {
  const t = { id: 't1', clips: [] }
  const text = (trim?: number): string => {
    const r = buildGraphDescription({ sampleRate: 48000, tracks: [{ ...t, ...(trim === undefined ? {} : { trim }) }] })
    assert.ok(r.ok)
    return r.ok ? serializeGraph(r.value) : ''
  }
  assert.equal(text(1), text())
  const trimmed = text(2)
  assert.match(trimmed, /"trim":2/)
  assert.equal(buildGraphDescription({ sampleRate: 48000, tracks: [{ ...t, trim: 16 }] }).ok, false)
})
