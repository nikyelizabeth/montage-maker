import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleKeys, type Keyframe } from '../src/shared/montage/keyframes'
import { ANALYSIS_CAPS, analyseRmsTest, analysisCacheKey, analysisStorage, eventFrames, rmsAtFrame, rmsAtSample, validateAnalysisData, validateAnalysisRefs, type AnalysisRef } from '../src/shared/music/analysis'
import { AUTOMATION_CAPS, automationAtFrame, automationAtSample, automationPointsFromKeyframes, validateAutomation, type AutomationCurve } from '../src/shared/music/automation'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'
import { MIDI_CAPS, midiToVisualEvents, validateMidiVisual, visualValueAtFrame, type MidiVisualSection } from '../src/shared/music/midiVisual'
import { TempoMap, defaultSync, type Fps } from '../src/shared/music/timebase'

const SR = 48000
const FPS: Fps = { num: 30, den: 1 }
const HASH = 'a'.repeat(64)
const tempo120 = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)

const ref = (over: Partial<AnalysisRef> = {}): AnalysisRef => ({
  id: 'an1',
  media: { kind: 'library', id: 'clip1' },
  contentHash: HASH,
  analyser: { id: 'test-rms', version: 1 },
  sampleRate: SR,
  hopSize: 800,
  protected: false,
  ...over
})

// ---- analysis: schema, cache, storage ------------------------------------------------------------------------------

test('analysis refs: a valid list passes and bad fields are refused with a reason', () => {
  assert.equal(validateAnalysisRefs([ref()]).length, 1)
  assert.throws(() => validateAnalysisRefs([ref({ contentHash: 'ABC' })]), /content hash/)
  assert.throws(() => validateAnalysisRefs([ref({ sampleRate: 22050 })]), /sample rate/)
  assert.throws(() => validateAnalysisRefs([ref({ hopSize: 0 })]), /hop size/)
  assert.throws(() => validateAnalysisRefs([ref({ protected: 'yes' as unknown as boolean })]), /protected/)
  assert.throws(() => validateAnalysisRefs([ref(), ref()]), /duplicated/)
  assert.throws(() => validateAnalysisRefs(Array.from({ length: ANALYSIS_CAPS.refs + 1 }, () => ({}))), /more than/)
})

test('analysis cache key follows content hash and analyser version; protected media is private only', () => {
  const k1 = analysisCacheKey(ref())
  assert.equal(k1, `${HASH}-test-rms-v1-h800`)
  assert.notEqual(analysisCacheKey(ref({ analyser: { id: 'test-rms', version: 2 } })), k1)
  assert.notEqual(analysisCacheKey(ref({ contentHash: 'b'.repeat(64) })), k1)
  assert.equal(analysisStorage(ref()), 'shared')
  assert.equal(analysisStorage(ref({ protected: true })), 'private')
})

test('analysis data: a corrupt cache payload is refused before any list is walked', () => {
  assert.throws(() => validateAnalysisData({ sampleRate: SR, hopSize: 800, rms: [0, Number.NaN] }), /finite/)
  assert.throws(() => validateAnalysisData({ sampleRate: SR, hopSize: 800, rms: new Array(ANALYSIS_CAPS.hops + 1).fill(0) }), /too many/)
  assert.throws(() => validateAnalysisData({ sampleRate: SR, hopSize: 800, rms: [0, 0], bands: [[0]] }), /band lengths/)
  assert.throws(() => validateAnalysisData({ sampleRate: SR, hopSize: 800, rms: [0], onsets: [5, 1] }), /sorted/)
  assert.throws(() => validateAnalysisData({ sampleRate: SR, hopSize: 800, rms: [0], tempoBpm: 5000 }), /tempo/)
})

// ---- analysis: sampling at frames (through timebase.ts) ------------------------------------------------------------

test('analysis is deterministic and samples at a frame through the timebase', () => {
  const samples = Array.from({ length: 4800 }, (_, i) => (i < 1600 ? 0.5 : 0.25))
  const a = analyseRmsTest(samples, SR, 800)
  const b = analyseRmsTest(samples, SR, 800)
  assert.deepEqual(a, b)
  assert.equal(a.rms?.length, 6)
  // Frame 0 starts at sample 0 (hop 0, 0.5); frame 1 starts at sample 1600 (hop 2, 0.25).
  assert.ok(Math.abs((rmsAtFrame(a, 0, SR, FPS) ?? NaN) - 20 * Math.log10(0.5)) < 1e-9)
  assert.ok(Math.abs((rmsAtFrame(a, 1, SR, FPS) ?? NaN) - 20 * Math.log10(0.25)) < 1e-9)
  assert.equal(rmsAtFrame(a, 1000, SR, FPS), undefined, 'outside the analysed range')
})

test('analysis at 44.1 kHz reads correctly on a 48 kHz project timeline (exact integer mapping)', () => {
  const samples = Array.from({ length: 44100 }, (_, i) => (i < 22050 ? 0.5 : 0.25))
  const d = analyseRmsTest(samples, 44100, 441)
  // Project sample 24000 is analysis sample 22050, the first sample of the quiet half.
  assert.ok(Math.abs((rmsAtSample(d, 24000, SR) ?? NaN) - 20 * Math.log10(0.25)) < 1e-9)
  // Project sample 23999 is analysis sample 22048, still the loud half.
  assert.ok(Math.abs((rmsAtSample(d, 23999, SR) ?? NaN) - 20 * Math.log10(0.5)) < 1e-9)
})

test('onsets map to the frame that shows them', () => {
  const d = { sampleRate: 44100, hopSize: 441, rms: [0], onsets: [44100, 44100, 88200] }
  assert.deepEqual(eventFrames(d, 'onsets', SR, FPS), [30, 60])
})

// ---- MIDI visual events --------------------------------------------------------------------------------------------

const midi: MidiVisualSection = {
  mappings: [
    { id: 'm-note', source: { type: 'noteOn', channel: 0, number: 60 }, target: 'opacity', low: 0, high: 1 },
    { id: 'm-cc', source: { type: 'cc', channel: null, number: 1 }, target: 'scale', low: 1, high: 2 }
  ],
  events: [
    { tick: 480, type: 'noteOn', channel: 0, number: 60, value: 127 }, // 0.5 s = frame 15
    { tick: 960, type: 'noteOff', channel: 0, number: 60, value: 0 }, // 1.0 s = frame 30
    { tick: 960, type: 'cc', channel: 3, number: 1, value: 64 }
  ]
}

test('MIDI events convert ticks to frames through the tempo map and the sync offset', () => {
  const ev = midiToVisualEvents(midi, tempo120, SR, FPS)
  assert.deepEqual(
    ev.map((e) => [e.frame, e.target, e.mapping]),
    [[15, 'opacity', 'm-note'], [30, 'opacity', 'm-note'], [30, 'scale', 'm-cc']]
  )
  assert.equal(ev[0].value, 1)
  assert.equal(ev[1].value, 0)
  assert.ok(Math.abs(ev[2].value - (1 + 64 / 127)) < 1e-12)
  // Video starting 0.5 s into the music: the 0.5 s note is at frame 0.
  const late = midiToVisualEvents(midi, tempo120, SR, FPS, { ...defaultSync(), videoOffsetSamples: 24000 })
  assert.equal(late[0].frame, 0)
  // Video starting 1 s + 1 sample into the music: every event is before frame 0 and is dropped.
  const later = midiToVisualEvents(midi, tempo120, SR, FPS, { ...defaultSync(), videoOffsetSamples: 48001 })
  assert.equal(later.length, 0)
})

test('visual values are held between events and fall back before the first', () => {
  const ev = midiToVisualEvents(midi, tempo120, SR, FPS)
  assert.equal(visualValueAtFrame(ev, 'opacity', 10, -1), -1)
  assert.equal(visualValueAtFrame(ev, 'opacity', 20, -1), 1)
  assert.equal(visualValueAtFrame(ev, 'opacity', 30, -1), 0)
  assert.equal(visualValueAtFrame(ev, 'scale', 29, 1), 1)
})

test('MIDI section validation: targets, ranges, sorted ticks and caps', () => {
  assert.doesNotThrow(() => validateMidiVisual(midi))
  assert.throws(() => validateMidiVisual({ ...midi, mappings: [{ ...midi.mappings[0], target: 'text' }] }), /target/)
  assert.throws(() => validateMidiVisual({ ...midi, mappings: [{ ...midi.mappings[0], low: -5 }] }), /range/)
  assert.throws(() => validateMidiVisual({ ...midi, events: [midi.events[1], midi.events[0]] }), /sorted/)
  assert.throws(() => validateMidiVisual({ ...midi, events: [{ ...midi.events[0], channel: 16 }] }), /out of range/)
  assert.throws(() => validateMidiVisual({ ...midi, mappings: Array.from({ length: MIDI_CAPS.mappings + 1 }, () => ({})) }), /mappings/)
})

// ---- shared automation ----------------------------------------------------------------------------------------------

const lin = { k: 'linear' } as const
const absRamp: AutomationCurve = {
  id: 'fade',
  prop: 'volume',
  target: 'master',
  anchor: 'absolute',
  points: [
    { pos: 0, v: 0, e: lin },
    { pos: 48000, v: 1, e: lin }
  ]
}

test('automation evaluates the same curve at the sample rate and at frame rate', () => {
  assert.equal(automationAtSample(absRamp, 24000, 0), 0.5)
  // Frame 15 at 30 fps starts at sample 24000.
  assert.equal(automationAtFrame(absRamp, 15, 0, SR, FPS), 0.5)
  // Holds the end values outside the points, and the fallback with no points.
  assert.equal(automationAtSample(absRamp, -10, 0), 0)
  assert.equal(automationAtSample(absRamp, 96000, 0), 1)
  assert.equal(automationAtSample({ ...absRamp, points: [] }, 5, 0.75), 0.75)
  // Video frame 0 with the video starting half a second in: music sample 24000.
  assert.equal(automationAtFrame(absRamp, 0, 0, SR, FPS, undefined, { ...defaultSync(), videoOffsetSamples: 24000 }), 0.5)
})

test('musical automation follows the tempo map; absolute automation does not', () => {
  const musical: AutomationCurve = { ...absRamp, id: 'mus', anchor: 'musical', points: [{ pos: 0, v: 0, e: lin }, { pos: 480, v: 1, e: lin }] }
  assert.equal(automationAtSample(musical, 12000, 0, tempo120), 0.5)
  const doubled = new TempoMap({ tempo: [{ tick: 0, bpm: 60 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
  assert.equal(automationAtSample(musical, 24000, 0, doubled), 0.5, 'at 60 bpm tick 480 is sample 48000')
  assert.throws(() => automationAtSample(musical, 12000, 0), /tempo map/)
})

test('easing uses the keyframe easing; keyframes and their automation agree at the same time', () => {
  const keys: Keyframe[] = [
    { t: 0, v: 0, e: { k: 'in' } },
    { t: 0.5, v: 1, e: lin },
    { t: 1, v: 0, e: lin }
  ]
  const curve: AutomationCurve = { ...absRamp, id: 'kf', prop: 'opacity', anchor: 'absolute', points: automationPointsFromKeyframes(keys, SR) }
  for (const [t, s] of [[0.25, 12000], [0.75, 36000], [0.5, 24000]] as const) {
    assert.equal(automationAtSample(curve, s, 0), sampleKeys(keys, t, 0), `t=${t}`)
  }
  assert.throws(() => automationPointsFromKeyframes(keys, SR, -1), /before sample 0/)
})

test('automation validation: order, range, easing and caps', () => {
  assert.doesNotThrow(() => validateAutomation([absRamp]))
  assert.throws(() => validateAutomation([{ ...absRamp, points: [absRamp.points[1], absRamp.points[0]] }]), /strictly increasing/)
  assert.throws(() => validateAutomation([{ ...absRamp, prop: 'pan', points: [{ pos: 0, v: 2, e: lin }] }]), /out of range/)
  assert.throws(() => validateAutomation([{ ...absRamp, points: [{ pos: 0, v: 0, e: { k: 'wobble' } }] }]), /easing/)
  assert.throws(() => validateAutomation([{ ...absRamp, prop: 'text' }]), /not automatable/)
  assert.throws(() => validateAutomation(Array.from({ length: AUTOMATION_CAPS.curves + 1 }, () => ({}))), /more than/)
})

test('review: a note-on of velocity 0 maps to low; held values skip events of other targets', () => {
  const sec: MidiVisualSection = {
    mappings: [
      { id: 'a', source: { type: 'noteOn', channel: null, number: null }, target: 'opacity', low: 0.2, high: 1 },
      { id: 'b', source: { type: 'cc', channel: null, number: 7 }, target: 'scale', low: 1, high: 2 }
    ],
    events: [
      { tick: 0, type: 'noteOn', channel: 0, number: 60, value: 0 },
      { tick: 0, type: 'cc', channel: 0, number: 7, value: 127 },
      { tick: 480, type: 'cc', channel: 0, number: 7, value: 0 },
      { tick: 480, type: 'cc', channel: 0, number: 8, value: 99 } // matches nothing
    ]
  }
  const ev = midiToVisualEvents(sec, tempo120, SR, FPS)
  assert.equal(ev.length, 3)
  assert.equal(visualValueAtFrame(ev, 'opacity', 100, -1), 0.2, 'velocity 0 is low, still held at frame 100')
  assert.equal(visualValueAtFrame(ev, 'scale', 100, -1), 1)
  assert.equal(visualValueAtFrame(ev, 'scale', 0, -1), 2)
})

test('review: a curve with the maximum points evaluates exactly and quickly (no per-call walk of every point)', () => {
  const points = Array.from({ length: AUTOMATION_CAPS.points }, (_, i) => ({ pos: i * 100, v: (i % 2) as number, e: lin }))
  const curve: AutomationCurve = { ...absRamp, id: 'big', prop: 'opacity', points }
  assert.doesNotThrow(() => validateAutomation([curve]))
  assert.equal(automationAtSample(curve, 150, 0), 0.5) // between point 1 (v 1) and point 2 (v 0)... 150 is half way from 100 (1) to 200 (0)
  const musical: AutomationCurve = { ...curve, id: 'bigm', anchor: 'musical', points: points.map((p, i) => ({ ...p, pos: i * 10 })) }
  assert.equal(automationAtSample(musical, tempo120.ticksToSamples(15), 0, tempo120), 0.5)
  const t0 = performance.now()
  for (let i = 0; i < 20000; i++) automationAtSample(musical, i * 7, 0, tempo120)
  assert.ok(performance.now() - t0 < 2000, 'evaluation is logarithmic in the point count')
})

// ---- migration: old projects, new optional sections, corrupt data ---------------------------------------------------

const withTrack = (): MusicSection => {
  const r = applyMusicCommand(undefined, { op: 'addTrack', id: 't1', name: 'Bass' })
  if (!r.ok) throw new Error(r.reason)
  return r.section
}

test('an old music section (no ARCH-2 keys) reads and round-trips unchanged', () => {
  const old = withTrack()
  assert.equal(readMusic(old).status, 'ok')
  assert.equal(JSON.stringify(JSON.parse(JSON.stringify(old))), JSON.stringify(old))
  assert.equal('analysis' in old || 'automation' in old || 'midiVisual' in old, false)
  // An empty default section also carries no new keys.
  assert.equal(readMusic(emptyMusicSection()).status, 'ok')
})

const newSections = (): MusicSection => ({
  ...withTrack(),
  analysis: [ref()],
  automation: [absRamp],
  midiVisual: midi
})

test('the new optional sections validate, round-trip and survive ordinary edits', () => {
  const s = newSections()
  const read = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(read.status, 'ok')
  const edited = applyMusicCommand(s, { op: 'addTrack', id: 't2', name: 'Keys' })
  assert.equal(edited.ok, true)
  if (!edited.ok) return
  assert.equal(JSON.stringify(edited.section.analysis), JSON.stringify(s.analysis))
  assert.equal(JSON.stringify(edited.section.automation), JSON.stringify(s.automation))
  assert.equal(JSON.stringify(edited.section.midiVisual), JSON.stringify(s.midiVisual))
})

test('a corrupt ARCH-2 section is reported, kept unchanged and blocks edits', () => {
  const bad = { ...withTrack(), analysis: [ref({ contentHash: 'nope' })] }
  const before = JSON.stringify(bad)
  const read = readMusic(bad)
  assert.equal(read.status, 'corrupt')
  if (read.status === 'corrupt') assert.match(read.reason, /^analysis: /)
  assert.equal(JSON.stringify(bad), before)
  assert.equal(applyMusicCommand(bad, { op: 'addTrack', id: 't2', name: 'x' }).ok, false)
})
