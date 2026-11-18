import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { automationAtSample } from '../src/shared/music/automation'
import {
  isValidSampleRange,
  planRelativeWrite,
  planRelativeWriteVolume,
  planSnapshotSelection,
  planWriteCurrentValues,
  resolveWriteRange
} from '../src/shared/music/automationWriteSelection'
import { TempoMap } from '../src/shared/music/timebase'

const sr = 48000
let n = 0
const newId = (): string => `w-${++n}`

function section(): MusicSection {
  return {
    version: 1,
    sampleRate: sr,
    tempoMap: [{ tick: 0, bpm: 120 }],
    timeSigMap: [{ bar: 1, num: 4, den: 4 }],
    tracks: [
      {
        id: 'a1',
        type: 'audio',
        name: 'Audio 1',
        gainDb: -3,
        pan: 0.25,
        mute: false,
        solo: false,
        clips: [
          {
            id: 'clip1',
            media: { kind: 'music', id: 'src1' },
            sourceStart: 0,
            length: sr * 2,
            start: sr,
            anchor: 'absolute',
            gainDb: 0,
            fadeIn: 0,
            fadeOut: 0
          }
        ]
      }
    ],
    master: { gainDb: 0 },
    markers: [],
    sources: [{ id: 'src1', ref: 'file:///tone.wav', name: 'tone', duration: 10, channels: 2, sampleRate: sr }],
    automation: [
      {
        id: 'vol1',
        prop: 'volume',
        target: 'a1',
        anchor: 'absolute',
        points: [
          { pos: 0, v: 0, e: { k: 'linear' } },
          { pos: sr + 10000, v: -12, e: { k: 'linear' } },
          { pos: sr * 4, v: 0, e: { k: 'linear' } }
        ]
      }
    ],
    loop: { start: sr, end: sr * 2, enabled: true }
  }
}

test('isValidSampleRange rejects empty or inverted ranges', () => {
  assert.equal(isValidSampleRange({ startSample: 0, endSample: 10 }), true)
  assert.equal(isValidSampleRange({ startSample: 10, endSample: 10 }), false)
  assert.equal(isValidSampleRange({ startSample: 11, endSample: 10 }), false)
})

test('resolveWriteRange prefers enabled loop, else selected clip', () => {
  const s = section()
  assert.deepEqual(resolveWriteRange(s), { startSample: sr, endSample: sr * 2 })
  s.loop = { start: 0, end: 100, enabled: false }
  assert.deepEqual(resolveWriteRange(s, 'clip1'), { startSample: sr, endSample: sr * 3 })
  assert.equal(resolveWriteRange(s, 'missing'), null)
})

test('write current values flattens volume and pan across the loop as one undo', () => {
  n = 0
  const s = section()
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const range = resolveWriteRange(s)!
  const cmd = planWriteCurrentValues(s, 'a1', range, { tempo, newCurveId: newId })
  assert.ok(cmd)
  assert.equal(cmd!.op, 'batch')
  const r = applyMusicCommand(s, cmd!)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.prop === 'volume' && c.target === 'a1')!
  const pan = r.section.automation!.find((c) => c.prop === 'pan' && c.target === 'a1')!
  assert.ok(vol)
  assert.ok(pan)
  // Volume static is 0 (lane offset); pan static is track pan 0.25 (new musical lane uses ticks).
  const volIn = vol.points.filter((p) => p.pos >= range.startSample && p.pos < range.endSample)
  assert.ok(volIn.every((p) => p.v === 0))
  assert.ok(pan.points.length >= 1)
  assert.ok(pan.points.every((p) => p.v === 0.25))
})

test('snapshot writes existing lane values at range start across the selection', () => {
  n = 0
  const s = section()
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const range = resolveWriteRange(s)!
  const cmd = planSnapshotSelection(s, 'a1', range, { tempo, newCurveId: newId })
  assert.ok(cmd)
  const r = applyMusicCommand(s, cmd!)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.id === 'vol1')!
  // At loop start the existing curve is interpolating toward -12; snapshot holds that start value flat.
  const startPts = vol.points.filter((p) => p.pos === range.startSample || p.pos === range.endSample - 1)
  assert.ok(startPts.length >= 1)
  assert.ok(startPts.every((p) => p.v === startPts[0]!.v))
})

test('relative write adds delta to points inside the range; one undo', () => {
  const s = section()
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const range = resolveWriteRange(s)!
  const before = s.automation!.find((c) => c.id === 'vol1')!.points.find((p) => p.pos === sr + 10000)!.v
  const cmd = planRelativeWrite(s, 'vol1', range, 3, { tempo })
  assert.ok(cmd)
  const r = applyMusicCommand(s, cmd!)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const mid = r.section.automation!.find((c) => c.id === 'vol1')!.points.find((p) => p.pos === sr + 10000)!
  assert.equal(mid.v, before + 3)
})

/** Curve values outside [sr, 2sr) before and after a write must match (guard points). */
const OUTSIDE = [0, sr / 2, sr - 1, sr * 2, sr * 2 + 1, sr * 3, sr * 4, sr * 6]
function valuesOutside(s: MusicSection, id: string, tempo: TempoMap): number[] {
  const c = s.automation!.find((x) => x.id === id)!
  // Rounded: interpolating a guard on the original line can differ in the last float bits.
  return OUTSIDE.map((x) => Math.round(automationAtSample(c, x, 0, tempo) * 1e9) / 1e9)
}

test('write current, snapshot and relative write leave the curve outside the range unchanged', () => {
  const plans: Array<(s: MusicSection, tempo: TempoMap) => MusicCommand | null> = [
    (s, tempo) => planWriteCurrentValues(s, 'a1', resolveWriteRange(s)!, { tempo, newCurveId: newId }),
    (s, tempo) => planSnapshotSelection(s, 'a1', resolveWriteRange(s)!, { tempo, newCurveId: newId }),
    (s, tempo) => planRelativeWrite(s, 'vol1', resolveWriteRange(s)!, 3, { tempo })
  ]
  for (const [i, plan] of plans.entries()) {
    n = 0
    const s = section()
    const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
    const before = valuesOutside(s, 'vol1', tempo)
    const r = applyMusicCommand(s, plan(s, tempo)!)
    assert.equal(r.ok, true, `plan ${i}`)
    if (!r.ok) return
    assert.deepEqual(valuesOutside(r.section, 'vol1', tempo), before, `plan ${i}`)
  }
})

test('relative +3 dB on a range after the last point does not change the rest of the song', () => {
  const s = section()
  s.automation = [{ id: 'vol1', prop: 'volume', target: 'a1', anchor: 'absolute', points: [{ pos: 0, v: 0, e: { k: 'linear' } }, { pos: sr / 2, v: -6, e: { k: 'linear' } }] }]
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const before = valuesOutside(s, 'vol1', tempo)
  const r = applyMusicCommand(s, planRelativeWrite(s, 'vol1', resolveWriteRange(s)!, 3, { tempo })!)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.deepEqual(valuesOutside(r.section, 'vol1', tempo), before)
  const c = r.section.automation![0]!
  assert.equal(automationAtSample(c, sr + 100, 0, tempo), -3)
  assert.equal(automationAtSample(c, sr * 2 - 1, 0, tempo), -3)
})

test('relative write volume creates a lane when missing', () => {
  n = 0
  const s = section()
  s.automation = undefined
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const range = resolveWriteRange(s)!
  const cmd = planRelativeWriteVolume(s, 'a1', range, -2, { tempo, newCurveId: newId })
  assert.ok(cmd)
  const r = applyMusicCommand(s, cmd!)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.prop === 'volume' && c.target === 'a1')
  assert.ok(vol)
  assert.ok(vol!.points.some((p) => p.v === -2))
})
