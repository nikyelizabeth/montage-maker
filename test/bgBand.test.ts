import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { BackgroundRule } from '../src/shared/montage/background'
import { backgroundBand, bandBlockAt, bgRulePicks, draggableBoundary, moveBoundary } from '../src/shared/montage/bgBand'
import { reshuffle, resolveEffects, storePicks } from '../src/shared/montage/effects'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'

const FPS = 30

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

function project(over: Partial<RenderSettings> = {}, n = 24): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, ...over }
  const r = { media: media(n), audio: [], render, panels: normalizePanels([], render.layout), seed: 4242 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

/** Several 4-second scenes of two panels. */
const scenes = (n = 30): Project =>
  project({ autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 } }, n)

const withBg = (p: Project, rule: BackgroundRule | null): Project => ({
  ...p,
  render: { ...p.render, effects: { ...(p.render.effects ?? {}), background: rule ? { mode: 'override', value: rule } : { mode: 'off' } } }
})

const resolved = (p: Project): Arrangement => resolveEffects(p.arrangement, p.render, p.seed).arrangement
const band = (p: Project, a = resolved(p)): ReturnType<typeof backgroundBand> => backgroundBand(a, p.render, p.panels, new Map(p.media.map((m) => [m.id, m])))
const colours = ['#110000', '#002200', '#000033'].map((color) => ({ kind: 'color' as const, color }))

test('band: one block per resolved item; scenes without a background show "none" at the scope deciding it', () => {
  const p = withBg(scenes(), { pick: 'cycle', options: colours })
  const a = resolved(p)
  const b = band(p, a)
  assert.equal(b.blocks.length, a.scenes.length)
  assert.deepEqual(b.blocks.slice(0, 3).map((x) => [x.scope, x.unit, (x.source as { color: string }).color]), [
    ['project', a.scenes[0].id, '#110000'],
    ['project', a.scenes[1].id, '#002200'],
    ['project', a.scenes[2].id, '#000033']
  ])
  // Blocks are end to end and found by frame.
  for (let i = 1; i < b.blocks.length; i++) assert.equal(b.blocks[i].f0, b.blocks[i - 1].f1)
  assert.equal(bandBlockAt(b.blocks, b.blocks[1].f0)?.unit, a.scenes[1].id)
  assert.equal(bandBlockAt(b.blocks, b.blocks[1].f0 - 1)?.unit, a.scenes[0].id)

  // A scene switched Off on its own: "none", selecting that scene's setting; the montage Off: "none" at the montage.
  const raw = structuredClone(p.arrangement)
  raw.scenes[1].effects = { background: { mode: 'off' } }
  const off = backgroundBand(resolveEffects(raw, p.render, p.seed).arrangement, p.render, p.panels, new Map())
  assert.deepEqual([off.blocks[1].source, off.blocks[1].scope], [null, raw.scenes[1].id])
  const none = band(withBg(scenes(), null))
  assert.ok(none.blocks.every((x) => x.source === null && x.scope === 'project'))
  assert.deepEqual(none.covered, [])
})

test('band: transitions between items and ranges the panels hide', () => {
  // One full-frame panel of 16:9 photos (cover) over a picture background: the whole montage is covered.
  const p = withBg(project({}, 4), {
    pick: 'cycle',
    options: [{ kind: 'media', sourceId: 'bg1' }, ...colours],
    unit: 'interval',
    interval: 2,
    transition: { pick: 'single', options: [{ kind: 'dissolve', duration: 0.5 }] }
  })
  const b = band(p)
  assert.ok(b.blocks.length >= 3)
  assert.ok(b.joins.length >= 1)
  assert.equal(b.joins[0].at, b.blocks[1].f0)
  assert.ok(b.joins[0].from < b.joins[0].at && b.joins[0].to > b.joins[0].at)
  const total = b.blocks[b.blocks.length - 1].f1
  assert.deepEqual(b.covered, [[0, total]])
})

test('interval boundaries: only starts of later intervals drag; moves are clamped like the resolver', () => {
  const rule: BackgroundRule = { pick: 'cycle', options: colours, unit: 'interval', interval: 3 }
  const p = withBg(scenes(), rule)
  const b = band(p)
  // 4 s scenes, 3 s intervals: i0 [0,90) i1 [90,120) | i1 [120,180) i2 [180,240) ...
  assert.deepEqual(b.blocks.slice(0, 4).map((x) => [x.unit, x.f0]), [
    ['i0', 0],
    ['i1', 90],
    ['i1', 120],
    ['i2', 180]
  ])
  assert.deepEqual(b.blocks.slice(0, 4).map((x) => draggableBoundary(x, rule)), [false, true, false, true])
  assert.equal(draggableBoundary(b.blocks[1], { ...rule, unit: 'scene' }), false)

  const moved = moveBoundary(rule, 'i1', 90, 100, FPS)!
  assert.equal(moved.overrides?.i1?.shift, 10 / FPS)
  assert.equal(band(withBg(p, moved)).blocks[1].f0, 100)
  // Moving again from the new place adds up; far moves stop under half an interval (44 frames).
  assert.equal(moveBoundary(moved, 'i1', 100, 80, FPS)!.overrides?.i1?.shift, -10 / FPS)
  assert.equal(moveBoundary(rule, 'i1', 90, 400, FPS)!.overrides?.i1?.shift, 44 / FPS)
  // Back to where it was: the item's change is removed again.
  assert.equal(moveBoundary(moved, 'i1', 100, 90, FPS)!.overrides, undefined)
  // Other changes of the item stay.
  const skipped: BackgroundRule = { ...rule, overrides: { i1: { skip: true } } }
  assert.deepEqual(moveBoundary(skipped, 'i1', 90, 95, FPS)!.overrides, { i1: { skip: true, shift: 5 / FPS } })
  assert.equal(moveBoundary(rule, 'i0', 0, 10, FPS), null)
  assert.equal(moveBoundary(rule, 'scene-1', 0, 10, FPS), null)
})

test('which rules can be reshuffled', () => {
  assert.equal(bgRulePicks(undefined), false)
  assert.equal(bgRulePicks({ pick: 'single', options: colours }), false)
  assert.equal(bgRulePicks({ pick: 'random', options: colours }), true)
  assert.equal(bgRulePicks({ pick: 'single', options: colours, filter: { pick: 'random', options: [[{ name: 'sepia' }], [{ name: 'bwContrast' }]] } }), true)
})

test('reshuffling background items picks again for those items only', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ kind: 'color' as const, color: `#0000${i.toString(16).padStart(2, '0')}` }))
  const p = withBg(scenes(), { pick: 'random', options: many })
  p.render.effects = { ...p.render.effects, filter: { mode: 'override', value: { pick: 'random', options: [[{ name: 'sepia' }], [{ name: 'bwContrast' }], [{ name: 'colorBoost' }]] } } }
  const a = structuredClone(p.arrangement)
  const first = resolveEffects(a, p.render, p.seed)
  storePicks(a, first.made, first.stale)
  const target = a.scenes[3].id
  for (let salt = 1; salt < 6; salt++) {
    const r = reshuffle(a, p.render, p.seed, { kind: 'background', units: [target] }, salt)
    assert.ok(r.made.length > 0)
    assert.ok(r.made.every((m) => m.unit === target && m.scope.startsWith('background')), JSON.stringify(r.made))
  }
})

test('band rows: one row per drawn layer; a hidden lower layer leaves its row empty and the upper one keeps its own row', () => {
  const base: BackgroundRule = { pick: 'single', options: [{ kind: 'color', color: '#112233' }], layers: [{ pick: 'single', options: [{ kind: 'color', color: '#445566' }], opacity: 0.4 }] }
  const two = band(withBg(scenes(8), base))
  assert.equal(two.rows.length, 2)
  assert.equal(two.rows[0].blocks.length, two.rows[1].blocks.length)
  assert.ok(two.rows[1].blocks.every((x) => x.layer === 1))
  assert.ok(two.rows[0].blocks.every((x) => x.layer === 0))
  const hidden = band(withBg(scenes(8), { ...base, enabled: false }))
  assert.equal(hidden.rows[0]?.blocks.length ?? 0, 0)
  assert.ok(hidden.rows[1].blocks.length > 0)
})
