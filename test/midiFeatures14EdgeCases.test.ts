/**
 * Edge-case coverage for 1.6.14 MIDI / sample features (TEST-coverage-1.6.14-midi-features).
 * Complements per-feature suites: sample pencil clip bounds / erase / one-op undo,
 * scale-aware keep-out-of-scale + key change without rewrite, multi-clip atomic refuse,
 * synced preview ratio edges, transient threshold/empty clip, note-repeat clamps,
 * waiting-for-signal strip matrix.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_PPS } from '../src/shared/music/arrangementView'
import {
  MAX_PENCIL_STROKES,
  SAMPLE_PENCIL_UNDO_LABEL,
  appendStroke,
  applySamplePencil,
  buildSamplePencilOp,
  samplePencilOpProblem,
  samplePencilZoomReady,
  strokeFromDraw
} from '../src/shared/music/samplePencil'
import {
  lockNotesToScale,
  pitchInMusicalKey,
  readClipMusicalKey,
  setClipMusicalKeyCommand,
  setProjectMusicalKeyCommand,
  snapPitchToScale
} from '../src/shared/music/scales'
import { editMultiClipNotes, multiClipVisibleNotes, type PianoViewport } from '../src/shared/music/pianoRoll'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import type { MidiClip } from '../src/shared/music/midi'
import { MAX_RATIO, MIN_RATIO } from '../src/shared/music/stretchDsp'
import {
  planSyncedSamplePreview,
  ratioFromBpms,
  sanitizeSamplePreviewToggles
} from '../src/shared/music/samplePreview'
import {
  clearTransientCache,
  clipTransientTimelineSamples,
  detectTransientsFromPeaks,
  nearestTransient,
  setActiveSnapTransients
} from '../src/shared/music/transients'
import { snapSample } from '../src/shared/music/snap'
import { TempoMap } from '../src/shared/music/timebase'
import {
  DEFAULT_NOTE_REPEAT,
  NOTE_REPEAT_RATES,
  noteRepeatProblem,
  noteRepeatSetPayload,
  sanitizeNoteRepeat
} from '../src/shared/music/noteRepeat'
import { waitingForSignalArmReason } from '../src/renderer/src/components/music/Mixer'
import { onMusicPlaying, setMusicPlaying, musicPlaying } from '../src/renderer/src/store/musicTransport'

const note = (id: string, tick: number, pitch: number, duration = 240): MidiClip['notes'][number] => ({
  id,
  tick,
  duration,
  pitch,
  channel: 0,
  velocity: 90
})

const clip = (id: string, trackId: string, startTick: number, notes: MidiClip['notes'], lengthTicks = 1920): MidiClip => ({
  id,
  trackId,
  startTick,
  lengthTicks,
  notes,
  events: []
})

const view: PianoViewport = {
  tick: 0,
  ticksPerPixel: 4,
  topPitch: 127,
  rowHeight: 20,
  width: 800,
  height: 2600
}

const map = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, 48000)

// --- 1. Sample pencil ---

test('sample pencil: erase (zeros), clip bounds, multi-stroke one op, strokeFromDraw refuse', () => {
  assert.equal(SAMPLE_PENCIL_UNDO_LABEL, 'Edit sample pencil')
  assert.equal(samplePencilZoomReady(MAX_PPS), true)

  // Erase = rewrite samples to 0; original buffer untouched
  const L = Float32Array.from([0.5, -0.5, 0.25, -0.25])
  const [erased] = applySamplePencil([L], [{ at: 1, channel: 0, values: [0, 0] }])
  assert.deepEqual(Array.from(erased!), [0.5, 0, 0, -0.25])
  assert.deepEqual(Array.from(L), [0.5, -0.5, 0.25, -0.25])

  // Clip bounds: start past end is a no-op; overhang is clipped to buffer length
  const short = Float32Array.from([1, 1, 1])
  const [past] = applySamplePencil([short], [{ at: 10, channel: 0, values: [0, 0] }])
  assert.deepEqual(Array.from(past!), [1, 1, 1])
  const [over] = applySamplePencil([short], [{ at: 2, channel: 0, values: [0, 0, 0] }])
  assert.deepEqual(Array.from(over!), [1, 1, 0])

  // Several strokes in one offline op (one undo step when committed)
  const op = buildSamplePencilOp([
    { at: 0, channel: 0, values: [0] },
    { at: 2, channel: 0, values: [-0.5] }
  ])
  assert.equal(samplePencilOpProblem(op), null)
  assert.equal(op.strokes.length, 2)

  // Cap: cannot append past MAX_PENCIL_STROKES
  const many: { at: number; channel: number; values: number[] }[] = []
  for (let i = 0; i < MAX_PENCIL_STROKES; i++) many.push({ at: 0, channel: 0, values: [0] })
  const full = appendStroke(many, { at: 0, channel: 0, values: [0] })
  assert.equal(full.ok, false)

  // strokeFromDraw: empty / bad channel / non-sample values → null
  assert.equal(strokeFromDraw([], 0), null)
  assert.equal(strokeFromDraw([{ sample: 0, value: 0 }], 99), null)
  assert.equal(strokeFromDraw([{ sample: -1, value: 0 }], 0), null)
  const drawn = strokeFromDraw(
    [
      { sample: 0, value: 0.25 },
      { sample: 2, value: -0.25 }
    ],
    0
  )
  assert.ok(drawn)
  assert.deepEqual(drawn!.values, [0.25, 0.25, -0.25])
})

// --- 2. Scale-aware piano roll ---

test('scale-aware: out-of-scale notes kept on key change; snap + selective lock', () => {
  const c = clip('c1', 't1', 0, [note('n1', 0, 61), note('n2', 480, 60)])
  assert.equal(pitchInMusicalKey(61, { root: 0, scale: 'major' }), false)
  assert.equal(pitchInMusicalKey(60, { root: 0, scale: 'major' }), true)

  // Key change alone never rewrites pitches
  const setKey = setClipMusicalKeyCommand(c, { root: 0, scale: 'major' })
  let s = {
    ...emptyMusicSection(),
    tracks: [{ id: 't1', name: 'MIDI', type: 'midi' as const, gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [c] }
  }
  const r = applyMusicCommand(s, setKey)
  assert.ok(r.ok)
  if (!r.ok) return
  const next = r.section.midi!.clips[0]!
  assert.deepEqual(readClipMusicalKey(next), { root: 0, scale: 'major' })
  assert.equal(next.notes.find((n) => n.id === 'n1')!.pitch, 61, 'out-of-scale note kept')
  assert.equal(next.notes.find((n) => n.id === 'n2')!.pitch, 60)

  // Snap helpers
  assert.equal(snapPitchToScale(61, { root: 0, scale: 'major' }), 60)
  assert.equal(snapPitchToScale(0, { root: 0, scale: 'major' }), 0)
  assert.equal(snapPitchToScale(127, { root: 0, scale: 'major' }), 127)

  // Selective lock leaves unselected out-of-scale notes alone
  const locked = lockNotesToScale(next.notes, 0, 'major', ['n2'])
  assert.equal(locked.find((n) => n.id === 'n1')!.pitch, 61)
  assert.equal(locked.find((n) => n.id === 'n2')!.pitch, 60)

  // Project key batch does not mutate note pitches either
  const a = clip('a', 't1', 0, [note('x', 0, 61)])
  const b = clip('b', 't2', 0, [note('y', 0, 66)])
  s = {
    ...emptyMusicSection(),
    tracks: [
      { id: 't1', name: 'A', type: 'midi', gainDb: 0, pan: 0, mute: false, solo: false },
      { id: 't2', name: 'B', type: 'midi', gainDb: 0, pan: 0, mute: false, solo: false }
    ],
    midi: { formatVersion: 1, clips: [a, b] }
  }
  const batch = applyMusicCommand(s, setProjectMusicalKeyCommand([a, b], { root: 2, scale: 'dorian' }))
  assert.ok(batch.ok)
  if (!batch.ok) return
  assert.equal(batch.section.midi!.clips[0]!.notes[0]!.pitch, 61)
  assert.equal(batch.section.midi!.clips[1]!.notes[0]!.pitch, 66)
})

// --- 3. Multi-clip MIDI edit ---

test('multi-clip: selection across clips one batch; note past clip end refuses whole edit', () => {
  const a = clip('a', 't1', 0, [note('a1', 0, 60), note('a2', 480, 64)])
  const b = clip('b', 't2', 480, [note('b1', 0, 48)], 240) // short clip: length 240
  const cmd = editMultiClipNotes(
    [a, b],
    [
      { clipId: 'a', noteId: 'a1' },
      { clipId: 'b', noteId: 'b1' }
    ],
    { type: 'velocity', velocity: 40 }
  )
  assert.equal(cmd.op, 'batch')
  if (cmd.op !== 'batch') return
  assert.equal(cmd.commands.length, 2)
  assert.match(cmd.label, /velocity|MIDI/i)

  // Move that would push b1 past lengthTicks refuses the WHOLE multi-clip edit
  assert.throws(
    () =>
      editMultiClipNotes(
        [a, b],
        [
          { clipId: 'a', noteId: 'a1' },
          { clipId: 'b', noteId: 'b1' }
        ],
        { type: 'move', ticks: 10, pitches: 0 }
      ),
    /MIDI note tick range invalid|MIDI/
  )
  // Valid single-clip move still works
  const ok = editMultiClipNotes([a], [{ clipId: 'a', noteId: 'a1' }], { type: 'move', ticks: 10, pitches: 1 })
  assert.equal(ok.op, 'batch')

  // Cross-clip selection visible in active clip space
  const list = multiClipVisibleNotes([a, b], 'a', view)
  assert.ok(list.some((n) => n.clipId === 'b' && n.key === 'b:b1'))
})

// --- 4. Synced sample preview ---

test('synced sample preview: ratio = source/project; stop contract via musicPlaying listener hook', () => {
  // M5: faster project → shorter loop (source/project)
  assert.ok(Math.abs(ratioFromBpms(100, 150) - 100 / 150) < 1e-9)
  assert.equal(ratioFromBpms(200, 20), MAX_RATIO)
  assert.equal(ratioFromBpms(20, 200), MIN_RATIO)
  assert.equal(ratioFromBpms(undefined, 120), 1)

  const both = planSyncedSamplePreview(
    { syncTempo: true, syncKey: true },
    { bpm: 90, keyRoot: 0 },
    { bpm: 120, keyRoot: 5 }
  )
  assert.equal(both.ok, true)
  if (!both.ok) return
  assert.ok(Math.abs(both.ratio - 90 / 120) < 1e-9)
  assert.equal(both.semitones, 5)
  assert.equal(both.needsStretch, true)

  assert.deepEqual(sanitizeSamplePreviewToggles({ syncTempo: 'yes', syncKey: 1 }), {
    syncTempo: false,
    syncKey: false
  })

  // Transport stop hook exists for audition hosts (SamplePreview does not subscribe yet —
  // covered as a finding in the report / FIX if required). Prove the store notifies stop.
  const seen: boolean[] = []
  const off = onMusicPlaying((p) => seen.push(p))
  const before = musicPlaying()
  setMusicPlaying(true)
  setMusicPlaying(false)
  off()
  assert.deepEqual(seen.slice(-2), [true, false])
  setMusicPlaying(before)
})

// --- 5. Snap to transients ---

test('snap to transients: sensitivity threshold edges, empty clip / empty peaks', () => {
  clearTransientCache()
  const blockFrames = 512
  const blocks = 40
  const peaks = new Int16Array(blocks * 4)
  for (let b = 0; b < blocks; b++) {
    const v = b >= 20 ? 20000 : 100
    const i = b * 4
    peaks[i] = -v
    peaks[i + 1] = v
    peaks[i + 2] = -v
    peaks[i + 3] = v
  }
  const normal = detectTransientsFromPeaks(peaks, blockFrames, { sensitivity: 0.5, minGapSamples: 512 })
  assert.ok(normal.length >= 1)
  // Very high sensitivity → threshold high → often fewer/no hits
  const strict = detectTransientsFromPeaks(peaks, blockFrames, { sensitivity: 100, minGapSamples: 512 })
  assert.ok(strict.length <= normal.length)
  // Empty / short peaks → []
  assert.deepEqual(detectTransientsFromPeaks(new Int16Array(0), blockFrames), [])
  assert.deepEqual(detectTransientsFromPeaks(new Int16Array(4), blockFrames), [])

  // Empty clip window keeps no timeline markers
  assert.deepEqual(clipTransientTimelineSamples({ start: 0, sourceStart: 0, length: 0 }, [100, 200]), [])
  assert.deepEqual(clipTransientTimelineSamples({ start: 1000, sourceStart: 5000, length: 100 }, [100, 200]), [])

  // Empty active list: snap is free; nearest is null
  setActiveSnapTransients([])
  assert.equal(snapSample(1234, 'transients', map), 1234)
  assert.equal(nearestTransient(100, []), null)
  clearTransientCache()
})

// --- 6. Note repeat settings ---

test('note repeat: rate/swing/gate/velocity clamps; trackId + Labs off force no engine effect', () => {
  for (const rate of NOTE_REPEAT_RATES) {
    assert.equal(sanitizeNoteRepeat({ ...DEFAULT_NOTE_REPEAT, rate }).rate, rate)
  }
  assert.equal(sanitizeNoteRepeat({ ...DEFAULT_NOTE_REPEAT, rate: '1/64' }).rate, DEFAULT_NOTE_REPEAT.rate)

  const edges = sanitizeNoteRepeat({
    enabled: true,
    rate: '1/4',
    swing: -10,
    gate: 0,
    velocityFollow: false,
    fixedVelocity: 1,
    levels: 'off'
  })
  assert.equal(edges.swing, 0)
  assert.equal(edges.gate, 1)
  assert.equal(edges.fixedVelocity, 1)

  const hi = sanitizeNoteRepeat({
    enabled: true,
    rate: '1/32',
    swing: 200,
    gate: 200,
    velocityFollow: true,
    fixedVelocity: 127,
    levels: 'velocity'
  })
  assert.equal(hi.swing, 100)
  assert.equal(hi.gate, 100)
  assert.equal(hi.fixedVelocity, 127)

  assert.match(noteRepeatProblem({ ...DEFAULT_NOTE_REPEAT, swing: 101 }) ?? '', /swing/)
  assert.match(noteRepeatProblem({ ...DEFAULT_NOTE_REPEAT, gate: 0 }) ?? '', /gate/)
  assert.match(noteRepeatProblem({ ...DEFAULT_NOTE_REPEAT, fixedVelocity: 0 }) ?? '', /velocity/)

  const labsOff = noteRepeatSetPayload(
    { ...DEFAULT_NOTE_REPEAT, enabled: true, rate: '1/8', swing: 25, gate: 60 },
    { labsOn: false, trackId: 'drums', bpm: 100 }
  )
  assert.equal(labsOff.enabled, false)
  assert.equal(labsOff.trackId, '')

  const noTrack = noteRepeatSetPayload(
    { ...DEFAULT_NOTE_REPEAT, enabled: true },
    { labsOn: true, trackId: '', bpm: 100 }
  )
  assert.equal(noTrack.enabled, false)
  assert.equal(noTrack.trackId, '')

  const ok = noteRepeatSetPayload(
    { ...DEFAULT_NOTE_REPEAT, enabled: true, rate: '1/16', swing: 0, gate: 50 },
    { labsOn: true, trackId: 'pad-1', bpm: 128 }
  )
  assert.equal(ok.enabled, true)
  assert.equal(ok.trackId, 'pad-1')
  assert.equal(ok.bpm, 128)
})

// --- 7. Waiting-for-signal strip ---

test('waiting-for-signal strip: Labs × status matrix (mixer arm reason)', () => {
  assert.equal(waitingForSignalArmReason(false, true), null)
  assert.equal(waitingForSignalArmReason(false, false), null)
  assert.equal(waitingForSignalArmReason(false, undefined), null)
  assert.equal(waitingForSignalArmReason(true, true), 'Waiting for signal')
  assert.equal(waitingForSignalArmReason(true, false), null)
  assert.equal(waitingForSignalArmReason(true, undefined), null)
})
