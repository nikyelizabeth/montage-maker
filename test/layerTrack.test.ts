import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import { clipPlaces, layerFrames, updateLayers } from '../src/shared/montage/layers'
import { layerRows, moveLayer, trimLayer } from '../src/shared/montage/layerTrack'
import type { Layer, Recipe } from '../src/shared/montage/model'
import { sceneFrames } from '../src/shared/montage/resolve'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const FPS = 30

const item = (id: string, kind: MediaItem['kind'], extra: Partial<MediaItem> = {}): MediaItem => ({
  id,
  path: `C:/ov/${id}.${kind === 'image' ? 'png' : 'mp4'}`,
  name: id,
  kind,
  naturalDuration: kind === 'image' ? null : 2,
  width: 400,
  height: 200,
  durationOverride: null,
  filter: 'inherit',
  panels: [],
  ...extra
})

function project(layers: Layer[], layerMedia: MediaItem[] = []): Project {
  const media = Array.from({ length: 12 }, (_, i) => item(`m${i}`, 'image', { width: 1920, height: 1080 }))
  const r: Recipe = { media, audio: [], render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1280x720', photoDuration: 2, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 } }, panels: normalizePanels([], 12), seed: 5 }
  const a = generateArrangement(r)
  return { version: 4, ...r, arrangement: { ...a, layers }, layerMedia } as Project
}

const base: Layer = { id: 'L1', name: 'a', target: 'frame', start: 1, duration: 2, x: 0.1, y: 0.2, w: 0.25, h: 0.25 }
const rowOf = (p: Project, id: string) => layerRows(p, p.arrangement, FPS).find((r) => r.layer === id)!
/** Applies a drag's patch and returns the layer's new frames. */
const after = (p: Project, l: Layer, patch: Partial<Layer> | null) => {
  assert.ok(patch)
  const layers = updateLayers(p.arrangement.layers!, l.id, patch)
  return layerFrames(layers.find((x) => x.id === l.id)!, { ...p.arrangement, layers }, FPS)
}

test('overlay rows: top layer first, spans as drawn, limits by target', () => {
  const p0 = project([])
  const s1 = p0.arrangement.scenes[1]
  const clip = s1.panels[0].clips[0]
  const layers: Layer[] = [base, { ...base, id: 'L2', scene: s1.id, start: 0.5 }, { ...base, id: 'L3', target: 'clip', clip: clip.id, start: 0, duration: 99 }, { ...base, id: 'L4', target: 'clip', clip: 'gone' }]
  const p = project(layers)
  const rows = layerRows(p, p.arrangement, FPS)
  assert.deepEqual(rows.map((r) => r.layer), ['L4', 'L3', 'L2', 'L1'])
  const total = Math.round(p.arrangement.duration * FPS)
  assert.deepEqual(rows[3].limit, { f0: 0, f1: total })
  assert.deepEqual(rows[3].span, { f0: 30, f1: 90 })
  const sf = sceneFrames(s1, FPS)
  assert.deepEqual(rows[2].limit, sf)
  assert.deepEqual(rows[2].span, { f0: sf.f0 + 15, f1: sf.f0 + 75 })
  const place = clipPlaces(p.arrangement, FPS).get(clip.id)!
  assert.deepEqual(rows[1].limit, { f0: place.f0, f1: place.f1 })
  assert.deepEqual(rows[1].span, { f0: place.f0, f1: place.f1 }, 'a long clip overlay ends with its clip')
  assert.equal(rows[0].span, null)
  assert.equal(rows[0].limit, null)
  assert.equal(moveLayer(layers[3], rows[0], FPS, 1), null)
  assert.deepEqual(layerRows(project([]), p0.arrangement, FPS), [])
})

test('moving an overlay keeps its length and stays inside its scene or the montage', () => {
  const p0 = project([])
  const s1 = p0.arrangement.scenes[1]
  const sc: Layer = { ...base, id: 'S', scene: s1.id, start: 0.5, duration: 1 }
  const p = project([base, sc])
  const sf = sceneFrames(s1, FPS)
  // Whole montage: plain move, then clamped at 0 and at the end.
  assert.deepEqual(after(p, base, moveLayer(base, rowOf(p, 'L1'), FPS, 0.5)), { f0: 45, f1: 105 })
  assert.deepEqual(after(p, base, moveLayer(base, rowOf(p, 'L1'), FPS, -5)), { f0: 0, f1: 60 })
  const total = Math.round(p.arrangement.duration * FPS)
  assert.deepEqual(after(p, base, moveLayer(base, rowOf(p, 'L1'), FPS, 999)), { f0: total - 60, f1: total })
  // Scene overlay: times stay relative to the scene and the bar stays inside it.
  assert.deepEqual(moveLayer(sc, rowOf(p, 'S'), FPS, -2), { start: 0 })
  assert.deepEqual(after(p, sc, moveLayer(sc, rowOf(p, 'S'), FPS, 999)), { f0: sf.f1 - 30, f1: sf.f1 })
  // Locked, or filling its whole range: no move.
  assert.equal(moveLayer({ ...base, locked: true }, rowOf(p, 'L1'), FPS, 1), null)
  const full: Layer = { ...sc, id: 'F', start: 0, duration: 999 }
  const pf = project([full])
  assert.equal(moveLayer(full, rowOf(pf, 'F'), FPS, 1), null)
})

test('trimming an overlay: frame steps, at least one frame, inside its clip', () => {
  const p0 = project([])
  const clip = p0.arrangement.scenes[0].panels[0].clips[1]
  const cl: Layer = { ...base, id: 'C', target: 'clip', clip: clip.id, start: 0.2, duration: 0.5 }
  const p = project([cl])
  const place = clipPlaces(p.arrangement, FPS).get(clip.id)!
  const row = rowOf(p, 'C')
  assert.deepEqual(row.span, { f0: place.f0 + 6, f1: place.f0 + 21 })
  // End edge: longer, capped at the clip's end; shorter, at least one frame.
  assert.deepEqual(after(p, cl, trimLayer(cl, row, FPS, 'end', 0.1)), { f0: place.f0 + 6, f1: place.f0 + 24 })
  assert.deepEqual(after(p, cl, trimLayer(cl, row, FPS, 'end', 999)), { f0: place.f0 + 6, f1: place.f1 })
  assert.deepEqual(after(p, cl, trimLayer(cl, row, FPS, 'end', -999)), { f0: place.f0 + 6, f1: place.f0 + 7 })
  // Start edge: the end stays; not before the clip, not past the end.
  assert.deepEqual(after(p, cl, trimLayer(cl, row, FPS, 'start', -999)), { f0: place.f0, f1: place.f0 + 21 })
  assert.deepEqual(after(p, cl, trimLayer(cl, row, FPS, 'start', 0.2)), { f0: place.f0 + 12, f1: place.f0 + 21 })
  assert.deepEqual(after(p, cl, trimLayer(cl, row, FPS, 'start', 999)), { f0: place.f0 + 20, f1: place.f0 + 21 })
  // Drags snap to whole frames.
  assert.deepEqual(trimLayer(cl, row, FPS, 'end', 0.051), { duration: 17 / FPS })
  assert.equal(trimLayer({ ...cl, locked: true }, row, FPS, 'end', 1), null)
})

test('a moving picture that disappears at its end cannot be trimmed past its clip', () => {
  const v = item('v', 'video', { naturalDuration: 1.5 })
  const l: Layer = { ...base, sourceId: 'v', end: 'hide', start: 1, duration: 1 }
  const p = project([l], [v])
  const row = rowOf(p, 'L1')
  assert.equal(row.clipFrames, 45)
  assert.deepEqual(trimLayer(l, row, FPS, 'end', 5), { duration: 45 / FPS })
  assert.deepEqual(trimLayer(l, row, FPS, 'start', -5), { start: (60 - 45) / FPS, duration: 45 / FPS })
  // Looping or freezing pictures can be made as long as there is room.
  const loop: Layer = { ...l, end: 'loop' }
  const pl = project([loop], [v])
  assert.deepEqual(trimLayer(loop, rowOf(pl, 'L1'), FPS, 'end', 5), { duration: 6 })
})

test('timeline drags change only timing, so linked copies keep theirs', () => {
  const a: Layer = { ...base, link: 'k' }
  const b: Layer = { ...base, id: 'L2', link: 'k', start: 3 }
  const p = project([a, b])
  const patch = moveLayer(a, rowOf(p, 'L1'), FPS, 1)!
  const next = updateLayers(p.arrangement.layers!, 'L1', patch)
  assert.equal(next[0].start, 2)
  assert.equal(next[1].start, 3)
})
