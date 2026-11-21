import assert from 'node:assert/strict'
import { test } from 'node:test'
import { audioEvents, isLegacyMix } from '../src/shared/montage/audio'
import { generateArrangement } from '../src/shared/montage/generate'
import {
  clipToPanel,
  copyToAllPanels,
  corner,
  duplicateLayer,
  layerAlpha,
  layerFrames,
  layerSourceTime,
  PIP_SPLIT_TEMPLATES,
  PIP_TEMPLATES,
  pipInsetBox,
  pipInsetPx,
  pipSplitLayout,
  placeLayers,
  placementById,
  reorderLayer,
  rotatedOrigin,
  rotatedSize,
  shapeSvg,
  transparencyNote,
  updateLayers
} from '../src/shared/montage/layers'
import type { Layer, Recipe } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const FPS = 30

const item = (id: string, kind: MediaItem['kind'], extra: Partial<MediaItem> = {}): MediaItem => ({
  id,
  path: `C:/ov/${id}.${kind === 'image' ? 'png' : kind === 'gif' ? 'gif' : 'mp4'}`,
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

function project(layers: Layer[], layerMedia: MediaItem[], over: Partial<Recipe['render']> = {}): Project {
  const media = Array.from({ length: 8 }, (_, i) => item(`m${i}`, 'image', { width: 1920, height: 1080 }))
  const r: Recipe = { media, audio: [], render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1280x720', layout: 4, photoDuration: 2, ...over }, panels: normalizePanels([], 8), seed: 5 }
  const a = generateArrangement(r)
  return { version: 4, ...r, arrangement: { ...a, layers }, layerMedia } as Project
}

const base: Layer = { id: 'L1', name: 'a', target: 'frame', start: 1, duration: 2, x: 0.1, y: 0.2, w: 0.25, h: 0.25 }

test('layer frames: whole frames from the start, clamped to the montage and to a hidden clip', () => {
  const p = project([], [])
  const total = Math.round(p.arrangement.duration * FPS)
  assert.deepEqual(layerFrames(base, p.arrangement, FPS), { f0: 30, f1: 90 })
  assert.deepEqual(layerFrames({ ...base, start: 0, duration: 999 }, p.arrangement, FPS), { f0: 0, f1: total })
  assert.equal(layerFrames({ ...base, start: 999 }, p.arrangement, FPS), null)
  const clip = item('v', 'video', { naturalDuration: 1.5 })
  assert.deepEqual(layerFrames({ ...base, end: 'hide', in: 0.5 }, p.arrangement, FPS, clip), { f0: 30, f1: 60 })
  assert.deepEqual(layerFrames({ ...base, end: 'freeze', in: 0.5 }, p.arrangement, FPS, clip), { f0: 30, f1: 90 })
})

test('panel layers count from their scene and are cut to their panel', () => {
  const p = project([{ ...base, target: 'panel', scene: 'nope', panel: 0 }], [])
  assert.equal(placeLayers(p).length, 0, 'a missing scene shows nothing')
  const scene = p.arrangement.scenes[0]
  const shape = { type: 'rect' as const, fill: '#ffffff', stroke: null, strokeWidth: 0, radius: 0 }
  const q = project([{ ...base, shape, target: 'panel', scene: scene.id, panel: scene.panels[1].index, x: 0.5, y: 0.5, w: 1, h: 1 }], [])
  const [pl] = placeLayers(q)
  assert.ok(pl.clip)
  assert.deepEqual(pl.box, { x: pl.clip.x + Math.round(pl.clip.w / 2), y: pl.clip.y + Math.round(pl.clip.h / 2), w: pl.clip.w, h: pl.clip.h })
  const cut = clipToPanel(pl.box.x, pl.box.y, pl.box.w, pl.box.h, pl.clip)!
  assert.equal(cut.x + cut.w, pl.clip.x + pl.clip.w)
  assert.equal(cut.y + cut.h, pl.clip.y + pl.clip.h)
  assert.deepEqual([cut.sx, cut.sy], [0, 0])
})

test('hidden layers, missing files and layers without a source are left out', () => {
  const m = item('logo', 'image')
  const p = project(
    [
      { ...base, id: 'a', sourceId: 'logo' },
      { ...base, id: 'b', sourceId: 'logo', hidden: true },
      { ...base, id: 'c', sourceId: 'gone' },
      { ...base, id: 'd' },
      { ...base, id: 'e', shape: { type: 'rect', fill: '#ff0000', stroke: null, strokeWidth: 4, radius: 0 } }
    ],
    [m]
  )
  assert.deepEqual(
    placeLayers(p).map((x) => x.layer.id),
    ['a', 'e']
  )
  const missing = project([{ ...base, sourceId: 'logo' }], [{ ...m, missing: true }])
  assert.equal(placeLayers(missing).length, 0)
})

test('opacity and fades multiply; times are seconds from the layer start', () => {
  const l: Layer = { ...base, opacity: 0.5, fadeIn: 1, fadeOut: 0.5 }
  const n = 60
  assert.equal(layerAlpha(l, 0, n, FPS), 0)
  assert.equal(layerAlpha(l, 15, n, FPS), 0.25)
  assert.equal(layerAlpha(l, 40, n, FPS), 0.5)
  assert.ok(Math.abs(layerAlpha(l, 52, n, FPS) - (0.5 * (2 - 52 / 30)) / 0.5) < 1e-9)
})

test('source times follow the export: half a frame on, loops wrap to the clip start, freeze holds', () => {
  const v = item('v', 'video', { naturalDuration: 2 })
  const loop: Layer = { ...base, sourceId: 'v', in: 1.5, end: 'loop' }
  assert.ok(Math.abs(layerSourceTime(loop, 0, FPS, v) - (1.5 + 0.5 / 30 - 0.0005)) < 1e-9)
  // 1.5 + 20.5/30 = 2.183… is past the end: wraps to 0.183…
  assert.ok(Math.abs(layerSourceTime(loop, 20, FPS, v) - (1.5 + 20.5 / 30 - 2 - 0.0005)) < 1e-9)
  const freeze: Layer = { ...loop, end: 'freeze' }
  assert.equal(layerSourceTime(freeze, 200, FPS, v), 2 - 0.0005)
  assert.equal(layerSourceTime({ ...base }, 10, FPS, undefined), 0)
})

test('rotation sizes and origins keep the box centre', () => {
  assert.deepEqual(rotatedSize(100, 50, 90), { w: 50, h: 100 })
  assert.deepEqual(rotatedSize(100, 50, -180), { w: 100, h: 50 })
  const r = rotatedSize(100, 100, 45)
  assert.equal(r.w, Math.ceil(100 * Math.SQRT2))
  const o = rotatedOrigin({ x: 10, y: 20, w: 100, h: 100 }, 45)
  assert.ok(Math.abs(o.x + o.w / 2 - 60) <= 0.5 && Math.abs(o.y + o.h / 2 - 70) <= 0.5)
})

test('linked copies share their look, not their timing; independent copies share nothing', () => {
  let ls: Layer[] = [{ ...base }]
  ls = duplicateLayer(ls, 'L1', true)
  assert.equal(ls.length, 2)
  assert.ok(ls[0].link && ls[0].link === ls[1].link)
  ls = updateLayers(ls, 'L1', { x: 0.6, opacity: 0.3, start: 4 })
  assert.equal(ls[1].x, 0.6)
  assert.equal(ls[1].opacity, 0.3)
  assert.equal(ls[1].start, 1, 'timing stays per copy')
  ls = duplicateLayer(ls, ls[1].id, false)
  assert.equal(ls[2].link, undefined)
  ls = updateLayers(ls, 'L1', { y: 0.9 })
  assert.equal(ls[2].y, 0.2)
  ls = updateLayers(ls, 'L1', { opacity: undefined })
  assert.equal('opacity' in ls[0], false, 'undefined clears a field')
})

test('copy to every panel links one copy per other panel; reorder moves within bounds', () => {
  const src: Layer = { ...base, target: 'panel', scene: 's0', panel: 1 }
  const ls = copyToAllPanels([src], 'L1', [0, 1, 2, 3])
  assert.deepEqual(
    ls.map((l) => l.panel),
    [1, 0, 2, 3]
  )
  assert.equal(new Set(ls.map((l) => l.link)).size, 1)
  assert.deepEqual(
    reorderLayer(ls, ls[0].id, 'top').map((l) => l.panel),
    [0, 2, 3, 1]
  )
  assert.deepEqual(
    reorderLayer(ls, ls[0].id, 'down').map((l) => l.panel),
    [1, 0, 2, 3]
  )
})

test('shapes: outlines are inset and scale with the picture; colours are sanitised', () => {
  const svg = shapeSvg({ type: 'rect', fill: '#00ff00', stroke: '#ffffff', strokeWidth: 10, radius: 0 }, 200, 100, 2)
  assert.match(svg, /x="10" y="10" width="180" height="80"/)
  assert.match(svg, /stroke-width="20.00"/)
  assert.match(shapeSvg({ type: 'ellipse', fill: 'red"/><script>', stroke: null, strokeWidth: 0, radius: 0 }, 10, 10, 1), /fill="#000000"/)
})

test('video overlays are silent unless their sound is on; a solo silences them', () => {
  const v = item('v', 'video', { hasAudio: true, naturalDuration: 2 })
  const quiet = project([{ ...base, sourceId: 'v' }], [v])
  assert.equal(audioEvents(quiet, quiet.arrangement).filter((e) => e.channel.startsWith('overlay:')).length, 0)
  assert.equal(isLegacyMix(quiet, quiet.arrangement), true)
  const loud = project([{ ...base, sourceId: 'v', sound: true, gain: -6, in: 0.5, end: 'loop' }], [v])
  const ev = audioEvents(loud, loud.arrangement).filter((e) => e.channel.startsWith('overlay:'))
  assert.equal(ev.length, 1)
  assert.equal(ev[0].at, 1)
  assert.equal(ev[0].duration, 2)
  assert.equal(ev[0].in, 0.5)
  assert.equal(ev[0].loop, 2)
  assert.ok(Math.abs(ev[0].gain - Math.pow(10, -6 / 20)) < 1e-9)
  assert.equal(isLegacyMix(loud, loud.arrangement), false)
  const solo = { ...loud, panels: loud.panels.map((c, i) => (i === 0 ? { ...c, solo: true } : c)) }
  assert.equal(audioEvents(solo, solo.arrangement).filter((e) => e.channel.startsWith('overlay:')).length, 0)
})

test('layers survive regenerating the arrangement', () => {
  const p = project([{ ...base }], [])
  const again = generateArrangement({ ...p, seed: 99 })
  assert.deepEqual(again.layers, [base])
})

test('transparency is explained, never dropped silently', () => {
  assert.match(transparencyNote(item('a', 'image', { alpha: true })), /kept/)
  assert.match(transparencyNote(item('b', 'video', { codec: 'hevc' })), /HEVC/)
  assert.match(transparencyNote(item('c', 'video', { codec: 'h264' })), /WebM/)
  assert.match(transparencyNote({ ...item('d', 'image'), path: 'C:/x.jpg' }), /JPEG/)
})

test('LAY-pip: legacy corner placements stay medium; S/M/L ladder and splits are deterministic', () => {
  const a = 16 / 9
  const t = 16 / 9
  const legacy = placementById('br')!.box(a, t)
  const medium = placementById('br-m')!.box(a, t)
  assert.deepEqual(legacy, medium)
  assert.deepEqual(legacy, corner(a, t, 1, 1, 'm'))
  const small = pipInsetBox(a, t, 'tl', 's')
  const large = pipInsetBox(a, t, 'tl', 'l')
  assert.ok(small.w < medium.w && large.w > medium.w, 'S < M < L width')
  assert.ok(small.x >= 0 && small.y >= 0 && small.x + small.w <= 1 + 1e-9)
  assert.equal(PIP_TEMPLATES.filter((x) => x.kind === 'inset').length, 12)
  assert.equal(PIP_SPLIT_TEMPLATES.length, 2)
  assert.deepEqual(pipSplitLayout('side-by-side'), { kind: 'grid', cols: 2, rows: 1 })
  assert.deepEqual(pipSplitLayout('top-bottom'), { kind: 'grid', cols: 1, rows: 2 })
  assert.equal(pipSplitLayout('nope'), null)
  const px = pipInsetPx(1920, 1080, 'br', 'm')
  assert.ok(px.w >= 2 && px.h >= 2)
  assert.ok(px.x + px.w <= 1920 && px.y + px.h <= 1080)
})
