import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
import { beatGrid, cutToBeat, parseSeconds } from '../src/shared/montage/cutToBeat'
import { opByName } from '../src/shared/oplayer/defs'
import type { MediaItem } from '../src/shared/types'

const FPS = 30
const near = (x: number, y: number, tol = 1e-6): void => assert.ok(Math.abs(x - y) < tol, `${x} ≠ ${y}`)

const video = (id: string): MediaItem => ({
  id, path: `C:/lib/${id}.mp4`, name: `${id}.mp4`, kind: 'video', naturalDuration: 60, width: 1920, height: 1080,
  durationOverride: null, filter: 'inherit', panels: []
})
const media = (id: string | null | undefined): MediaItem | undefined => (id ? video(id) : undefined)

function lane(durs: number[], inAt = 5): Arrangement {
  let t = 0
  const clips: ClipInstance[] = durs.map((d, i) => {
    const c: ClipInstance = { id: `c${i}`, sourceId: `v${i}`, start: t, duration: d, hold: 0, filter: 'none', in: inAt }
    t += d
    return c
  })
  const p: ScenePanel = { id: 'p1', index: 0, mirrorOf: null, flip: 'none', offset: 0, length: t, clips, itemCount: clips.length, passLength: t }
  return {
    scenes: [{ id: 's1', start: 0, duration: t, panels: [p], layout: { kind: 'auto-grid', count: 1 } }],
    duration: t, mediaDuration: t, audioDuration: 0, unusedCount: 0, generatedFrom: 't', edited: true
  }
}

// 120 bpm: a beat every 0.5 s, 4 beats per bar, 40 beats.
const beats = Array.from({ length: 40 }, (_x, i) => i * 0.5)
const downbeats = beats.filter((_b, i) => i % 4 === 0)
const cutsOf = (a: Arrangement): number[] => {
  const c = a.scenes[0].panels[0].clips
  const out: number[] = []
  let t = 0
  for (let i = 0; i < c.length - 1; i++) {
    t += c[i].duration
    out.push(t)
  }
  return out
}

test('beatGrid: every 1 / 2 / 4 beats and bar', () => {
  assert.equal(beatGrid(beats, downbeats, 4, 1).length, 40)
  assert.deepEqual(beatGrid(beats, downbeats, 4, 2).slice(0, 3), [0, 1, 2])
  assert.deepEqual(beatGrid(beats, downbeats, 4, 4).slice(0, 3), [0, 2, 4])
  assert.deepEqual(beatGrid(beats, downbeats, 4, 'bar').slice(0, 3), [0, 2, 4])
  assert.deepEqual(beatGrid(beats, [], 3, 'bar').slice(0, 3), [0, 1.5, 3])
})

test('parseSeconds drops blanks, negatives and junk, sorts', () => {
  assert.deepEqual(parseSeconds('1.5,,x,-2,0.5, 3'), [0.5, 1.5, 3])
  assert.deepEqual(parseSeconds(''), [])
})

test('cut to every beat lands every cut on a beat, lane length unchanged', () => {
  const a = lane([1.3, 2.2, 1.8, 2.5])
  const total = a.scenes[0].panels[0].length
  const r = cutToBeat(a, { step: 1, beats, fps: FPS }, media)
  assert.equal(r.moved, 2) // cuts at 1.3 and 5.3 move; 3.5 is already on a beat
  assert.equal(r.already, 1)
  for (const c of cutsOf(a)) near(Math.round(c * 2) / 2, c, 1 / FPS / 2 + 1e-6)
  near(cutsOf(a)[0], 1.5, 1 / FPS)
  near(a.scenes[0].panels[0].clips.reduce((s, c) => s + c.duration, 0), total)
})

test('bar step snaps to bar starts; strength 0.5 moves halfway; tolerance leaves far cuts', () => {
  const a = lane([2.3, 1.8, 2.2])
  cutToBeat(a, { step: 'bar', beats, downbeats, beatsPerBar: 4, fps: FPS }, media)
  for (const c of cutsOf(a)) near(c % 2, 0, 1 / FPS)
  const b = lane([2.3, 2])
  cutToBeat(b, { step: 1, strength: 0.5, beats, fps: FPS }, media)
  near(cutsOf(b)[0], 2.4, 1 / FPS) // beat 2.5 is 0.2 away, half = 0.1 → 2.4
  const c = lane([1.8, 2])
  const rc = cutToBeat(c, { step: 4, toleranceSeconds: 0.1, beats, fps: FPS }, media)
  assert.equal(rc.moved, 0)
  assert.equal(rc.outOfTolerance, 1)
  near(cutsOf(c)[0], 1.8)
})

test('cuts already on the beat are left alone; source handle limit counts as refused, not a throw', () => {
  const a = lane([1, 1.5])
  assert.equal(cutToBeat(a, { step: 1, beats, fps: FPS }, media).already, 1)
  const b = lane([1.3, 2], 0) // right clip starts at source 0: it cannot start earlier
  const r = cutToBeat(b, { step: 1, beats, fps: FPS }, media) // 1.3 → 1.5 is later: shortens right, fine
  assert.equal(r.moved, 1)
  const c = lane([1.7, 2], 0) // 1.7 → 1.5 is earlier: right would need source before 0
  const rc = cutToBeat(c, { step: 1, beats, fps: FPS }, media)
  assert.equal(rc.moved + rc.refused, 1)
})

test('op trim.cutToBeat is registered with a beat-required check', () => {
  const def = opByName('trim.cutToBeat')
  const check = def?.check
  assert.ok(check)
  assert.ok(check({} as never, { beats: '' } as never, {} as never))
  assert.equal(check({} as never, { beats: '0,0.5' } as never, {} as never), null)
})
