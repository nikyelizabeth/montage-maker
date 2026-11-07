import { test } from 'node:test'
import assert from 'node:assert/strict'
import { planMidiTake, sectionHasMidiTrack } from '../src/main/midiCapturePlan'
import type { MusicSection } from '../src/shared/music/model'

const section = (extra: Record<string, unknown> = {}): MusicSection => ({
  version: 1, sampleRate: 48000, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ tick: 0, num: 4, den: 4 }],
  tracks: [
    { id: 'a1', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false },
    { id: 'm1', type: 'midi', name: 'M', gainDb: 0, pan: 0, mute: false, solo: false },
    { id: 'm2', type: 'instrument', name: 'I', gainDb: 0, pan: 0, mute: false, solo: false }
  ],
  master: { gainDb: 0 }, markers: [], ...extra
}) as unknown as MusicSection

test('plan: one armed MIDI track, every selected input routes to it', () => {
  const p = planMidiTake(section(), ['in-1', 'in-2', 'in-1'], ['m1'], 96000)
  assert.deepEqual(p?.routes, [{ inputId: 'in-1', trackId: 'm1' }, { inputId: 'in-2', trackId: 'm1' }])
  assert.equal(p?.sampleRate, 48000)
  assert.equal(p?.projectStartSample, 96000)
  assert.equal(p?.punchWindow, undefined)
})

test('plan: refuses no input, several armed, audio/unknown track, no section, bad start', () => {
  assert.equal(planMidiTake(section(), [], ['m1'], 0), null)
  assert.equal(planMidiTake(section(), ['in'], ['m1', 'm2'], 0), null)
  assert.equal(planMidiTake(section(), ['in'], ['a1'], 0), null)
  assert.equal(planMidiTake(section(), ['in'], ['nope'], 0), null)
  assert.equal(planMidiTake(null, ['in'], ['m1'], 0), null)
  assert.equal(planMidiTake(section(), ['in'], ['m1'], -1), null)
  assert.equal(planMidiTake(section(), [42, '', null], ['m1'], 0), null)
})

test('plan: enabled punch becomes a window; a disabled or inverted one does not; tempo is a copy', () => {
  const s = section({ punch: { start: 1000, end: 5000, enabled: true } })
  assert.deepEqual(planMidiTake(s, ['in'], ['m1'], 0)?.punchWindow, { startSample: 1000, endSample: 5000 })
  assert.equal(planMidiTake(section({ punch: { start: 1000, end: 5000, enabled: false } }), ['in'], ['m1'], 0)?.punchWindow, undefined)
  assert.equal(planMidiTake(section({ punch: { start: 5000, end: 1000, enabled: true } }), ['in'], ['m1'], 0)?.punchWindow, undefined)
  const p = planMidiTake(s, ['in'], ['m1'], 0)!
  p.tempo.tempo[0]!.bpm = 1
  assert.equal(s.tempoMap[0]!.bpm, 120)
})

test('sectionHasMidiTrack', () => {
  assert.equal(sectionHasMidiTrack(section()), true)
  assert.equal(sectionHasMidiTrack(null), false)
  assert.equal(sectionHasMidiTrack({ ...section(), tracks: [] }), false)
})
