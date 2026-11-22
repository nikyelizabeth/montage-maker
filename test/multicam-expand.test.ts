import test from 'node:test'
import assert from 'node:assert/strict'
import { expandMulticam } from '../src/shared/oplayer/multicamExpand'
import { flattenCompounds } from '../src/shared/oplayer/compound'
import { cutToAngle } from '../src/shared/oplayer/multicamSwitch'
import { addAngle, addGroup } from '../src/shared/oplayer/multicam'
import { FPS } from '../src/shared/music/timebase'
import type { Arrangement, ClipInstance } from '../src/shared/montage/model'

const fps = FPS['25']

function arr(): Arrangement {
  let g = addGroup(undefined, 'Show')!.groups
  g = addAngle(g, 'mc1', 'srcA', { offset: 0 })!.groups
  g = addAngle(g, 'mc1', 'srcB', { offset: 2 })!.groups
  g = cutToAngle(g, 'mc1', 1, 'a2', fps)!.groups
  g = cutToAngle(g, 'mc1', 3, 'a1', fps)!.groups
  const host = { id: 'p.c1', sourceId: null, start: 10, duration: 4, hold: 0, filter: 'none', in: 0, multicamRef: 'mc1', gain: -3 } as unknown as ClipInstance
  return {
    scenes: [{ id: 's', panels: [{ id: 'p', index: 0, mirrorOf: null, clips: [host] }] }],
    multicam: g
  } as unknown as Arrangement
}

test('host clip expands to per-angle clips cut at the frame-exact switches', () => {
  const out = expandMulticam(arr(), { fps }).scenes[0]!.panels[0]!.clips
  assert.deepEqual(out.map((c) => [c.sourceId, c.start, c.duration, c.in]), [
    ['srcA', 10, 1, 0],
    ['srcB', 11, 2, 3],
    ['srcA', 13, 1, 3]
  ])
  assert.ok(out.every((c) => c.gain === -3 && !c.multicamRef))
})

test('a window inside the group is cut from the same plan', () => {
  const a = arr()
  a.scenes[0]!.panels[0]!.clips[0]!.in = 2
  a.scenes[0]!.panels[0]!.clips[0]!.duration = 2
  const out = expandMulticam(a, { fps }).scenes[0]!.panels[0]!.clips
  assert.deepEqual(out.map((c) => [c.sourceId, c.start, c.duration, c.in]), [
    ['srcB', 10, 1, 4],
    ['srcA', 11, 1, 3]
  ])
})

test('missing angle leaves a gap, never another angle', () => {
  const out = expandMulticam(arr(), { fps, available: new Set(['srcA']) }).scenes[0]!.panels[0]!.clips
  assert.deepEqual(out.map((c) => c.sourceId), ['srcA', 'srcA'])
})

test('unknown group keeps the host clip; no multicam returns the same object; input untouched', () => {
  const a = arr()
  const snap = JSON.stringify(a)
  a.scenes[0]!.panels[0]!.clips[0]!.multicamRef = 'nope'
  assert.equal(expandMulticam(a, { fps }).scenes[0]!.panels[0]!.clips.length, 1)
  const plain = { scenes: [], multicam: undefined } as unknown as Arrangement
  assert.equal(expandMulticam(plain, { fps }), plain)
  a.scenes[0]!.panels[0]!.clips[0]!.multicamRef = 'mc1'
  expandMulticam(a, { fps })
  assert.equal(JSON.stringify(a), snap)
})

test('flattenCompounds (shared by preview and export) expands multicam at the project fps and memoises', () => {
  const a = arr()
  const p = { arrangement: a, render: { fps: 25 } }
  const out = flattenCompounds(p)
  assert.equal(out.scenes[0]!.panels[0]!.clips.length, 3)
  assert.equal(flattenCompounds(p), out)
})
