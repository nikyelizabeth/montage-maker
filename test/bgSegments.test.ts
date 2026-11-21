import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BLEND_MODES, layerBlend, layerOpacity, sceneBaseColor, showsThrough, type BackgroundRule } from '../src/shared/montage/background'
import { normalizeProject } from '../src/shared/montage/migrate'
import { alpha8, shownAlpha } from '../src/shared/montage/panelOpacity'
import { COMPOSITE } from '../src/shared/montage/blendOps'
import { resolveEffects, type Scoped } from '../src/shared/montage/effects'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement, Scene } from '../src/shared/montage/model'
import { insertCard } from '../src/shared/montage/text'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'
import { bgOverlayLayers, bgPieceJob, bgPiecesToMake, FF_BLEND, planBackground, slicePadAt, stackJob, type BgContext, type BgPlan } from '../src/main/bgSegments'
import { framedGraph, onSliceGraph, sliceGraph, sliceInput } from '../src/main/graphs'

const FPS = 30
const W = 1920
const H = 1080

function media(n: number): MediaItem[] {
  return Array.from({ length: n }, (_, i) => ({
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
}

const photo: MediaItem = { ...media(1)[0], id: 'p1', path: 'C:/bg/photo.jpg', name: 'photo', width: 1000, height: 1000 }
const video: MediaItem = { ...media(1)[0], id: 'v1', path: 'C:/bg/clip.mp4', name: 'clip', kind: 'video', naturalDuration: 5, width: 1280, height: 720 }
const gif: MediaItem = { ...media(1)[0], id: 'g1', path: 'C:/bg/loop.gif', name: 'loop', kind: 'gif', naturalDuration: 2, width: 400, height: 400 }

/** Several 4-second scenes of two panels. */
function scenes(n = 12, over: Partial<RenderSettings> = {}): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: `${W}x${H}` as const, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 }, ...over }
  const r = { media: media(n), audio: [], render, panels: normalizePanels([], render.layout), seed: 4242 }
  return { version: 4, ...r, arrangement: generateArrangement(r), layerMedia: [photo, video, gif] }
}

const withBg = (p: Project, rule: BackgroundRule | null, mode: Scoped<BackgroundRule>['mode'] = 'override'): Project => ({
  ...p,
  render: { ...p.render, effects: { ...(p.render.effects ?? {}), background: rule ? { mode, value: rule } : { mode } } }
})

const resolved = (p: Project): Arrangement => resolveEffects(p.arrangement, p.render, p.seed).arrangement

function plans(p: Project, over: Partial<BgContext> = {}): (BgPlan | undefined)[] {
  const a = resolved(p)
  return a.scenes.map((s) =>
    planBackground(s, {
      W,
      H,
      fps: FPS,
      base: sceneBaseColor(s, p.render.background),
      media: new Map((p.layerMedia ?? []).map((m) => [m.id, m])),
      signatures: new Map([[photo.path, '100|1'], [video.path, '200|2'], [gif.path, '300|3']]),
      colors: new Map(),
      tag: '',
      cache: 'C:/cache',
      ...over
    })
  )
}

const single = (sourceId: string, more: Partial<BackgroundRule> = {}): BackgroundRule => ({ pick: 'single', options: [{ kind: 'media', sourceId }], ...more })

test('colour backgrounds and title cards make no background segment, so scenes keep their keys and graphs', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  insertCard(a, 0, 2, '#102030', FPS)
  insertCard(a, 3, 1, '#ffffff', FPS)
  const q = { ...p, arrangement: a }
  const cases = [
    q,
    withBg(q, null, 'off'),
    withBg(q, { pick: 'single', options: [{ kind: 'color', color: '#336699' }] }),
    // A set whose picks change per scene is still one colour inside each scene.
    withBg(q, { pick: 'cycle', options: [{ kind: 'color', color: '#111111' }, { kind: 'color', color: '#222222' }] })
  ]
  for (const c of cases) assert.ok(plans(c).every((x) => x === undefined))
  // A colour that changes inside a scene does need one (made of colour pieces).
  const changing = plans(withBg(q, { pick: 'cycle', options: [{ kind: 'color', color: '#111111' }, { kind: 'color', color: '#222222' }], unit: 'interval', interval: 2 }))
  const made = changing.filter((x): x is BgPlan => !!x)
  assert.ok(made.length > 0)
  for (const pl of made) assert.ok(pl.pieces.every((pc) => pc.media === null))
})

test('a photo background: one piece of exactly the scene, keyed by what changes its picture', () => {
  const p = withBg(scenes(), single('p1'))
  const list = plans(p)
  assert.ok(list.every((x) => x && x.pieces.length === 1 && x.frames === 4 * FPS && x.pieces[0].count === x.frames && x.file === x.pieces[0].file))
  // Every scene shows the same still: one cached segment for all of them.
  assert.equal(new Set(list.map((x) => x!.key)).size, 1)
  const key = list[0]!.key
  const keyOf = (rule: BackgroundRule, over: Partial<BgContext> = {}): string => plans(withBg(scenes(), rule), over)[0]!.key
  assert.equal(keyOf(single('p1')), key)
  assert.notEqual(keyOf(single('p1', { focusX: 0.2 })), key)
  assert.notEqual(keyOf(single('p1', { fit: 'fit' })), key)
  assert.notEqual(keyOf(single('p1', { fit: 'blur' })), key)
  assert.notEqual(keyOf(single('p1', { filter: { pick: 'single', options: [[{ name: 'sepia' }]] } })), key)
  assert.notEqual(keyOf(single('p1'), { signatures: new Map([[photo.path, 'changed']]) }), key)
  assert.notEqual(keyOf(single('p1'), { tag: 'nvenc' }), key)
  // Focus only matters when the picture is cropped; the end rule only for moving media.
  assert.equal(keyOf(single('p1', { fit: 'fit', focusX: 0.2 })), keyOf(single('p1', { fit: 'fit' })))
  assert.equal(keyOf(single('p1', { end: 'freeze' })), key)
  // The graph: a still read once, cover-cropped to the frame, held for the scene.
  const pc = list[0]!.pieces[0]
  const job = bgPieceJob(pc, W, H, FPS)
  assert.deepEqual(job.inputs, ['-framerate', '30', '-i', photo.path])
  assert.match(job.graph, /^\[0:v\]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080/)
  assert.match(job.graph, /tpad=stop=-1:stop_mode=clone,trim=end_frame=120,format=yuv420p\[v\]$/)
  // Fit pads with the scene's base colour.
  const fit = plans(withBg(scenes(12, { background: '#123456' }), single('p1', { fit: 'fit' })))[0]!.pieces[0]
  assert.match(bgPieceJob(fit, W, H, FPS).graph, /pad=1920:1080:\(ow-iw\)\/2:\(oh-ih\)\/2:color=0x123456/)
  // Photos the app must decode are piped in.
  assert.deepEqual(bgPieceJob(pc, W, H, FPS, { pipeImage: true }).inputs.slice(-2), ['-i', 'pipe:0'])
})

test('a missing or unknown background file shows the base colour', () => {
  const p = withBg(scenes(12, { background: '#202020' }), single('p1'))
  const gone = { ...p, layerMedia: [{ ...photo, missing: true }] }
  const pc = plans(gone)[0]!.pieces[0]
  assert.equal(pc.media, null)
  assert.equal(pc.color, '#202020')
  assert.match(bgPieceJob(pc, W, H, FPS).inputs.join(' '), /color=c=0x202020:s=1920x1080:r=30/)
  assert.equal(plans(withBg(scenes(), single('nope')))[0]!.pieces[0].media, null)
})

test('video backgrounds continue across scenes: loop, trim and freeze at the source end', () => {
  // A 5 s video behind 4 s scenes: scene 1 starts at 4 s, scene 2 at 8 s.
  const job = (end: BackgroundRule['end'], scene: number) => {
    const pc = plans(withBg(scenes(), single('v1', { end, fit: 'fill' })))[scene]!.pieces[0]
    return { pc, job: bgPieceJob(pc, W, H, FPS) }
  }
  const s0 = job('loop', 0)
  assert.equal(s0.pc.start, 0)
  assert.deepEqual(s0.job.inputs, ['-stream_loop', '-1', '-i', video.path])
  const s1 = job('loop', 1)
  assert.equal(s1.pc.start, 4)
  // From 4 s to the end (1 s), then the whole file looping.
  assert.deepEqual(s1.job.inputs, ['-ss', '4', '-i', video.path, '-stream_loop', '-1', '-i', video.path])
  assert.match(s1.job.graph, /\[0:v\]setpts=PTS-STARTPTS,fps=30,trim=end_frame=30\[s0\];\[1:v\]setpts=PTS-STARTPTS,fps=30\[s1\];\[s0\]\[s1\]concat=n=2:v=1:a=0\[src\];\[src\]scale=/)
  // Scene 2 loops from 8 % 5 = 3 s.
  assert.deepEqual(job('loop', 2).job.inputs.slice(0, 2), ['-ss', '3'])
  // Trim: 1 s of picture, then the base colour; past the end only the colour.
  const t1 = job('trim', 1).job
  assert.match(t1.graph, /trim=end_frame=30,tpad=stop=-1:stop_mode=add:color=black,trim=end_frame=120/)
  assert.match(job('trim', 2).job.inputs.join(' '), /^-f lavfi -i color=c=black/)
  // Freeze: plays to the end and holds; past the end its last picture.
  assert.match(job('freeze', 1).job.graph, /tpad=stop=-1:stop_mode=clone,trim=end_frame=120/)
  const f2 = job('freeze', 2).job
  assert.deepEqual(f2.inputs, ['-ss', '4', '-i', video.path])
  assert.match(f2.graph, /reverse,trim=end_frame=1/)
  // Each scene's piece differs (its source time), so changing one scene leaves the others cached.
  const keys = plans(withBg(scenes(), single('v1'))).map((x) => x!.key)
  assert.equal(new Set(keys).size, keys.length)
  // GIFs aren't seeked: decoded from the start and cut.
  const g = plans(withBg(scenes(), single('g1')))[0]!.pieces[0]
  const gj = bgPieceJob(plans(withBg(scenes(), single('g1')))[1]!.pieces[0], W, H, FPS)
  assert.equal(g.start, 0)
  assert.deepEqual(gj.inputs, ['-ignore_loop', '0', '-i', gif.path])
  // 4 s into a 2 s loop: back at its start.
  assert.doesNotMatch(gj.graph, /trim=start_frame/)
})

test('background sets with transitions: pieces add up to the scene; transitions mix two handles', () => {
  const rule: BackgroundRule = {
    pick: 'cycle',
    options: [{ kind: 'color', color: '#ff0000' }, { kind: 'media', sourceId: 'v1' }],
    unit: 'interval',
    interval: 2,
    transition: { pick: 'single', options: [{ kind: 'dissolve', duration: 0.5 }] }
  }
  const list = plans(withBg(scenes(), rule))
  const first = list[0]!
  // Two 2 s items in a 4 s scene: body, transition (15 frames: 7 before, 8 after), body.
  assert.deepEqual(first.pieces.map((pc) => [pc.join ? 'join' : pc.media ? 'media' : 'color', pc.from, pc.count]), [
    ['color', 0, 53],
    ['join', 53, 15],
    ['media', 68, 52]
  ])
  for (const pl of list) assert.equal(pl!.pieces.reduce((n, pc) => n + pc.count, 0), pl!.frames)
  const join = first.pieces[1].join!
  assert.equal(join.a.media, null)
  assert.equal(join.a.count, 15)
  // The incoming video waits on its first picture until its item starts.
  assert.equal(join.b.lead, 7)
  assert.equal(join.b.start, 0)
  const jj = bgPieceJob(first.pieces[1], W, H, FPS)
  assert.deepEqual(jj.inputs, ['-i', join.a.file, '-i', join.b.file])
  assert.match(jj.graph, /blend=all_expr/)
  // Several pieces: one joined file, keyed by its pieces.
  assert.notEqual(first.file, first.pieces[0].file)
  // Handles are made only while their transition isn't cached, and before it.
  const todo = bgPiecesToMake([first], () => false)
  assert.equal(todo.length, 5)
  assert.ok(todo.slice(0, 4).every((pc) => !pc.join) && !!todo[4].join)
  assert.equal(bgPiecesToMake([first], (pc) => !!pc.join).length, 2)
})

test('overlay presets on a background run on the montage clock', () => {
  const rule = single('p1', { overlay: { pick: 'single', options: [[{ preset: { kind: 'hearts' }, opacity: 0.5 }]] } })
  const pc = plans(withBg(scenes(), rule))[1]!.pieces[0]
  assert.equal(pc.item.overlays.length, 1)
  const layers = bgOverlayLayers(pc, W, H, FPS)
  assert.deepEqual([layers[0].f0, layers[0].f1, layers[0].box], [120, 240, { x: 0, y: 0, w: W, h: H }])
  assert.equal(layers[0].layer.opacity, 0.5)
  const job = bgPieceJob(pc, W, H, FPS, { overlays: { inputs: ['-i', 'preset.mov'], graph: (i, o, base) => `${i}[${base}:v]overlay${o}` } })
  assert.deepEqual(job.inputs.slice(-2), ['-i', 'preset.mov'])
  assert.match(job.graph, /\[bgp\]setpts=PTS-STARTPTS\+120\/\(30\*TB\)\[bgq\];\[bgq\]\[1:v\]overlay\[bgo\];\[bgo\]setpts=PTS-STARTPTS,format=yuv420p\[v\]$/)
  // Where the piece is matters with presets (their loop), not without.
  const keys = plans(withBg(scenes(), rule)).map((x) => x!.key)
  assert.equal(new Set(keys).size, keys.length)
})

test('show-through: which scenes show their background in bars and gaps', () => {
  const p = scenes()
  const scene = (q: Project, i = 0): Scene => resolved(q).scenes[i]
  // The base colour (no rule): nothing to show through.
  assert.equal(showsThrough(scene(p), p.render.effects?.background), false)
  const media = withBg(p, single('v1'))
  assert.equal(showsThrough(scene(media), media.render.effects?.background), true)
  const off = withBg(p, single('v1', { showThrough: false }))
  assert.equal(showsThrough(scene(off), off.render.effects?.background), false)
  // A scene's own rule decides for that scene.
  const own = structuredClone(off)
  own.arrangement.scenes[1].effects = { background: { mode: 'override', value: single('p1') } }
  assert.equal(showsThrough(scene(own, 1), own.render.effects?.background), true)
  assert.equal(showsThrough(scene(own, 0), own.render.effects?.background), false)
})

test('show-through: clip segments take their bars from their slice of the scene background', () => {
  const bg = plans(withBg(scenes(), single('v1')))[0]!
  const rect = { x: 960, y: 0 }
  // Inside the scene (120 frames): the slice from that scene frame; wholly before the offset or after the end, none.
  assert.deepEqual(slicePadAt(bg, rect, '', 30, 60), { file: bg.file, key: bg.key, x: 960, y: 0, from: 30, flip: '' })
  assert.equal(slicePadAt(bg, rect, '', -60, 60), undefined)
  assert.equal(slicePadAt(bg, rect, '', 120, 30), undefined)
  assert.equal(slicePadAt(bg, rect, '', -10, 20)?.from, -10)
  // Seeked to the frame (half a frame early), read only as long as needed.
  const pad = slicePadAt(bg, rect, ',hflip', 45, 60)!
  assert.deepEqual(sliceInput(pad, 60, FPS), ['-ss', (44.5 / 30).toFixed(6), '-t', (61 / 30).toFixed(6), '-i', bg.file])
  assert.deepEqual(sliceInput({ ...pad, from: 0 }, 60, FPS).slice(0, 2), ['-t', (61 / 30).toFixed(6)])
  // Cropped to the panel exactly, flipped like the lane (the composite flips it back), exactly `count` frames.
  const g = sliceGraph(pad, 1, 960, 1080, 60, FPS)
  assert.match(g, /^\[1:v\]setpts=PTS-STARTPTS,crop=960:1080:960:0:exact=1,hflip,setsar=1,tpad=stop=-1:stop_mode=clone,trim=end_frame=60,/)
  // Frames before the scene repeat its first frame.
  assert.match(sliceGraph({ ...pad, from: -10 }, 1, 960, 1080, 60, FPS), /setsar=1,tpad=start=10:start_mode=clone,tpad=stop=-1/)
  // The fitted picture is laid centred on the slice, as `pad` centres it; no colour padding.
  const clip = { item: { ...video, width: 1000, height: 1000 }, start: 0, duration: 2, hold: 0, filter: 'none' as const }
  const look = { cw: 960, ch: 1080, fit: 'contain' as const, focusX: 0.5, focusY: 0.5, letterbox: 'color' as const, background: '#000000' }
  const padded = framedGraph(clip, look, () => '', false)
  const bare = framedGraph(clip, look, () => '', false, true)
  assert.ok(padded.startsWith(bare) && /,pad=960:1080/.test(padded) && !/pad=/.test(bare))
  const full = onSliceGraph(`${bare},setsar=1`, g, FPS)
  assert.match(full, /\[fg\];\[1:v\].*\[bs\];\[bs\]\[fg\]overlay=x='floor\(\(W-w\)\/4\)\*2':y='floor\(\(H-h\)\/4\)\*2':eof_action=repeat,format=yuv420p\[v\]$/)
  // Both sides on one frame grid, so they pair frame by frame.
  assert.equal(full.match(/settb=AVTB,setpts=N\/\(30\*TB\)/g)?.length, 2)
  // Blurred bars are untouched by `unpadded` (blur wins over show-through).
  const blur = { ...look, letterbox: 'blur' as const }
  assert.equal(framedGraph(clip, blur, () => '', false, true), framedGraph(clip, blur, () => '', false))
})

// ---- stacked layers (planStack / stackJob) ----

const redLayer = (more: Partial<BackgroundRule> = {}): BackgroundRule => ({ pick: 'single', options: [{ kind: 'color', color: '#aa2222' }], ...more })
const ctxFor = (p: Project, s: Scene): BgContext => ({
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
/** The first scene of a project with the given background rule, as the export plans it. */
const sceneOf = (rule: BackgroundRule): { p: Project; s: Scene } => {
  const p = withBg(scenes(), rule)
  return { p, s: resolved(p).scenes[0] }
}
const planWith = (p: Project, s: Scene, bgLayers: Scene['bgLayers']): BgPlan | undefined => planBackground({ ...s, bgLayers }, ctxFor(p, s))

test('planStack: a lone opaque normal layer is the old single background (same key); anything else is a composite', () => {
  const { p, s } = sceneOf(single('p1'))
  const old = planBackground(s, ctxFor(p, s))!
  assert.ok(s.bg && !s.bgLayers)
  const lone = planWith(p, s, [{ items: s.bg!, opacity: 1, blend: 'normal' }])!
  assert.equal(lone.key, old.key)
  assert.equal(lone.pieces[0].comp, undefined)
  // Opacity that rounds to 255/255 is still opaque.
  assert.equal(planWith(p, s, [{ items: s.bg!, opacity: 0.9999, blend: 'normal' }])!.key, old.key)
  for (const l of [{ opacity: 0.5, blend: 'normal' as const }, { opacity: 1, blend: 'screen' as const }]) {
    const pl: BgPlan = planWith(p, s, [{ items: s.bg!, ...l }])!
    assert.notEqual(pl.key, old.key)
    assert.equal(pl.pieces.length, 1)
    assert.equal(pl.pieces[0].comp?.layers.length, 1)
  }
})

test('planStack: layers that do not cover the scene are left out; none left means no segment', () => {
  const { p, s } = sceneOf(single('p1'))
  const old = planBackground(s, ctxFor(p, s))!
  const good = { items: s.bg!, opacity: 1, blend: 'normal' as const }
  // An empty (uncovered) layer on top or at the bottom is ignored: what is left is the lone opaque layer.
  assert.equal(planWith(p, s, [good, { items: [], opacity: 1, blend: 'normal' }])!.key, old.key)
  assert.equal(planWith(p, s, [{ items: [], opacity: 1, blend: 'normal' }, good])!.key, old.key)
  assert.equal(planWith(p, s, [{ items: [], opacity: 1, blend: 'normal' }]), undefined)
  // A rule switched off never reaches the planner.
  const off = sceneOf(single('p1', { layers: [redLayer({ enabled: false })] }))
  assert.ok(!off.s.bgLayers)
})

test('planStack: eight layers stack, a ninth is not drawn, and each layer is its own plan', () => {
  const layer = (i: number): BackgroundRule => redLayer({ opacity: 0.5, options: [{ kind: 'color', color: `#1${i}0000` }] })
  const eight = sceneOf(single('p1', { layers: Array.from({ length: 7 }, (_, i) => layer(i)) }))
  assert.equal(eight.s.bgLayers?.length, 8)
  const pl = planBackground(eight.s, ctxFor(eight.p, eight.s))!
  assert.equal(pl.pieces.length, 1)
  assert.equal(pl.pieces[0].comp?.layers.length, 8)
  assert.equal(new Set(pl.pieces[0].comp!.layers.map((l) => l.plan.key)).size, 8)
  const nine = sceneOf(single('p1', { layers: Array.from({ length: 8 }, (_, i) => layer(i)) }))
  assert.equal(nine.s.bgLayers?.length, 8)
})

test('stackJob: an opaque normal bottom layer is the starting picture; a translucent or blended one starts from the base colour', () => {
  const { p, s } = sceneOf(single('p1', { layers: [redLayer({ opacity: 0.5 })] }))
  const comp = planBackground(s, ctxFor(p, s))!.pieces[0]
  const [bottom, top] = comp.comp!.layers
  const solid = stackJob(comp, [{ ...bottom, opacity: 1, blend: 'normal' }, { ...top, opacity: 0.5, blend: 'normal' }], W, H, FPS)
  assert.deepEqual(solid.inputs, ['-i', bottom.plan.file, '-i', top.plan.file])
  assert.equal(solid.graph.match(/blend=/g)?.length, 1)
  assert.match(solid.graph, /\[c1\]trim=end_frame=\d+,fps=30,format=yuv420p\[v\]$/)
  const soft = stackJob(comp, [{ ...bottom, opacity: 0.5, blend: 'normal' }, { ...top, opacity: 0.5, blend: 'normal' }], W, H, FPS)
  assert.deepEqual(soft.inputs.slice(0, 2), ['-f', 'lavfi'])
  assert.match(soft.inputs[3], new RegExp(`^color=c=.*:s=${W}x${H}:r=${FPS}$`))
  assert.equal(soft.graph.match(/blend=/g)?.length, 2)
  const blended = stackJob(comp, [{ ...bottom, opacity: 1, blend: 'multiply' }], W, H, FPS)
  assert.equal(blended.inputs[0], '-f')
  assert.match(blended.graph, /\[c0\]\[t0\]blend=all_mode=multiply:all_opacity=1\.000000/)
})

test('bgPiecesToMake orders layer pieces, then transitions, then the composite', () => {
  const rule: BackgroundRule = {
    pick: 'cycle',
    options: [{ kind: 'color', color: '#ff0000' }, { kind: 'media', sourceId: 'v1' }],
    unit: 'interval',
    interval: 2,
    transition: { pick: 'single', options: [{ kind: 'dissolve', duration: 0.5 }] }
  }
  // Layer 0 has a transition inside it; a see-through red layer lies over it.
  const { p, s } = sceneOf(rule)
  const red = sceneOf(redLayer()).s.bg!
  const plan = planWith(p, s, [{ items: s.bg!, opacity: 1, blend: 'normal' }, { items: red, opacity: 0.5, blend: 'normal' }])!
  const comp = plan.pieces[0]
  assert.ok(comp.comp)
  const todo = bgPiecesToMake([plan], () => false)
  const rank = (x: (typeof todo)[number]): number => (x.comp ? 2 : x.join ? 1 : 0)
  assert.equal(todo[todo.length - 1], comp)
  assert.deepEqual(todo.map(rank), [...todo.map(rank)].sort((a, b) => a - b))
  assert.ok(todo.some((x) => x.join) && todo.filter((x) => rank(x) === 0).length >= 3, JSON.stringify(todo.map(rank)) + ' ' + comp.comp!.layers.map((l) => l.plan.pieces.length))
  assert.equal(new Set(todo.map((x) => x.key)).size, todo.length)
  assert.deepEqual(bgPiecesToMake([plan], (x) => x.key === comp.key), [])
})

test('preview and export agree: blend modes map one to one, and the 8-bit alpha is the same number', () => {
  assert.deepEqual(Object.keys(COMPOSITE).sort(), [...BLEND_MODES].sort())
  assert.deepEqual(Object.keys(FF_BLEND).sort(), [...BLEND_MODES].sort())
  const expected: Record<string, [string, string]> = {
    normal: ['source-over', 'normal'],
    screen: ['screen', 'screen'],
    multiply: ['multiply', 'multiply'],
    overlay: ['overlay', 'overlay'],
    add: ['lighter', 'addition'],
    darken: ['darken', 'darken'],
    lighten: ['lighten', 'lighten'],
    softLight: ['soft-light', 'softlight'],
    hardLight: ['hard-light', 'hardlight'],
    difference: ['difference', 'difference'],
    exclusion: ['exclusion', 'exclusion'],
    colorDodge: ['color-dodge', 'dodge'],
    colorBurn: ['color-burn', 'burn']
  }
  for (const m of BLEND_MODES) assert.deepEqual([COMPOSITE[m], FF_BLEND[m]], expected[m], m)
  for (const o of [0, 0.004, 0.1, 0.25, 0.4, 0.5, 0.666, 0.999, 1, -1, 2, 0.5 + 1 / 512]) {
    assert.equal(alpha8(o) / 255, shownAlpha(o))
    assert.ok(alpha8(o) >= 0 && alpha8(o) <= 255 && Number.isInteger(alpha8(o)))
  }
})

test('files from before layers, and hand-edited ones, load into a drawable background', () => {
  const base = scenes()
  const oldFile = { version: 4, media: base.media, audio: [], render: { ...base.render, effects: { background: { mode: 'override', value: single('p1') } } }, panels: base.panels, seed: 1 }
  const fixed = normalizeProject(JSON.parse(JSON.stringify(oldFile)) as Parameters<typeof normalizeProject>[0])
  const v = fixed.render.effects?.background?.value
  assert.deepEqual(v, single('p1'))
  assert.equal(v?.layers, undefined)
  // Hand-edited: unknown blend, opacity NaN / 2 / negative, in the rule and in its layers.
  const edited = {
    ...oldFile,
    render: {
      ...oldFile.render,
      effects: {
        background: {
          mode: 'override',
          value: {
            ...single('p1'),
            blend: 'dissolve',
            opacity: Number.NaN,
            layers: [redLayer({ opacity: 2, blend: 'screen' }), redLayer({ opacity: -0.5 }), redLayer({ opacity: 'x' as unknown as number, blend: 42 as unknown as 'screen' }), 'junk']
          }
        }
      }
    }
  }
  const e = normalizeProject(JSON.parse(JSON.stringify(edited)) as Parameters<typeof normalizeProject>[0])
  const rule = e.render.effects!.background!.value!
  assert.equal(rule.blend, undefined)
  assert.equal(rule.opacity, undefined)
  assert.equal(rule.layers?.length, 3)
  assert.deepEqual(rule.layers!.map((l) => [layerOpacity(l), layerBlend(l)]), [[1, 'screen'], [0, 'normal'], [1, 'normal']])
  // The result plans and builds without NaN anywhere.
  const withMedia = { ...e, layerMedia: [photo] }
  const s = resolved(withMedia).scenes[0]
  const plan = planBackground(s, ctxFor(withMedia, s))
  assert.ok(plan)
  const job = bgPieceJob(plan.pieces[0], W, H, FPS)
  assert.ok(!/NaN|undefined/.test(job.graph + job.inputs.join(' ')))
})
