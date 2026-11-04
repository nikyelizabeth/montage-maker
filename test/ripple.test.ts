import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import { refKey, settleEdits, type ClipRef } from '../src/shared/montage/edit'
import type { Arrangement } from '../src/shared/montage/model'
import { nudgeEdge, parseClipLength, rippleRemove } from '../src/shared/montage/ripple'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const FPS = 30
const near = (x: number, y: number, msg?: string): void => assert.ok(Math.abs(x - y) < 1e-6, `${msg ?? ''} ${x} ≠ ${y}`)

const media: MediaItem[] = Array.from({ length: 24 }, (_, i) => ({
  id: `m${i}`,
  path: `C:/lib/${i}.jpg`,
  name: `${i}`,
  kind: 'image' as const,
  naturalDuration: null,
  width: 1920,
  height: 1080,
  durationOverride: 2,
  filter: 'inherit' as const,
  panels: []
}))

/** Four-second scenes of two panels with two 2 s photos each. */
function arrangement(): Arrangement {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1920x1080' as const, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  return structuredClone(generateArrangement({ media, audio: [], render, panels: normalizePanels([], render.layout), seed: 4242 }))
}
const ref = (a: Arrangement, scene: number, panel: number, clip: number): ClipRef => ({ scene: a.scenes[scene].id, panel: a.scenes[scene].panels[panel].id, clip: a.scenes[scene].panels[panel].clips[clip].id })

test('ripple delete closes the gap: the scene shrinks and later scenes move back', () => {
  const a = arrangement()
  const s2 = a.scenes[1].start
  const total = a.duration
  const r = rippleRemove(a, [ref(a, 0, 0, 0), ref(a, 0, 1, 0)], FPS)
  assert.equal(r.removed, 2)
  near(r.closed, 2)
  near(a.scenes[0].duration, 2)
  near(a.scenes[1].start, s2 - 2)
  near(a.duration, total - 2)
  assert.equal(a.scenes[0].panels[0].clips.length, 1)
  near(a.scenes[0].panels[0].clips[0].start, 0, 'the clip after moved up')
})

test('ripple delete in one lane only keeps the scene as long as its longest lane', () => {
  const a = arrangement()
  const total = a.duration
  const r = rippleRemove(a, [ref(a, 0, 0, 0)], FPS)
  assert.equal(r.removed, 1)
  near(r.closed, 0)
  near(a.duration, total)
})

test('ripple delete of every clip of a scene leaves its length (nothing to close to)', () => {
  const a = arrangement()
  const s = a.scenes[0]
  const refs = s.panels.flatMap((p) => p.clips.map((c) => ({ scene: s.id, panel: p.id, clip: c.id })))
  const total = a.duration
  const r = rippleRemove(a, refs, FPS)
  assert.equal(r.removed, refs.length)
  near(a.duration, total)
})

test('ripple delete shifts montage texts after the gap', () => {
  const a = arrangement()
  a.texts = [{ id: 'T5', name: 'T5', kind: 'title', target: 'frame', start: 9, x: 0, y: 0, w: 1, h: 1, blocks: [{ id: 'b', text: 'x' }], perBlock: 1, gap: 0, style: {} } as never]
  rippleRemove(a, [ref(a, 0, 0, 0), ref(a, 0, 1, 0)], FPS)
  near(a.texts![0].start, 7)
})

test('frame nudges round to whole frames at 24, 30 and 60 fps', () => {
  for (const fps of [24, 30, 60]) {
    const a = arrangement()
    const c = a.scenes[0].panels[0].clips[0]
    const d0 = c.duration
    nudgeEdge(c, 'end', 1, fps, undefined)
    near(c.duration, Math.round((d0 + 1 / fps) * fps) / fps)
    nudgeEdge(c, 'end', -10, fps, undefined)
    near(c.duration, Math.round((d0 + 1 / fps - 10 / fps) * fps) / fps)
    assert.ok(Math.abs(c.duration * fps - Math.round(c.duration * fps)) < 1e-6, `whole frames at ${fps}`)
    nudgeEdge(c, 'start', 1, fps, undefined)
    assert.ok(Math.abs(c.duration * fps - Math.round(c.duration * fps)) < 1e-6)
    settleEdits(a, fps)
  }
})

test('a nudge never takes a clip under one frame', () => {
  const a = arrangement()
  const c = a.scenes[0].panels[0].clips[0]
  nudgeEdge(c, 'end', -10_000, FPS, undefined)
  near(c.duration, 1 / FPS)
  nudgeEdge(c, 'start', 10_000, FPS, undefined)
  near(c.duration, 1 / FPS)
})

test('typed lengths: seconds, frames, minutes:seconds; whole frames', () => {
  near(parseClipLength('2.5', 30)!, 2.5)
  near(parseClipLength('2,5s', 30)!, 2.5)
  near(parseClipLength('75f', 30)!, 2.5)
  near(parseClipLength('75 frames', 60)!, 1.25)
  near(parseClipLength('1:02.5', 24)!, 62.5)
  near(parseClipLength('0.01', 30)!, 1 / 30, 'at least a frame')
  near(parseClipLength('1.01', 24)!, Math.round(1.01 * 24) / 24)
  assert.equal(parseClipLength('', 30), null)
  assert.equal(parseClipLength('abc', 30), null)
  assert.equal(parseClipLength('-3', 30), null)
  assert.equal(parseClipLength('0', 30), null)
})

test('refKey is stable for the refs used', () => {
  const a = arrangement()
  assert.equal(refKey(ref(a, 0, 0, 0)).split('/').length, 3)
})
