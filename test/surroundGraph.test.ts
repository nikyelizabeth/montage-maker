import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, commandLabel, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { serializeGraph, validateGraphDescription, type GraphDescription } from '../src/shared/audioGraph'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { deriveRequires, KNOWN_FEATURES } from '../src/shared/montage/migrate'
import { busConversion } from '../src/shared/music/busFormat'
import { SURROUND_PAN_FORMATS, surroundPannerLayout } from '../src/shared/music/surroundPan'

// R12b-surround-engine-ui cp1: graph fields, commands, requires stamp.
const section = (extra: Record<string, unknown> = {}, master: Record<string, unknown> = {}): MusicSection =>
  ({
    ...emptyMusicSection(),
    master: { gainDb: 0, ...master },
    tracks: [
      { id: 't1', type: 'audio', name: 'A', gainDb: 0, pan: 0.5, mute: false, solo: false, clips: [], ...extra },
      { id: 't2', type: 'audio', name: 'B', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
    ]
  }) as unknown as MusicSection
const graphText = (s: MusicSection): string => {
  const g = sectionToGraph(s, () => undefined)
  assert.equal(g.ok, true, JSON.stringify(g))
  return serializeGraph((g as { value: GraphDescription }).value)
}
const ok = (r: ReturnType<typeof applyMusicCommand>): MusicSection => {
  assert.equal(r.ok, true, JSON.stringify(r))
  return (r as { section: MusicSection }).section
}
const pan = { azimuth: -110, elevation: 30, spread: 0.25, width: 90, lfe: 0.5 }

test('stereo master: graph text identical with or without panner data on the tracks', () => {
  assert.equal(graphText(section({ surroundPan: pan })), graphText(section()))
  assert.equal(graphText(section()).includes('surround') || graphText(section()).includes('masterFormat'), false)
})

test('surround master: graph carries masterFormat and the valid track panners only; it validates', () => {
  const text = graphText(section({ surroundPan: pan }, { format: '5.1' }))
  const g = JSON.parse(text) as GraphDescription
  assert.equal(g.masterFormat, '5.1')
  assert.deepEqual(g.tracks[0].surroundPan, pan)
  assert.equal(g.tracks[1].surroundPan, undefined) // the engine plays it at the default
  assert.equal(validateGraphDescription(g).ok, true)
  // partial stored data is filled with the defaults
  const part = JSON.parse(graphText(section({ surroundPan: { azimuth: 30 } }, { format: 'lcr' }))) as GraphDescription
  assert.deepEqual(part.tracks[0].surroundPan, { azimuth: 30, elevation: 0, spread: 0, width: 60, lfe: 0 })
})

test('graph validation refuses unknown formats and bad panner fields', () => {
  const base = { master: 1, tracks: [{ id: 'a', clips: [] }] }
  assert.equal(validateGraphDescription({ ...base, masterFormat: '5.1' }).ok, true)
  for (const f of ['2.0', 'Atmos', 51, null, '']) assert.equal(validateGraphDescription({ ...base, masterFormat: f }).ok, false, String(f))
  const full = { azimuth: 0, elevation: 0, spread: 0, width: 60, lfe: 0 }
  assert.equal(validateGraphDescription({ ...base, masterFormat: '7.1.4', tracks: [{ id: 'a', surroundPan: full }] }).ok, true)
  for (const bad of [{ ...full, azimuth: 181 }, { ...full, lfe: Infinity }, { ...full, extra: 1 }, { azimuth: 0 }, [], 3]) {
    assert.equal(validateGraphDescription({ ...base, masterFormat: '5.1', tracks: [{ id: 'a', surroundPan: bad }] }).ok, false, JSON.stringify(bad))
  }
})

test('setMasterFormat sets and removes the field; unknown formats refused; labels', () => {
  const s = ok(applyMusicCommand(section(), { op: 'setMasterFormat', format: '7.1' }))
  assert.equal(s.master.format, '7.1')
  const back = ok(applyMusicCommand(s, { op: 'setMasterFormat', format: null }))
  assert.equal('format' in back.master, false)
  assert.equal(applyMusicCommand(section(), { op: 'setMasterFormat', format: '2.0' as never }).ok, false)
  assert.equal(commandLabel({ op: 'setMasterFormat', format: null }), 'Change master format')
  assert.equal(commandLabel({ op: 'setSurroundPan', id: 't1', pan: {} }), 'Change surround pan')
})

test('setSurroundPan merges, validates, and is refused on a locked strip or a folder', () => {
  const s = ok(applyMusicCommand(section(), { op: 'setSurroundPan', id: 't1', pan: { azimuth: 45 } }))
  assert.deepEqual(s.tracks[0].surroundPan, { azimuth: 45, elevation: 0, spread: 0, width: 60, lfe: 0 })
  const s2 = ok(applyMusicCommand(s, { op: 'setSurroundPan', id: 't1', pan: { lfe: 0.5 } }))
  assert.equal(s2.tracks[0].surroundPan?.azimuth, 45)
  assert.equal(s2.tracks[0].surroundPan?.lfe, 0.5)
  assert.equal(applyMusicCommand(s, { op: 'setSurroundPan', id: 't1', pan: { azimuth: 200 } }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setSurroundPan', id: 'nope', pan: {} }).ok, false)
  assert.equal(applyMusicCommand(section({ locked: true }), { op: 'setSurroundPan', id: 't1', pan: { azimuth: 1 } }).ok, false)
  const folder = { ...section(), tracks: [{ id: 'f', type: 'folder', name: 'F', gainDb: 0, pan: 0, mute: false, solo: false }] } as unknown as MusicSection
  assert.equal(applyMusicCommand(folder, { op: 'setSurroundPan', id: 'f', pan: {} }).ok, false)
})

test('stereo fold (busConversion to 2.0) follows the native foldGains rule: L/R 1, others sqrt(1/2) by side, LFE dropped', () => {
  const h = Math.SQRT1_2
  for (const f of SURROUND_PAN_FORMATS) {
    const c = busConversion(f, '2.0')
    const L = surroundPannerLayout(f)
    const want = Array.from({ length: 2 * L.channelCount }, () => 0)
    for (const s of [...L.ear, ...L.height]) {
      if (s.index === 0) want[0 * L.channelCount + 0] = 1
      else if (s.index === 1) want[1 * L.channelCount + 1] = 1
      else if (s.azimuth > 0) want[s.index] = h
      else if (s.azimuth < 0) want[L.channelCount + s.index] = h
      else { want[s.index] = h; want[L.channelCount + s.index] = h }
    }
    assert.deepEqual(Array.from(c.gains).map((g) => +g.toFixed(12)), want.map((g) => +g.toFixed(12)), f)
  }
})

test('requires: surround-master is known and stamped only when music.master.format is set', () => {
  assert.ok(KNOWN_FEATURES.includes('surround-master'))
  const arrangement = { scenes: [] } as unknown as Parameters<typeof deriveRequires>[0]['arrangement']
  assert.deepEqual(deriveRequires({ arrangement, music: section({ surroundPan: pan }) }), [])
  assert.deepEqual(deriveRequires({ arrangement }), [])
  assert.deepEqual(deriveRequires({ arrangement, music: section({}, { format: '5.1' }) }), ['surround-master'])
})
