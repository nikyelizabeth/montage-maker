import test from 'node:test'
import assert from 'node:assert/strict'
import { cutToAngle, trimSwitch, replaceSwitchAngle, resolveSwitchPlan, lowerSwitchPlan, segmentAtFrame, snapToFrame } from '../src/shared/oplayer/multicamSwitch'
import { addAngle, addGroup } from '../src/shared/oplayer/multicam'
import { FPS } from '../src/shared/music/timebase'
import type { MulticamGroup } from '../src/shared/montage/model'

function base(): MulticamGroup[] {
  let g = addGroup(undefined, 'Show')!.groups
  g = addAngle(g, 'mc1', 'src0', { offset: 0 })!.groups
  g = addAngle(g, 'mc1', 'src1', { offset: 2 })!.groups
  return g
}
const fps = FPS['25']
const fpsNtsc = FPS['29.97']

test('cuts are frame aligned and replace, not stack', () => {
  let g = cutToAngle(base(), 'mc1', 1.03, 'a2', fps)!.groups
  assert.equal(g[0]!.switches.length, 1)
  assert.equal(g[0]!.switches[0]!.at, 1.04)
  g = cutToAngle(g, 'mc1', 1.04, 'a1', fps)!.groups
  assert.equal(g[0]!.switches.length, 1)
  assert.equal(g[0]!.switches[0]!.angleId, 'a1')
  assert.equal(cutToAngle(g, 'mc1', 1, 'nope', fps), null)
})

test('undo is the previous value (pure ops never mutate)', () => {
  const g0 = base()
  const snap = JSON.stringify(g0)
  const g1 = cutToAngle(g0, 'mc1', 2, 'a2', fps)!.groups
  trimSwitch(g1, 'mc1', 's1', 3, fps)
  assert.equal(JSON.stringify(g0), snap)
  assert.equal(g1[0]!.switches.length, 1)
})

test('trim moves to a frame, refuses a collision; replace changes the angle', () => {
  let g = cutToAngle(base(), 'mc1', 1, 'a2', fps)!.groups
  g = cutToAngle(g, 'mc1', 2, 'a1', fps)!.groups
  const moved = trimSwitch(g, 'mc1', 's1', 1.5, fps)!
  assert.equal(moved[0]!.switches[0]!.at, 1.52)
  assert.equal(trimSwitch(g, 'mc1', 's1', 2, fps), g)
  assert.equal(replaceSwitchAngle(g, 'mc1', 's1', 'a1')![0]!.switches[0]!.angleId, 'a1')
  assert.equal(replaceSwitchAngle(g, 'mc1', 's1', 'zz'), g)
})

test('plan covers the timeline, applies offsets, audio reference stays continuous', () => {
  let g = cutToAngle(base(), 'mc1', 1, 'a2', fps)!.groups
  g = cutToAngle(g, 'mc1', 2, 'a1', fps)!.groups
  const plan = resolveSwitchPlan(g[0]!, { fps, frames: 75 })
  assert.deepEqual(plan.map((s) => [s.startFrame, s.endFrame, s.videoAngleId, s.audioAngleId]), [
    [0, 25, 'a1', 'a1'],
    [25, 50, 'a2', 'a1'],
    [50, 75, 'a1', 'a1']
  ])
  assert.equal(plan[1]!.videoSourceStart, 1 + 2)
  assert.equal(plan[1]!.audioSourceStart, 1)
  assert.equal(segmentAtFrame(plan, 49)!.videoAngleId, 'a2')
  assert.equal(segmentAtFrame(plan, 50)!.videoAngleId, 'a1')
  assert.equal(segmentAtFrame(plan, 75), null)
})

test('audio-follow-video follows cuts; take=video leaves audio alone', () => {
  let g = cutToAngle(base(), 'mc1', 1, 'a2', fps)!.groups
  const follow = resolveSwitchPlan(g[0]!, { fps, frames: 50, audioMode: 'follow' })
  assert.deepEqual(follow.map((s) => s.audioAngleId), ['a1', 'a2'])
  g = cutToAngle(base(), 'mc1', 1, 'a2', fps, 'video')!.groups
  const vOnly = resolveSwitchPlan(g[0]!, { fps, frames: 50, audioMode: 'follow' })
  assert.deepEqual(vOnly.map((s) => [s.videoAngleId, s.audioAngleId]), [['a1', 'a1'], ['a2', 'a1']])
})

test('missing media is reported, never substituted', () => {
  const g = cutToAngle(base(), 'mc1', 1, 'a2', fps)!.groups
  const plan = resolveSwitchPlan(g[0]!, { fps, frames: 50, available: new Set(['src0']) })
  assert.equal(plan[0]!.videoState, 'ready')
  assert.equal(plan[1]!.videoAngleId, 'a2')
  assert.equal(plan[1]!.videoState, 'absent')
})

test('rational fps: cut frames are exact and plan is gap free at 29.97', () => {
  let g = base()
  for (const f of [30, 91, 3001]) g = cutToAngle(g, 'mc1', (f * 1001) / 30000, f % 2 ? 'a2' : 'a1', fpsNtsc)!.groups
  const plan = resolveSwitchPlan(g[0]!, { fps: fpsNtsc, frames: 5000 })
  assert.equal(plan[0]!.startFrame, 0)
  assert.equal(plan.at(-1)!.endFrame, 5000)
  for (let i = 1; i < plan.length; i++) assert.equal(plan[i]!.startFrame, plan[i - 1]!.endFrame)
  assert.deepEqual(plan.map((s) => s.startFrame), [0, 30, 91, 3001])
  assert.equal(snapToFrame(-5, fpsNtsc), 0)
})

test('lowering: spans are ordinary, merge continuous runs, skip missing angles', () => {
  let g = cutToAngle(base(), 'mc1', 1, 'a2', fps)!.groups
  g = cutToAngle(g, 'mc1', 2, 'a1', fps)!.groups
  const plan = resolveSwitchPlan(g[0]!, { fps, frames: 75 })
  const low = lowerSwitchPlan(g[0]!, plan, fps)
  assert.deepEqual(low.video.map((s) => [s.start, s.duration, s.sourceId, s.in]), [[0, 1, 'src0', 0], [1, 1, 'src1', 3], [2, 1, 'src0', 2]])
  assert.deepEqual(low.audio.map((s) => [s.start, s.duration, s.sourceId, s.in]), [[0, 3, 'src0', 0]])
  const gone = resolveSwitchPlan(g[0]!, { fps, frames: 75, available: new Set(['src0']) })
  assert.deepEqual(lowerSwitchPlan(g[0]!, gone, fps).video.map((s) => s.sourceId), ['src0', 'src0'])
})
