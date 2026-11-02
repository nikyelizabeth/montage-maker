import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as store from '../src/renderer/src/store/project'
import { startStretch, stretchDrag } from '../src/renderer/src/store/scenes'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement, Layer, Scene, TextScript } from '../src/shared/montage/model'
import { insertScene } from '../src/shared/montage/scenes'
import { continueLane, planStretch, stretchScene, type StretchOptions } from '../src/shared/montage/stretch'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'

const FPS = 30
const near = (x: number, y: number, msg?: string): void => assert.ok(Math.abs(x - y) < 1e-6, `${msg ?? ''} ${x} ≠ ${y}`)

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

/** 4-second scenes of two panels (automatic layouts), 2 s photos. */
function scenes(n = 24, over: Partial<RenderSettings> = {}): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, resolution: '1920x1080' as const, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 }, ...over }
  const r = { media: media(n), audio: [], render, panels: normalizePanels([], render.layout), seed: 4242 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

const text = (id: string, start: number, extra: Partial<TextScript> = {}): TextScript =>
  ({ id, name: id, kind: 'title', target: 'frame', start, x: 0, y: 0, w: 1, h: 1, blocks: [{ id: 'b1', text: 'x' }, { id: 'b2', text: 'y' }], perBlock: 1, gap: 0, style: {}, ...extra }) as unknown as TextScript
const layer = (id: string, start: number, duration: number, scene?: string): Layer => ({ id, name: id, target: 'frame', start, duration, x: 0, y: 0, w: 1, h: 1, shape: { type: 'rect' } as never, ...(scene ? { scene } : {}) })

const opts = (p: Project, a: Arrangement, o: Partial<StretchOptions> = {}): StretchOptions => ({ fps: FPS, plan: planStretch(p, a), uneven: 'hold', ...o })
const laneEnd = (s: Scene, i: number): number => s.panels[i].clips.reduce((t, c) => t + c.duration, 0)
const clipsOf = (s: Scene): string => JSON.stringify(s.panels.map((p) => p.clips.map((c) => [c.sourceId, c.duration, c.hold])))

test('ripple: later scenes, montage texts and overlays move; scene-bound items keep their times; music stays', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  assert.ok(a.scenes.length >= 4)
  const [s1, s2] = a.scenes
  a.texts = [text('T5', 5), text('Tin', 1), text('Tscene', 0.5, { scene: s1.id, span: 3.5 }), text('Tfree', 0, { scene: s1.id, span: 1 })]
  a.layers = [layer('L6', 6, 1), layer('Lscene', 1, 3, s1.id), layer('Lnext', 0.5, 1, s2.id)]
  a.music = [{ id: 'mu', sourceId: 'a1', in: 0, duration: 20 }] as never
  const s2start = s2.start
  const total = a.duration
  assert.ok(stretchScene(a, s1.id, 6, opts(p, p.arrangement)))
  const t1 = a.scenes[0]
  near(t1.duration, 6)
  assert.equal(t1.fixed, true)
  near(a.scenes[1].start, s2start + 2, 'next scene moves')
  near(a.duration, total + 2)
  const T = new Map(a.texts!.map((t) => [t.id, t]))
  near(T.get('T5')!.start, 7, 'montage text after the edge moves')
  near(T.get('Tin')!.start, 1, 'montage text before the edge stays')
  near(T.get('Tscene')!.span!, 5.5, 'anchored to the scene end')
  near(T.get('Tfree')!.span!, 1, 'not anchored: keeps its time')
  const L = new Map(a.layers!.map((l) => [l.id, l]))
  near(L.get('L6')!.start, 8)
  near(L.get('Lscene')!.duration, 5, 'scene overlay ending at the end follows it')
  near(L.get('Lnext')!.start, 0.5, 'scene-bound overlays of later scenes move with their scene')
  near((a.music![0] as { duration: number }).duration, 20)
  // Each panel now covers the scene with new media the scene didn't show.
  const used = new Set(p.arrangement.scenes[0].panels.flatMap((x) => x.clips.map((c) => c.sourceId)))
  for (let i = 0; i < 2; i++) {
    near(laneEnd(t1, i), t1.panels[i].offset + 6)
    const added = t1.panels[i].clips.slice(p.arrangement.scenes[0].panels[i].clips.length)
    assert.ok(added.length, 'clips added')
    for (const c of added) assert.ok(!used.has(c.sourceId), 'draws media the scene did not show')
  }
  const fresh = t1.panels.flatMap((x) => x.clips.slice(2).map((c) => c.sourceId))
  assert.equal(new Set(fresh).size, fresh.length, 'the two panels take different new items')
})

test('shrinking keeps the clips; stretching back shows them again without adding any', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  const id = a.scenes[0].id
  const before = clipsOf(a.scenes[0])
  assert.ok(stretchScene(a, id, 2.5, opts(p, a)))
  near(a.scenes[0].duration, 2.5)
  assert.equal(clipsOf(a.scenes[0]), before, 'nothing deleted')
  assert.ok(stretchScene(a, id, 4, opts(p, a)))
  assert.equal(clipsOf(a.scenes[0]), before, 'revealed, nothing new')
  near(a.duration, p.arrangement.duration)
  // Below one frame: one frame.
  assert.ok(stretchScene(a, id, 0, opts(p, a)))
  near(a.scenes[0].duration, 1 / FPS)
})

test('a growing drag only adds clips (the continuation is computed once from the drag start)', () => {
  const p = scenes()
  const plan = planStretch(p, p.arrangement)
  const at = (d: number): Scene => {
    const a = structuredClone(p.arrangement)
    stretchScene(a, a.scenes[0].id, d, { fps: FPS, plan })
    return a.scenes[0]
  }
  const s5 = at(5)
  const s9 = at(9)
  for (let i = 0; i < 2; i++) {
    const a5 = s5.panels[i].clips.map((c) => c.sourceId)
    const a9 = s9.panels[i].clips.map((c) => c.sourceId)
    assert.deepEqual(a9.slice(0, a5.length), a5, 'prefix kept')
    assert.deepEqual(s9.panels[i].clips.slice(0, a5.length - 1).map((c) => c.id), s5.panels[i].clips.slice(0, a5.length - 1).map((c) => c.id))
  }
  // Fixed layouts continue the panel's own list (same assignment and shuffle as the generator).
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: FPS, layout: 2 as const, photoDuration: 2 }
  const r = { media: media(6).map((m) => ({ ...m, durationOverride: null })), audio: [], render, panels: normalizePanels([], 2), seed: 7 }
  const one = generateArrangement(r)
  const s = one.scenes[0]
  const next = continueLane(r, s, s.panels[0], r.seed, new Set(), 6)
  assert.deepEqual(next.map((n) => n.item.id), ['m0', 'm2', 'm4'], 'panel 1 takes its own items again, in its order')
  assert.deepEqual(continueLane(r, s, s.panels[0], r.seed, new Set(), 2).map((n) => n.item.id), ['m0'])
})

test('roll: the next scene gives up or takes the time; its content stays put on the timeline', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  const [s1, s2, s3] = a.scenes
  a.texts = [text('T5', 5)]
  const s3start = s3.start
  const total = a.duration
  const lane0 = s2.panels.map((x) => x.offset)
  assert.ok(stretchScene(a, s1.id, 5, opts(p, a, { roll: true })))
  near(a.scenes[0].duration, 5)
  near(a.scenes[1].duration, 3)
  near(a.scenes[1].start, 5)
  near(a.scenes[2].start, s3start, 'nothing after the next scene moves')
  near(a.duration, total)
  near(a.texts![0].start, 5, 'montage texts stay')
  a.scenes[1].panels.forEach((x, i) => near(x.offset, lane0[i] + 1, 'starts later in its lanes'))
  assert.equal(a.scenes[1].fixed, true)
  // Past the next scene's length − 1 frame: held there.
  assert.ok(stretchScene(a, s1.id, 20, opts(p, a, { roll: true })))
  near(a.scenes[1].duration, 1 / FPS)
  near(a.duration, total)
  // Rolling back the other way: the next scene grows; it has no lane before 0, so its panels get more.
  const b = structuredClone(p.arrangement)
  assert.ok(stretchScene(b, s1.id, 3, opts(p, b, { roll: true })))
  near(b.scenes[1].duration, 5)
  // Its offsets go 1 s earlier, clamped at 0 (so content at offset 0 starts 1 s earlier on the timeline).
  b.scenes[1].panels.forEach((x, i) => near(x.offset, Math.max(0, lane0[i] - 1), 'offset clamped at 0'))
  for (let i = 0; i < 2; i++) assert.ok(laneEnd(b.scenes[1], i) >= b.scenes[1].panels[i].offset + 5 - 1e-6)
  // Roll at the last scene ripples.
  const c = structuredClone(p.arrangement)
  const last = c.scenes[c.scenes.length - 1]
  assert.ok(stretchScene(c, last.id, last.duration + 1, opts(p, c, { roll: true })))
  near(c.duration, p.arrangement.duration + 1)
})

test('when a scene gets longer: repeat, hold, show background; inserted scenes use the montage policy', () => {
  const p = scenes()
  const grow = (o: Partial<StretchOptions>): Scene => {
    const a = structuredClone(p.arrangement)
    stretchScene(a, a.scenes[0].id, 7, opts(p, a, o))
    return a.scenes[0]
  }
  const orig = p.arrangement.scenes[0].panels[0].clips
  const loop = grow({ fill: 'loop' }).panels[0]
  assert.deepEqual(loop.clips.slice(orig.length).map((c) => c.sourceId), [orig[0].sourceId, orig[1].sourceId].slice(0, loop.clips.length - orig.length))
  near(laneEnd(grow({ fill: 'loop' }), 0), 7)
  const hold = grow({ fill: 'hold' }).panels[0]
  assert.equal(hold.clips.length, orig.length)
  near(hold.clips[hold.clips.length - 1].hold, 3)
  const black = grow({ fill: 'black' })
  assert.equal(clipsOf(black), clipsOf({ ...black, panels: p.arrangement.scenes[0].panels }))
  // An inserted scene with a clip: no sources of its own, so the montage's uneven policy (hold here).
  const a = structuredClone(p.arrangement)
  const ins = insertScene(a, 0, { duration: 2, color: '#000000', panels: { kind: 'grid', cols: 1, rows: 1 } }, FPS)
  ins.panels[0].clips = [{ id: 'x', sourceId: 'm0', start: 0, duration: 2, hold: 0, filter: 'none' }]
  assert.ok(stretchScene(a, ins.id, 3, opts(p, a, { uneven: 'hold' })))
  assert.equal(a.scenes[0].panels[0].clips.length, 1)
  near(a.scenes[0].panels[0].clips[0].hold, 1)
})

test('locked scenes refuse; a single title filling an inserted scene follows it', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  const card = insertScene(a, 1, { duration: 2, color: '#000000' }, FPS)
  a.texts = [{ ...text('Tc', 0, { scene: card.id }), blocks: [{ id: 'b', text: 'Hi' }], perBlock: 2 }]
  assert.ok(stretchScene(a, card.id, 3, opts(p, a)))
  near(a.texts![0].perBlock, 3)
  a.scenes[1].card!.owner = { by: 'app', entitlement: 'free', lock: ['edit'] }
  const before = JSON.stringify(a)
  assert.equal(stretchScene(a, a.scenes[1].id, 5, opts(p, a)), false)
  assert.equal(stretchScene(a, a.scenes[0].id, 5, opts(p, a, { roll: true })), false, 'roll into a locked scene')
  assert.equal(JSON.stringify(a), before)
})

test('one drag is one undo step that re-applies to the drag-start arrangement', () => {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, fps: FPS, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 } })
  store.load({ ...p, media: media(24) }, 'C:/p.montage.json')
  store.edit('seed', (d) => void (d.media = media(24) as never))
  const before = store.getState().project
  const id = before.arrangement.scenes[0].id
  const s = startStretch('d1')
  for (const d of [5, 7, 3, 6]) assert.ok(stretchDrag(s, id, d, false))
  const after = store.getState().project.arrangement
  near(after.scenes[0].duration, 6)
  const direct = structuredClone(before.arrangement)
  stretchScene(direct, id, 6, { fps: FPS, plan: planStretch(before, before.arrangement), uneven: before.render.unevenMode })
  assert.equal(JSON.stringify(after), JSON.stringify(direct), 'same as one stretch from the start')
  assert.equal(store.getState().undoLabel, 'Stretch scene')
  store.undo()
  assert.deepEqual(store.getState().project, before)
  const r = startStretch('d2')
  assert.ok(stretchDrag(r, id, 5, true))
  assert.equal(store.getState().undoLabel, 'Roll scenes')
})
