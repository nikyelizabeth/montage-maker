import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, type MusicSection } from '../src/shared/music/model'
import {
  attachAutomationFollow,
  audioClipSpan,
  automationFollowPrefOn,
  pointsUnderSpan,
  planFollowSameTrackMove,
  planFollowSameTrackMultiDelta
} from '../src/shared/music/automationFollow'
import { TempoMap } from '../src/shared/music/timebase'

const sr = 48000
let curveSeq = 0
const newCurveId = (): string => `c-new-${++curveSeq}`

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
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: [
          {
            id: 'clip1',
            media: { kind: 'music', id: 'src1' },
            sourceStart: 0,
            length: sr,
            start: sr,
            anchor: 'absolute',
            gainDb: 0,
            fadeIn: 0,
            fadeOut: 0
          }
        ]
      },
      {
        id: 'a2',
        type: 'audio',
        name: 'Audio 2',
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: []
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
          { pos: sr + 1000, v: -6, e: { k: 'linear' } },
          { pos: sr + 20000, v: -3, e: { k: 'linear' } },
          { pos: sr * 3, v: 0, e: { k: 'linear' } }
        ]
      }
    ]
  }
}

test('preference defaults on; only the string "0" turns it off', () => {
  assert.equal(automationFollowPrefOn(undefined), true)
  assert.equal(automationFollowPrefOn(null), true)
  assert.equal(automationFollowPrefOn('1'), true)
  assert.equal(automationFollowPrefOn(''), true)
  assert.equal(automationFollowPrefOn('0'), false)
})

test('pointsUnderSpan picks only points inside the clip window on that track', () => {
  const s = section()
  const span = audioClipSpan('a1', s.tracks[0]!.clips![0]!)
  const under = pointsUnderSpan(s, span)
  assert.deepEqual(
    under.map((u) => u.point.pos),
    [sr + 1000, sr + 20000]
  )
  assert.equal(pointsUnderSpan(s, audioClipSpan('a2', { start: sr, length: sr })).length, 0)
})

test('same-track move shifts points under the clip; outside points stay; one undo batch', () => {
  curveSeq = 0
  const s = section()
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const cmd = attachAutomationFollow(s, { op: 'moveClip', id: 'clip1', start: sr * 2 }, { enabled: true, tempo, newCurveId: () => newCurveId() })
  assert.equal(cmd.op, 'batch')
  if (cmd.op !== 'batch') return
  assert.match(cmd.label, /automation/i)
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.id === 'vol1')!
  assert.deepEqual(
    vol.points.map((p) => p.pos),
    [sr * 2 + 1000, sr * 2 + 20000, sr * 3]
  )
  assert.equal(r.section.tracks[0]!.clips![0]!.start, sr * 2)
})

test('grouped move of two adjacent clips keeps both boundary points with their own values', () => {
  const s = section()
  const c1 = s.tracks[0]!.clips![0]!
  s.tracks[0]!.clips = [
    { ...c1, id: 'A', start: 0, length: sr },
    { ...c1, id: 'B', start: sr, length: sr }
  ]
  s.automation = [{
    id: 'vol1', prop: 'volume', target: 'a1', anchor: 'absolute',
    points: [{ pos: 0, v: -6, e: { k: 'linear' } }, { pos: sr, v: -3, e: { k: 'linear' } }]
  }]
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const cmd = attachAutomationFollow(s, {
    op: 'batch', label: 'Move grouped clips',
    commands: [{ op: 'moveClip', id: 'A', start: sr }, { op: 'moveClip', id: 'B', start: sr * 2 }]
  }, { enabled: true, tempo, newCurveId })
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.id === 'vol1')!
  assert.deepEqual(vol.points.map((p) => [p.pos, p.v]), [[sr, -6], [sr * 2, -3]])
})

function twoClipSection(points: { pos: number; v: number }[], bStart: number): MusicSection {
  const s = section()
  const c1 = s.tracks[0]!.clips![0]!
  s.tracks[0]!.clips = [
    { ...c1, id: 'A', start: 0, length: sr },
    { ...c1, id: 'B', start: bStart, length: sr }
  ]
  s.automation = [{ id: 'vol1', prop: 'volume', target: 'a1', anchor: 'absolute', points: points.map((p) => ({ ...p, e: { k: 'linear' as const } })) }]
  return s
}

test('M3: one curve moved by different deltas lands where the earlier moves left room', () => {
  // A's points move onto B's current points; B moves further first so nothing is removed by mistake.
  const s = twoClipSection([{ pos: 1000, v: -6 }, { pos: sr / 2, v: -4 }, { pos: sr * 2 + 1000, v: -3 }, { pos: sr * 2 + sr / 2, v: -2 }], sr * 2)
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const cmd = attachAutomationFollow(s, {
    op: 'batch', label: 'Move clips',
    commands: [{ op: 'moveClip', id: 'B', start: sr * 5 }, { op: 'moveClip', id: 'A', start: sr * 2 }]
  }, { enabled: true, tempo, newCurveId })
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.id === 'vol1')!
  assert.deepEqual(vol.points.map((p) => [p.pos, p.v]), [[sr * 2 + 1000, -6], [sr * 2 + sr / 2, -4], [sr * 5 + 1000, -3], [sr * 5 + sr / 2, -2]])
})

test('M3: points trading places (a cycle) keep the curve and every value', () => {
  const s = twoClipSection([{ pos: 1000, v: -6 }, { pos: sr + 1000, v: -3 }], sr * 1.5)
  s.tracks[0]!.clips![1]!.start = sr
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const plan = planFollowSameTrackMultiDelta(s.automation![0]!, [{ positions: [1000], deltaSec: 1 }, { positions: [sr + 1000], deltaSec: -1 }], sr, tempo)
  const r = applyMusicCommand(s, { op: 'batch', label: 'swap', commands: plan })
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.id === 'vol1')!
  assert.deepEqual(vol.points.map((p) => [p.pos, p.v]), [[1000, -3], [sr + 1000, -6]])
})

test('M3: two moved points landing on one position keep the first; unmoved points on a destination are replaced', () => {
  const s = twoClipSection([{ pos: 1000, v: -6 }, { pos: sr + 1000, v: -3 }, { pos: sr * 3 + 1000, v: -1 }], sr)
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const plan = planFollowSameTrackMultiDelta(s.automation![0]!, [{ positions: [1000], deltaSec: 3 }, { positions: [sr + 1000], deltaSec: 2 }], sr, tempo)
  const r = applyMusicCommand(s, { op: 'batch', label: 'pile', commands: plan })
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.id === 'vol1')!
  assert.deepEqual(vol.points.map((p) => [p.pos, p.v]), [[sr * 3 + 1000, -6]])
})

test('follow off leaves a plain moveClip and does not touch automation', () => {
  const s = section()
  const before = JSON.stringify(s.automation)
  const cmd = attachAutomationFollow(s, { op: 'moveClip', id: 'clip1', start: sr * 2 }, { enabled: false })
  assert.deepEqual(cmd, { op: 'moveClip', id: 'clip1', start: sr * 2 })
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(JSON.stringify(r.section.automation), before)
})

test('duplicate copies points under the clip; originals stay; one undo batch', () => {
  curveSeq = 0
  const s = section()
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const cmd = attachAutomationFollow(
    s,
    { op: 'duplicateClip', id: 'clip1', newId: 'clip2', start: sr * 3 },
    { enabled: true, tempo, newCurveId: () => newCurveId() }
  )
  assert.equal(cmd.op, 'batch')
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.id === 'vol1')!
  const positions = vol.points.map((p) => p.pos).sort((a, b) => a - b)
  assert.deepEqual(positions, [sr + 1000, sr + 20000, sr * 3, sr * 3 + 1000, sr * 3 + 20000])
  assert.equal(r.section.tracks[0]!.clips!.length, 2)
})

test('cross-track move relocates points onto the destination track', () => {
  curveSeq = 0
  const s = section()
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  const cmd = attachAutomationFollow(
    s,
    { op: 'moveClip', id: 'clip1', start: sr, trackId: 'a2' },
    { enabled: true, tempo, newCurveId: () => newCurveId() }
  )
  assert.equal(cmd.op, 'batch')
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const a1 = (r.section.automation ?? []).filter((c) => c.target === 'a1')
  const a2 = (r.section.automation ?? []).filter((c) => c.target === 'a2')
  assert.equal(a1.every((c) => !c.points.some((p) => p.pos === sr + 1000 || p.pos === sr + 20000)), true)
  assert.equal(a2.length >= 1, true)
  const destPts = a2.flatMap((c) => c.points.map((p) => p.pos)).sort((a, b) => a - b)
  assert.deepEqual(destPts, [sr + 1000, sr + 20000])
  assert.equal(r.section.tracks[1]!.clips![0]!.id, 'clip1')
})

test('planFollowSameTrackMove clears a destination collision outside the moved set', () => {
  const curve = {
    id: 'vol1',
    prop: 'volume' as const,
    target: 'a1',
    anchor: 'absolute' as const,
    points: [
      { pos: 1000, v: -6, e: { k: 'linear' as const } },
      { pos: 5000, v: 0, e: { k: 'linear' as const } }
    ]
  }
  // Move 1000 → 5000 (1s at 4 kHz) would collide with the existing point.
  const cmds = planFollowSameTrackMove(curve, [1000], 1, 4000)
  assert.equal(cmds[0]?.op, 'automationRemovePoint')
  assert.equal(cmds.some((c) => c.op === 'automationMovePoint'), true)
})

test('musical-anchor points follow through the tempo map', () => {
  curveSeq = 0
  const s = section()
  const tempo = new TempoMap({ tempo: s.tempoMap, sig: s.timeSigMap }, s.sampleRate)
  // At 120 bpm, 480 ticks = 1 beat = 0.5 s = sr/2 samples. Place a musical point inside the clip.
  const tickInClip = tempo.samplesToTicks(sr + sr / 4)
  s.automation = [
    {
      id: 'volM',
      prop: 'volume',
      target: 'a1',
      anchor: 'musical',
      points: [
        { pos: Math.round(tickInClip), v: -9, e: { k: 'linear' } },
        { pos: Math.round(tempo.samplesToTicks(sr * 4)), v: 0, e: { k: 'linear' } }
      ]
    }
  ]
  const under = pointsUnderSpan(s, audioClipSpan('a1', s.tracks[0]!.clips![0]!), tempo)
  assert.equal(under.length, 1)
  const cmd = attachAutomationFollow(s, { op: 'moveClip', id: 'clip1', start: sr * 2 }, { enabled: true, tempo, newCurveId: () => newCurveId() })
  const r = applyMusicCommand(s, cmd)
  assert.equal(r.ok, true)
  if (!r.ok) return
  const vol = r.section.automation!.find((c) => c.id === 'volM')!
  const moved = vol.points[0]!
  assert.equal(Math.round(tempo.ticksToSamples(moved.pos)), sr * 2 + sr / 4)
})
