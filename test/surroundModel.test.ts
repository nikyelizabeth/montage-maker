import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'
import { serializeGraph } from '../src/shared/audioGraph'
import { sectionToGraph } from '../src/shared/audioPlayback'

// R12b-surround-pan-wire cp1: the optional project fields `master.format` and `MusicTrack.surroundPan` (additive only).
const section = (extra: Record<string, unknown> = {}, master: Record<string, unknown> = {}): MusicSection =>
  ({
    ...emptyMusicSection(),
    master: { gainDb: 0, ...master },
    tracks: [{ id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0.5, mute: false, solo: false, clips: [], ...extra }]
  }) as unknown as MusicSection
const roundTrip = (s: MusicSection) => readMusic(JSON.parse(JSON.stringify(s)))
const okSection = (r: ReturnType<typeof readMusic>): MusicSection => {
  assert.equal(r.status, 'ok', JSON.stringify(r))
  return (r as { section: MusicSection }).section
}

test('a stereo project reads and saves with no new fields, and its graph text is unchanged', () => {
  const s = okSection(roundTrip(section()))
  assert.equal('format' in s.master, false)
  assert.equal('surroundPan' in s.tracks[0], false)
  const text = JSON.stringify(s)
  assert.equal(text.includes('surround'), false)
  assert.equal(text.includes('"format"'), false)
  const g = sectionToGraph(s, () => undefined)
  assert.equal(g.ok, true)
  assert.equal(serializeGraph((g as { value: Parameters<typeof serializeGraph>[0] }).value).includes('surround'), false)
})

test('master.format: each surround format survives write/read; stereo, mono and unknown values are refused', () => {
  for (const f of ['lcr', '5.1', '7.1', '7.1.4']) assert.equal(okSection(roundTrip(section({}, { format: f }))).master.format, f)
  for (const f of ['2.0', 'mono', '5.0', '', 51, null, 'Atmos']) assert.notEqual(roundTrip(section({}, { format: f })).status, 'ok', String(f))
})

test('track surroundPan: survives write/read exactly (partial objects stay partial); bad values and unknown keys are refused', () => {
  const pan = { azimuth: -110, elevation: 30, spread: 0.25, width: 90, lfe: 0.5 }
  assert.deepEqual(okSection(roundTrip(section({ surroundPan: pan }, { format: '7.1.4' }))).tracks[0].surroundPan, pan)
  // stored as written: a partial object is not filled with defaults by reading
  assert.deepEqual(okSection(roundTrip(section({ surroundPan: { azimuth: 30 } }))).tracks[0].surroundPan, { azimuth: 30 })
  // a stereo master keeps the panner data (never dropped)
  assert.deepEqual(okSection(roundTrip(section({ surroundPan: pan }))).tracks[0].surroundPan, pan)
  for (const bad of [{ azimuth: 181 }, { elevation: -1 }, { spread: 2 }, { width: 200 }, { lfe: NaN }, { azimuth: '0' }, { gain: 1 }, [], null, 3]) {
    const s = section({ surroundPan: bad }, { format: '5.1' })
    assert.notEqual(readMusic(JSON.parse(JSON.stringify(s, (_k, v) => (Number.isNaN(v) ? 'NaN' : v)))).status, 'ok', JSON.stringify(bad))
  }
})

test('track surroundPan is refused on track types without an output (folder)', () => {
  const s = {
    ...emptyMusicSection(),
    tracks: [{ id: 'f1', type: 'folder', name: 'F', gainDb: 0, pan: 0.5, mute: false, solo: false, surroundPan: { azimuth: 0 } }]
  }
  assert.notEqual(readMusic(JSON.parse(JSON.stringify(s))).status, 'ok')
})
