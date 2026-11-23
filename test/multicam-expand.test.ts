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

test('expanded spans tile the window on the frame grid: no gap/overlap, cuts on whole frames (25 and 29.97 fps)', () => {
  for (const f of [FPS['25'], FPS['29.97']]) {
    let g = addGroup(undefined, 'Show')!.groups
    g = addAngle(g, 'mc1', 'srcA', { offset: 0 })!.groups
    g = addAngle(g, 'mc1', 'srcB', { offset: 1 })!.groups
    g = cutToAngle(g, 'mc1', 1.2, 'a2', f)!.groups
    g = cutToAngle(g, 'mc1', 2.7, 'a1', f)!.groups
    const host = { id: 'h', sourceId: null, start: 0, duration: 5, hold: 0, filter: 'none', in: 0, multicamRef: 'mc1' } as unknown as ClipInstance
    const a = { scenes: [{ id: 's', panels: [{ id: 'p', index: 0, mirrorOf: null, clips: [host] }] }], multicam: g } as unknown as Arrangement
    const out = expandMulticam(a, { fps: f }).scenes[0]!.panels[0]!.clips
    assert.ok(out.length >= 3)
    let t = 0
    for (const c of out) {
      assert.ok(Math.abs(c.start - t) < 1e-6, `contiguous at ${c.start}`)
      t = c.start + c.duration
    }
    assert.ok(Math.abs(t - 5) < 1e-6)
    const fr = f!.num / f!.den
    for (const c of out.slice(1)) assert.ok(Math.abs(c.start * fr - Math.round(c.start * fr)) < 1e-5, `cut ${c.start} on frame`)
  }
})

test('reference audio stays continuous: the cut-to-B span carries audioFrom the reference angle; follow mode uses B', () => {
  const a = arr()
  const g = a.multicam![0]!
  g.audioMode = 'reference'
  g.referenceAudioAngleId = 'a1'
  const out = expandMulticam(a, { fps }).scenes[0]!.panels[0]!.clips
  assert.equal(out[0]!.audioFrom, undefined)
  assert.deepEqual(out[1]!.audioFrom, { sourceId: 'srcA', in: 1 })
  assert.equal(out[2]!.audioFrom, undefined)
  g.audioMode = 'follow'
  const f = expandMulticam(a, { fps }).scenes[0]!.panels[0]!.clips
  assert.ok(f.every((c) => !c.audioFrom && !c.muteAudio))
  // reference angle offline: its spans keep picture elsewhere but are silent, never another angle's sound
  g.audioMode = 'reference'
  const off = expandMulticam(a, { fps, online: new Set(['srcB']) }).scenes[0]!.panels[0]!.clips
  assert.ok(off.every((c) => c.muteAudio && !c.audioFrom))
})

test('flattenCompounds (shared by preview and export) expands multicam at the project fps and memoises', () => {
  const a = arr()
  const p = { arrangement: a, render: { fps: 25 } }
  const out = flattenCompounds(p)
  assert.equal(out.scenes[0]!.panels[0]!.clips.length, 3)
  assert.equal(flattenCompounds(p), out)
})

test('M1: flattenCompounds passes the library state: offline/absent angles leave a gap in preview and export', () => {
  const a = arr()
  const media = [{ id: 'srcA' }, { id: 'srcB', missing: true }]
  const off = flattenCompounds({ arrangement: a, render: { fps: 25 }, media })
  assert.deepEqual(off.scenes[0]!.panels[0]!.clips.map((c) => c.sourceId), ['srcA', 'srcA'])
  const gone = flattenCompounds({ arrangement: a, render: { fps: 25 }, media: [{ id: 'srcA' }] })
  assert.deepEqual(gone.scenes[0]!.panels[0]!.clips.map((c) => c.sourceId), ['srcA', 'srcA'])
  // Same arrangement, same media array flipped online in place: result follows the state (no stale memo).
  const m2 = [{ id: 'srcA' }, { id: 'srcB', missing: true as boolean | undefined }]
  const p = { arrangement: a, render: { fps: 25 }, media: m2 }
  assert.equal(flattenCompounds(p).scenes[0]!.panels[0]!.clips.length, 2)
  m2[1]!.missing = undefined
  assert.equal(flattenCompounds(p).scenes[0]!.panels[0]!.clips.length, 3)
})

test('M2: a negative offset delays the span start instead of clamping in to 0 (picture stays in sync)', () => {
  let g = addGroup(undefined, 'Show')!.groups
  g = addAngle(g, 'mc1', 'srcA', { offset: 0 })!.groups
  g = addAngle(g, 'mc1', 'srcB', { offset: -2 })!.groups // angle B started 2 s late
  g = cutToAngle(g, 'mc1', 1, 'a2', fps)!.groups // B cut at t=1: its source time is -1 (does not exist yet)
  const host = { id: 'h', sourceId: null, start: 0, duration: 5, hold: 0, filter: 'none', in: 0, multicamRef: 'mc1' } as unknown as ClipInstance
  const a = { scenes: [{ id: 's', panels: [{ id: 'p', index: 0, mirrorOf: null, clips: [host] }] }], multicam: g } as unknown as Arrangement
  const out = expandMulticam(a, { fps }).scenes[0]!.panels[0]!.clips
  const b = out.filter((c) => c.sourceId === 'srcB')
  assert.equal(b.length, 1)
  assert.equal(b[0]!.start, 2) // delayed by 1 s: gap [1,2) stays black
  assert.equal(b[0]!.in, 0)
  assert.equal(b[0]!.duration, 3) // still ends at the group end (5)
})
