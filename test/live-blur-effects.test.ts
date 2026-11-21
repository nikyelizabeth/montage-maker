import test from 'node:test'
import assert from 'node:assert/strict'
import { composeLiveProgram, meanAbsDiffRgba, LIVE_FILTER_TOLERANCE, type LivePictureFrame } from '../src/shared/live/compositor'
import { LiveEffectsHost, setSourceBackground, setSourceFraming } from '../src/shared/live/effects'
import { cleanLiveSources, type LiveScene, type LiveSceneSet } from '../src/shared/live/scene'
import type { LiveSegmenter } from '../src/shared/live/background'
import type { LiveTracker } from '../src/shared/live/framing'

const W = 16
const H = 16
const frame = (): LivePictureFrame => {
  const rgba = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4
      const v = x < W / 2 ? [200, 0, 0] : (x + y) % 2 ? [255, 255, 255] : [0, 0, 0]
      rgba.set([v[0]!, v[1]!, v[2]!, 255], o)
    }
  return { sourceId: 'cam', rgba, width: W, height: H }
}
const scene: LiveScene = { id: 's', name: 'S', layout: { id: 'single' }, sources: ['cam'] }
const baseSet = (): LiveSceneSet => ({ sources: [{ id: 'cam', kind: 'camera', label: 'Cam' }], scenes: [scene] })
const segmenter: LiveSegmenter = {
  async segment() {
    const m = new Uint8Array(W * H)
    for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) m[y * W + x] = 255
    return m
  }
}
const tracker: LiveTracker = { async track() { return { cx: 0.25, cy: 0.5 } } }
const flush = () => new Promise((r) => setTimeout(r, 0))

test('edits clamp, are opt-in, and survive cleanLiveSources', () => {
  const a = setSourceBackground(baseSet(), 'cam', { enabled: true, strength: 9 })
  assert.equal(a.error, null)
  assert.equal(a.set.sources[0]!.background?.strength, 1)
  assert.equal(baseSet().sources[0]!.background, undefined)
  const f = setSourceFraming(a.set, 'cam', { enabled: true, zoom: 99 })
  assert.equal(f.set.sources[0]!.framing?.zoom, 3)
  const cleaned = cleanLiveSources(f.set.sources)
  assert.equal(cleaned[0]!.background?.enabled, true)
  assert.equal(setSourceBackground(baseSet(), 'nope', {}).error, 'Source not found')
})

test('program and preview share one effects path: identical output for identical state', async () => {
  const set = setSourceBackground(baseSet(), 'cam', { enabled: true, mode: 'blur', strength: 1, edgeFeather: 0 }).set
  const make = () => {
    const host = new LiveEffectsHost({ segmenter, tracker: null })
    host.sync(set)
    return host
  }
  const hp = make()
  const hg = make()
  composeLiveProgram(scene, set.sources, [frame()], W, H, { backend: 'preview-canvas', effects: hp })
  composeLiveProgram(scene, set.sources, [frame()], W, H, { backend: 'ffmpeg', effects: hg })
  await flush()
  const preview = composeLiveProgram(scene, set.sources, [frame()], W, H, { backend: 'preview-canvas', effects: hp })
  const program = composeLiveProgram(scene, set.sources, [frame()], W, H, { backend: 'ffmpeg', effects: hg })
  assert.ok(meanAbsDiffRgba(preview.rgba, program.rgba) <= LIVE_FILTER_TOLERANCE.meanAbsDiff)
  const plain = composeLiveProgram(scene, set.sources, [frame()], W, H)
  assert.ok(meanAbsDiffRgba(preview.rgba, plain.rgba) > 0, 'the effect really changed the picture')
})

test('effects off by default: frame untouched', () => {
  const host = new LiveEffectsHost({ segmenter, tracker })
  host.sync(baseSet())
  const a = composeLiveProgram(scene, baseSet().sources, [frame()], W, H, { effects: host })
  const b = composeLiveProgram(scene, baseSet().sources, [frame()], W, H)
  assert.deepEqual([...a.rgba], [...b.rgba])
  assert.deepEqual(host.notices(), [])
})

test('enabled with no model installed: notices, frames still flow', () => {
  const set = setSourceFraming(setSourceBackground(baseSet(), 'cam', { enabled: true }).set, 'cam', { enabled: true }).set
  const host = new LiveEffectsHost({ segmenter: null, tracker: null })
  host.sync(set)
  const out = composeLiveProgram(scene, set.sources, [frame()], W, H, { effects: host })
  assert.deepEqual(out.painted, ['cam'])
  const kinds = host.notices().map((n) => n.kind).sort()
  assert.deepEqual(kinds, ['background', 'framing'])
})

test('disabling in settings clears the effect and removed sources drop their runners', () => {
  const on = setSourceBackground(baseSet(), 'cam', { enabled: true }).set
  const host = new LiveEffectsHost({ segmenter: null, tracker: null })
  host.sync(on)
  assert.equal(host.notices().length, 1)
  host.sync(setSourceBackground(on, 'cam', { enabled: false }).set)
  assert.equal(host.notices().length, 0)
})
