import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegPath from 'ffmpeg-static'
import { normalizeBackgrounds, sceneBaseColor, singleColorBackground, type BackgroundRule } from '../src/shared/montage/background'
import { addLayerTo, colorLayer, fromList, layerList, moveLayerIn, patchLayer, removeLayerFrom } from '../src/shared/montage/bgLayers'
import { resolveEffects } from '../src/shared/montage/effects'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement } from '../src/shared/montage/model'
import { alpha8, blendChannel, shownAlpha } from '../src/shared/montage/panelOpacity'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import { bgPieceJob, bgPiecesToMake, planBackground, stackJob, type BgContext, type BgPiece, type BgPlan } from '../src/main/bgSegments'

const FPS = 30
const W = 1920
const H = 1080
const photo: MediaItem = { id: 'p1', path: 'C:/bg/photo.jpg', name: 'photo', kind: 'image', naturalDuration: null, width: 1000, height: 1000, durationOverride: 2, filter: 'inherit', panels: [] }

function scenes(n = 4): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: `${W}x${H}` as const, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const media = Array.from({ length: n }, (_, i): MediaItem => ({ ...photo, id: `m${i}`, path: `C:/lib/${i}.jpg`, width: 1920, height: 1080 }))
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 4242 }
  return { version: 4, ...r, arrangement: generateArrangement(r), layerMedia: [photo] }
}

const withRule = (p: Project, rule: BackgroundRule): Project => ({ ...p, render: { ...p.render, effects: { background: { mode: 'override', value: rule } } } })
const resolved = (p: Project): Arrangement => resolveEffects(p.arrangement, p.render, p.seed).arrangement
const ctxOf = (p: Project, s: Arrangement['scenes'][number]): BgContext => ({
  W,
  H,
  fps: FPS,
  base: sceneBaseColor(s, p.render.background),
  media: new Map((p.layerMedia ?? []).map((m) => [m.id, m])),
  signatures: new Map([[photo.path, '100|1']]),
  colors: new Map(),
  tag: '',
  cache: 'C:/cache'
})
const plansOf = (p: Project): (BgPlan | undefined)[] => resolved(p).scenes.map((s) => planBackground(s, ctxOf(p, s)))
const photoRule = (more: Partial<BackgroundRule> = {}): BackgroundRule => ({ pick: 'single', options: [{ kind: 'media', sourceId: 'p1' }], ...more })
const red: BackgroundRule = colorLayer('#aa2222')

test('a project without layers (or with default layer fields) resolves and plans exactly as before', () => {
  const plain = withRule(scenes(), photoRule())
  const dressed = withRule(scenes(), photoRule({ layers: [], opacity: 1, blend: 'normal', enabled: true } as unknown as BackgroundRule))
  // The file reader repairs the default fields away.
  const a = dressed.arrangement
  const fixed = normalizeBackgrounds(dressed.render, a)
  assert.equal(fixed.render.effects?.background?.value?.layers, undefined)
  assert.equal(fixed.render.effects?.background?.value?.opacity, undefined)
  const clean = { ...dressed, render: fixed.render }
  const r = resolved(plain)
  assert.ok(r.scenes.every((s) => s.bg && !s.bgLayers))
  assert.deepEqual(resolved(clean).scenes.map((s) => s.bg), r.scenes.map((s) => s.bg))
  const keys = plansOf(plain).map((x) => x!.key)
  assert.deepEqual(plansOf(clean).map((x) => x!.key), keys)
  // A single colour stays on the colour path (no background segment).
  const colour = withRule(scenes(), red)
  assert.ok(resolved(colour).scenes.every((s) => !s.bgLayers && singleColorBackground(s)))
  assert.ok(plansOf(colour).every((x) => x === undefined))
})

test('layers resolve bottom first, each with its own picks; a see-through single layer is composited', () => {
  const p = withRule(scenes(), photoRule({ layers: [patchLayer(red, { opacity: 0.4 }), patchLayer(colorLayer('#2222aa'), { opacity: 0.5, blend: 'screen' })] }))
  const s = resolved(p).scenes[0]
  assert.equal(s.bgLayers?.length, 3)
  assert.deepEqual(s.bgLayers!.map((l) => [l.opacity, l.blend]), [[1, 'normal'], [0.4, 'normal'], [0.5, 'screen']])
  assert.equal(s.bg, s.bgLayers![0].items)
  assert.ok(!singleColorBackground(s))
  // Hidden layers and layers at opacity 0 draw nothing; one plain layer left is the old background.
  const hidden = withRule(scenes(), photoRule({ layers: [patchLayer(red, { enabled: false }), patchLayer(colorLayer('#2222aa'), { opacity: 0 })] }))
  assert.ok(resolved(hidden).scenes.every((x) => !x.bgLayers))
  // The lowest layer off: the next one is the picture.
  const lower = withRule(scenes(), photoRule({ enabled: false, layers: [red] }))
  assert.equal(resolved(lower).scenes[0].bg?.[0].source?.kind, 'color')
  // A lone colour at 40% still needs a picture: it is laid over the base colour.
  const faint = withRule(scenes(), patchLayer(red, { opacity: 0.4 }))
  const fs = resolved(faint).scenes[0]
  assert.equal(fs.bgLayers?.length, 1)
  assert.ok(plansOf(faint).every((x) => x?.pieces.length === 1 && x.pieces[0].comp?.layers.length === 1))
  // Later picks of a set in an upper layer are saved under their own scope key.
  const set = withRule(scenes(), photoRule({ layers: [{ pick: 'cycle', options: [{ kind: 'color', color: '#111111' }, { kind: 'color', color: '#222222' }] }] }))
  const made = resolveEffects(set.arrangement, set.render, set.seed).made
  assert.ok(made.some((m) => m.scope === 'background@project~1'))
})

test('stacked layers: a composite piece keyed by its layers, opacity and blend; the lone layer keeps its key', () => {
  const base = withRule(scenes(), photoRule())
  const baseKey = plansOf(base)[0]!.key
  const two = (more: Partial<BackgroundRule>): Project => withRule(scenes(), photoRule({ layers: [{ ...red, ...more }] }))
  const plan = plansOf(two({ opacity: 0.4 }))[0]!
  const comp = plan.pieces[0]
  assert.equal(plan.pieces.length, 1)
  assert.equal(comp.comp?.layers.length, 2)
  assert.equal(comp.comp!.layers[0].plan.key, baseKey)
  assert.equal(plan.frames, 4 * FPS)
  assert.notEqual(plan.key, baseKey)
  const key = plan.key
  assert.equal(plansOf(two({ opacity: 0.4 }))[0]!.key, key)
  assert.notEqual(plansOf(two({ opacity: 0.5 }))[0]!.key, key)
  assert.notEqual(plansOf(two({ opacity: 0.4, blend: 'multiply' }))[0]!.key, key)
  // The same 8-bit alpha is the same picture.
  assert.equal(plansOf(two({ opacity: 0.4 + 0.0001 }))[0]!.key, key)
  // Pieces to make: the layers' pieces first, the composite last.
  const todo = bgPiecesToMake([plan], () => false)
  assert.equal(todo[todo.length - 1], comp)
  assert.ok(todo.length >= 3)
  // Cached composite: its layers are not made again.
  assert.deepEqual(bgPiecesToMake([plan], (x) => x.key === comp.key), [])
  // The composite's graph reads the base colour (translucent bottom layer) and each layer file.
  const job = bgPieceJob(comp, W, H, FPS)
  assert.ok(job.inputs.includes(comp.comp!.layers[1].plan.file))
  assert.match(job.graph, /blend=all_mode=normal:all_opacity=0\.400000/)
})

// FFmpeg lays layers as the preview's canvas and `blendChannel` say.
const FFMPEG = ffmpegPath as unknown as string
const hex = (c: number[]): string => '0x' + c.map((v) => v.toString(16).padStart(2, '0')).join('')
const clamp = (v: number): number => Math.max(0, Math.min(255, v))
/** The blend of top `t` over under `u` before opacity, per FFmpeg's blend filter. */
const modes: Record<string, (u: number, t: number) => number> = {
  normal: (_u, t) => t,
  multiply: (u, t) => (u * t) / 255,
  screen: (u, t) => 255 - ((255 - u) * (255 - t)) / 255,
  add: (u, t) => clamp(u + t),
  overlay: (u, t) => (u < 128 ? (2 * u * t) / 255 : 255 - (2 * (255 - u) * (255 - t)) / 255)
}

test('FFmpeg composites two layers as the shared opacity maths says (within 3/255)', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-bgl-'))
  try {
    const A = [32, 64, 96]
    const B = [224, 192, 160]
    const file = (name: string, c: number[]): string => {
      const f = path.join(dir, name)
      const r = spawnSync(FFMPEG, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${hex(c)}:s=64x64:r=30`, '-frames:v', '3', '-c:v', 'rawvideo', '-pix_fmt', 'yuv420p', f], { maxBuffer: 1 << 24 })
      assert.equal(r.status, 0, r.stderr?.toString())
      return f
    }
    const fa = file('a.nut', A)
    const fb = file('b.nut', B)
    const plan = (f: string): BgPlan => ({ key: f, file: f, frames: 3, pieces: [] })
    const piece = { color: '#000000', count: 3 } as BgPiece
    for (const [mode, op] of [['normal', 0.4], ['normal', 0.75], ['multiply', 0.6], ['screen', 0.5], ['add', 0.5], ['overlay', 0.8]] as const) {
      const job = stackJob(piece, [{ plan: plan(fa), opacity: 1, blend: 'normal' }, { plan: plan(fb), opacity: op, blend: mode }], 64, 64, 30)
      const r = spawnSync(FFMPEG, ['-v', 'error', ...job.inputs, '-filter_complex', job.graph.replace(/\[v\]$/, ',format=rgb24[v]'), '-map', '[v]', '-frames:v', '1', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 })
      assert.equal(r.status, 0, r.stderr?.toString())
      const got = Array.from(r.stdout.subarray((32 * 64 + 32) * 3, (32 * 64 + 32) * 3 + 3))
      // Expected: the blended colour laid over the under colour at the 8-bit alpha (what the panels do).
      const want = A.map((u, i) => blendChannel(clamp(modes[mode](u, B[i])), u, op))
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(got[i] - want[i]) <= 3, `${mode} ${op}: got ${got} want ${want}`)
    }
    // A translucent bottom layer is laid over the base colour.
    const job = stackJob({ color: '#102030', count: 3 } as BgPiece, [{ plan: plan(fb), opacity: 0.5, blend: 'normal' }], 64, 64, 30)
    const r = spawnSync(FFMPEG, ['-v', 'error', ...job.inputs, '-filter_complex', job.graph.replace(/\[v\]$/, ',format=rgb24[v]'), '-map', '[v]', '-frames:v', '1', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 })
    assert.equal(r.status, 0, r.stderr?.toString())
    const got = Array.from(r.stdout.subarray(0, 3))
    const want = [0x10, 0x20, 0x30].map((u, i) => blendChannel(B[i], u, 0.5))
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(got[i] - want[i]) <= 3, `base: got ${got} want ${want}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('preview and export agree: the canvas alpha is the 8-bit alpha, layer by layer', () => {
  // The preview draws each layer with globalAlpha = shownAlpha(opacity) in source-over: a·top + (1 − a)·under.
  for (const op of [0, 0.1, 0.25, 0.4, 0.5, 0.66, 0.9, 1]) {
    for (const [u, t] of [[0, 255], [255, 0], [32, 224], [100, 101]]) {
      const canvas = shownAlpha(op) * t + (1 - shownAlpha(op)) * u
      assert.ok(Math.abs(canvas - blendChannel(t, u, op)) <= 0.5 + 1e-9, `${op} ${u} ${t}`)
    }
  }
  // Three layers: laid one after another, each rounded like the export's per-step 8-bit blend.
  const under = 40
  const step = (u: number, t: number, o: number): number => blendChannel(t, u, o)
  const exp = step(step(under, 200, 0.5), 90, 0.25)
  const canvas = shownAlpha(0.25) * 90 + (1 - shownAlpha(0.25)) * (shownAlpha(0.5) * 200 + (1 - shownAlpha(0.5)) * under)
  assert.ok(Math.abs(canvas - exp) <= 1)
  assert.equal(alpha8(0.4), 102)
})

test('layer list edits: add, remove, move, patch keep defaults out and the list well formed', () => {
  const list = [photoRule(), red]
  const s = fromList(list)
  assert.equal(s.mode, 'override')
  assert.equal(s.value?.layers?.length, 1)
  assert.deepEqual(layerList(s), list)
  assert.deepEqual(fromList([]), { mode: 'off' })
  assert.equal(fromList([photoRule()]).value?.layers, undefined)
  const added = addLayerTo(list, patchLayer(colorLayer('#00ff00'), { opacity: 0.3 }), 1)
  assert.equal(added.length, 3)
  assert.equal(added[1].opacity, 0.3)
  assert.deepEqual(removeLayerFrom(added, 1), list)
  assert.deepEqual(moveLayerIn(added, 1, 2).map((l) => l.opacity), [undefined, undefined, 0.3])
  const p = patchLayer(added[1], { opacity: 1, blend: 'normal', enabled: true })
  assert.ok(!('opacity' in p) && !('blend' in p) && !('enabled' in p))
  assert.equal(patchLayer(red, { enabled: false }).enabled, false)
  // Junk layers are repaired away by the file reader.
  const dirty = withRule(scenes(), { ...photoRule(), layers: [null, 7, { ...red, opacity: 'x', blend: 'nope' }] } as unknown as BackgroundRule)
  const fixed = normalizeBackgrounds(dirty.render, dirty.arrangement).render.effects?.background?.value
  assert.deepEqual(fixed?.layers, [red])
})
