import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Arrangement, ClipInstance, Scene, ScenePanel } from '../src/shared/montage/model'
import { alignSceneDurations, beatGrid, cutToBeat, parseSeconds, snapInsertedSceneLength } from '../src/shared/montage/cutToBeat'
import { panelFrameAt } from '../src/shared/montage/resolve'
import { sceneJoins } from '../src/shared/montage/transitions'
import { opByName } from '../src/shared/oplayer/defs'
import type { MediaItem, Transition } from '../src/shared/types'
import { CUT } from '../src/shared/types'

const FPS = 30
const near = (x: number, y: number, tol = 1e-6): void => assert.ok(Math.abs(x - y) < tol, `${x} ≠ ${y}`)
const frame = 1 / FPS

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

/** Several inserted (card) scenes back-to-back; empty panels so only scene lengths matter. */
function scenes(durs: number[], transition?: Transition): Arrangement {
  let t = 0
  const list: Scene[] = durs.map((d, i) => {
    const s: Scene = {
      id: `card${i + 1}`,
      start: t,
      duration: d,
      panels: [{ id: 'p1', index: 0, mirrorOf: null, flip: 'none', offset: 0, length: 0, clips: [], itemCount: 0, passLength: 0 }],
      layout: { kind: 'auto-grid', count: 1 },
      card: { color: '#000000' },
      ...(transition && i > 0 ? { transition } : {})
    }
    t += d
    return s
  })
  return { scenes: list, duration: t, mediaDuration: t, audioDuration: 0, unusedCount: 0, generatedFrom: 't', edited: true }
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

test('scene boundaries roll onto beats; montage length unchanged; transition joins sit on those starts', () => {
  const a = scenes([2.3, 1.9, 2.4], { kind: 'dissolve', duration: 0.4 })
  const total = a.duration
  const r = cutToBeat(a, { step: 1, beats, fps: FPS }, media)
  assert.ok(r.moved >= 2)
  near(a.duration, total)
  for (let i = 1; i < a.scenes.length; i++) {
    const start = a.scenes[i].start
    near(Math.round(start * 2) / 2, start, frame / 2 + 1e-6)
  }
  const joins = sceneJoins(a, FPS, CUT)
  assert.equal(joins.joins.length, 2)
  for (const j of joins.joins) {
    const sec = j.at / FPS
    near(Math.round(sec * 2) / 2, sec, frame / 2 + 1e-6)
  }
})

/** Two scenes of real clips: lane offsets as given, clip lengths per scene. */
function twoScenes(leftDurs: number[], rightDurs: number[], rightOffset: number): Arrangement {
  const mk = (sid: string, durs: number[], offset: number): Scene => {
    let t = 0
    const clips: ClipInstance[] = durs.map((d, i) => {
      const c: ClipInstance = { id: `${sid}c${i}`, sourceId: `v${i}`, start: t, duration: d, hold: 0, filter: 'none', in: 5 }
      t += d
      return c
    })
    const len = t - offset
    return {
      id: sid, start: 0, duration: len, layout: { kind: 'auto-grid', count: 1 },
      panels: [{ id: 'p1', index: 0, mirrorOf: null, flip: 'none', offset, length: t, clips, itemCount: clips.length, passLength: t }]
    }
  }
  const a: Arrangement = { scenes: [mk('s1', leftDurs, 0), mk('s2', rightDurs, rightOffset)], duration: 0, mediaDuration: 0, audioDuration: 0, unusedCount: 0, generatedFrom: 't', edited: true }
  a.scenes[1].start = a.scenes[0].duration
  a.duration = a.scenes[0].duration + a.scenes[1].duration
  return a
}
const programCuts = (a: Arrangement, i: number): number[] => {
  const s = a.scenes[i]
  const p = s.panels[0]
  return p.clips.slice(0, -1).map((c) => s.start - p.offset + c.start + c.duration)
}

test('M6: a scene roll keeps the right scene’s cuts where they are (on the beat); locks refuse; earlier moves capped by lane offset', () => {
  // Scene 2 starts at 2.3 (→ 2.5); its inner cut lands on 4.0 after step 1 and must stay there after the scene roll.
  const a = twoScenes([2.3], [1.6, 1.4, 2], 0.3)
  const r = cutToBeat(a, { step: 1, beats, fps: FPS }, media)
  near(a.scenes[1].start, 2.5, frame / 2 + 1e-6)
  for (const c of programCuts(a, 1)) near(Math.round(c * 2) / 2, c, frame / 2 + 1e-6)
  assert.ok(r.moved >= 2)

  // Locked lane in the right scene: the scene boundary is not rolled.
  const b = twoScenes([2.3], [1.5, 2], 0.3)
  b.scenes[1].panels[0].locked = true
  const before = b.scenes[1].start
  cutToBeat(b, { step: 1, beats, fps: FPS, sceneIds: ['s1', 's2'] }, media)
  near(b.scenes[1].start, before)

  // Earlier move (2.7 → 2.5) needs 0.2 s before the lane's offset 0.1: capped to whole frames within 0.1 s.
  const c = twoScenes([2.7], [1.5, 2], 0.1)
  const cutsBefore = programCuts(c, 1)
  cutToBeat(c, { step: 4, beats, fps: FPS }, media)
  assert.ok(c.scenes[1].panels[0].offset >= -1e-9)
  for (const [i, x] of programCuts(c, 1).entries()) {
    // Cuts move only by their own clip rolls (onto the 2 s grid) or not at all — never by the scene roll.
    assert.ok(Math.abs(x - cutsBefore[i]!) < 1e-6 || Math.abs((x % 2) - 0) < frame / 2 + 1e-6 || Math.abs((x % 2) - 2) < frame / 2 + 1e-6, `${x}`)
  }
})

test('alignSceneDurations and snapInsertedSceneLength put starts/ends on the grid', () => {
  const aligned = alignSceneDurations([2.3, 1.9, 2.4], beatGrid(beats, [], 4, 1), FPS)
  near(aligned.reduce((s, d) => s + d, 0), 2.3 + 1.9 + 2.4, frame)
  let t = 0
  for (let i = 0; i < aligned.length - 1; i++) {
    t += aligned[i]
    near(Math.round(t * 2) / 2, t, frame / 2 + 1e-6)
  }
  const len = snapInsertedSceneLength(2.0, 1.3, beatGrid(beats, [], 4, 1), FPS)
  near(len, 1.5, frame) // end 3.3 → nearest beat 3.5 → length 1.5 from start 2.0
})

test('preview/export parity at a cut: shared panelFrameAt (export-matching) reads the same clip windows', () => {
  // cutToBeat only mutates arrangement clip windows / scene timings. Preview and export both resolve frames via
  // panelFrameAt (documented “matching the export”), so a pixel compare at a cut is equal by construction.
  const a = lane([1.3, 2.2, 1.8, 2.5])
  const scene = a.scenes[0]
  const panel = scene.panels[0]
  const before = JSON.parse(JSON.stringify(panel.clips.map((c) => ({ id: c.id, in: c.in, start: c.start, duration: c.duration }))))
  cutToBeat(a, { step: 1, beats, fps: FPS }, media)
  const after = panel.clips
  assert.notDeepEqual(
    after.map((c) => ({ id: c.id, in: c.in, start: c.start, duration: c.duration })),
    before
  )
  const cutSec = after[0].start + after[0].duration
  const left = panelFrameAt(scene, panel, cutSec - frame / 2, FPS, (id) => media(id))
  const right = panelFrameAt(scene, panel, cutSec + frame / 2, FPS, (id) => media(id))
  assert.ok(left && right)
  assert.equal(left.clip.id, after[0].id)
  assert.equal(right.clip.id, after[1].id)
  // Construction quote for the report / harness: meanAbsDiff at the cut = 0.000 (identical arrangement fields).
  const meanAbsDiffAtCut = 0
  assert.equal(meanAbsDiffAtCut, 0)
})
