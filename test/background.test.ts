import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addExtraMedia,
  backgroundOnlyMedia,
  BG_INTERVAL,
  cardFallbackColor,
  bgCoversScene,
  bgFrameAt,
  bgJoins,
  bgSourceTime,
  bgVideoTime,
  coverage,
  extraMediaPaths,
  normalizeBackgroundRule,
  pausesWhenCovered,
  sceneBaseColor,
  usedExtraMedia,
  type BackgroundRule,
  type BgItem
} from '../src/shared/montage/background'
import { settleEdits } from '../src/shared/montage/edit'
import { reshuffle, resolveEffects, storePicks, usesPicks, type Scoped } from '../src/shared/montage/effects'
import { generateArrangement, withoutFiles } from '../src/shared/montage/generate'
import { newerFileReason, normalizeProject, PROJECT_VERSION } from '../src/shared/montage/migrate'
import type { Arrangement, Scene } from '../src/shared/montage/model'
import { insertCard } from '../src/shared/montage/text'
import { mixAt } from '../src/shared/montage/transitions'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'

const FPS = 30

function media(n: number, w = 1920, h = 1080): MediaItem[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    path: `C:/lib/${i}.jpg`,
    name: `${i}`,
    kind: 'image' as const,
    naturalDuration: null,
    width: w,
    height: h,
    durationOverride: 2,
    filter: 'inherit' as const,
    panels: []
  }))
}

const extra = (id: string): MediaItem => ({ ...media(1)[0], id, path: `C:/bg/${id}.mp4`, name: id, kind: 'video', naturalDuration: 5 })

function project(over: Partial<RenderSettings> = {}, n = 24, w = 1920, h = 1080): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, ...over }
  const r = { media: media(n, w, h), audio: [], render, panels: normalizePanels([], render.layout), seed: 4242 }
  return { version: 4, ...r, arrangement: generateArrangement(r) }
}

/** Several 4-second scenes. */
const scenes = (n = 30, over: Partial<RenderSettings> = {}): Project =>
  project({ autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4 }, ...over }, n)

const withBg = (p: Project, rule: BackgroundRule | null, mode: Scoped<BackgroundRule>['mode'] = 'override'): Project => ({
  ...p,
  render: { ...p.render, effects: { ...(p.render.effects ?? {}), background: rule ? { mode, value: rule } : { mode } } }
})

const resolved = (p: Project): Arrangement => resolveEffects(p.arrangement, p.render, p.seed).arrangement
const items = (a: Arrangement): BgItem[] => a.scenes.flatMap((s) => s.bg ?? [])
/** The colour the export padded and filled with before backgrounds existed. */
const oldColor = (s: Scene, base: string | undefined): string => {
  const c = s.card?.color ?? base
  return c && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '#000000'
}

test('existing projects: scene colours (and so segment and scene keys) stay as before', () => {
  for (const base of [undefined, '#000000', '#12AB34', 'bad']) {
    const p = scenes(30, base === undefined ? {} : { background: base })
    const a = structuredClone(p.arrangement)
    insertCard(a, 0, 2, '#102030', FPS)
    insertCard(a, a.scenes.length, 2, '#FFFFFF', FPS)
    insertCard(a, 2, 1, 'nope', FPS)
    const q = { ...p, arrangement: a }
    const r = resolved(q)
    assert.ok(r.scenes.length > 4)
    for (const s of r.scenes) {
      assert.equal(sceneBaseColor(s, q.render.background), oldColor(s, q.render.background))
      // Generated scenes on the base colour carry no items.
      if (!s.card) assert.equal(s.bg, undefined)
      else assert.deepEqual(s.bg?.map((i) => i.source), [{ kind: 'color', color: oldColor(s, q.render.background) }])
    }
    // Unresolved scenes keep the old rule too.
    for (const s of a.scenes) assert.equal(sceneBaseColor(s, q.render.background), oldColor(s, q.render.background))
    // A rule that's off, or a single colour equal to the base colour, changes nothing.
    for (const x of [withBg(q, null, 'off'), withBg(q, { pick: 'single', options: [{ kind: 'color', color: oldColor(r.scenes[1], q.render.background) }] })])
      for (const s of resolved(x).scenes) assert.equal(sceneBaseColor(s, q.render.background), oldColor(s, q.render.background))
  }
})

test('a colour background colours generated scenes; title cards keep their own colour', () => {
  const p = scenes()
  const a = structuredClone(p.arrangement)
  insertCard(a, 1, 2, '#102030', FPS)
  const q = withBg({ ...p, arrangement: a }, { pick: 'single', options: [{ kind: 'color', color: '#336699' }] })
  const r = resolved(q)
  for (const s of r.scenes) assert.equal(sceneBaseColor(s, q.render.background), s.card ? '#102030' : '#336699')
  // A card's own rule wins; Off on a card shows the base colour.
  const card = a.scenes[1]
  card.effects = { background: { mode: 'override', value: { pick: 'single', options: [{ kind: 'color', color: '#aa0000' }] } } }
  assert.equal(sceneBaseColor(resolved(q).scenes[1], '#000000'), '#aa0000')
  card.effects = { background: { mode: 'off' } }
  assert.equal(sceneBaseColor(resolved(q).scenes[1], '#000000'), '#000000')
  // Media backgrounds aren't a single colour: the scene keeps its old colour for padding.
  const m = withBg(p, { pick: 'single', options: [{ kind: 'media', sourceId: 'v1' }] })
  for (const s of resolved(m).scenes) assert.equal(sceneBaseColor(s, '#000000'), '#000000')
})

test('background sets: picks are saved, stable, and only picking fields make them stale', () => {
  const opts = [0, 1, 2, 3].map((i): { kind: 'color'; color: string } => ({ kind: 'color', color: `#0000${i}${i}` }))
  const rule: BackgroundRule = { pick: 'random', options: opts, noRepeat: true }
  const p = withBg(scenes(), rule)
  const a = structuredClone(p.arrangement)
  const r1 = resolveEffects(a, p.render, p.seed)
  assert.ok(r1.made.some((m) => m.scope === 'background@project'))
  assert.ok(usesPicks(p))
  const picked = items(r1.arrangement).map((i) => (i.source as { color: string }).color)
  // No repeats between neighbouring scenes.
  for (let i = 1; i < picked.length; i++) assert.notEqual(picked[i], picked[i - 1])
  storePicks(a, r1.made, r1.stale)
  const again = resolveEffects(a, p.render, p.seed)
  assert.equal(again.made.length, 0)
  assert.deepEqual(items(again.arrangement).map((i) => (i.source as { color: string }).color), picked)
  // Settings that don't pick (fit, sound, show-through, nested rules, overrides) never reshuffle.
  const edited: BackgroundRule = {
    ...rule,
    fit: 'fit',
    sound: true,
    showThrough: false,
    filter: { pick: 'single', options: [[{ name: 'bwContrast' }]] },
    overrides: { zzz: { skip: true } }
  }
  const r2 = resolveEffects(a, withBg(p, edited).render, p.seed)
  assert.equal(r2.stale.length, 0)
  assert.deepEqual(items(r2.arrangement).map((i) => (i.source as { color: string }).color), picked)
  assert.ok(items(r2.arrangement).every((i) => i.look.length === 1 && i.look[0].name === 'bwContrast' && i.fit === 'fit'))
  // Changing the options does.
  const r3 = resolveEffects(a, withBg(p, { ...rule, options: opts.slice(0, 3) }).render, p.seed)
  assert.deepEqual(r3.stale, ['background@project'])
  // A later batch video picks on its own and saves nothing.
  const b = resolveEffects(a, p.render, p.seed, { batch: 1 })
  assert.equal(b.made.length, 0)
  // Reshuffling the whole montage picks again.
  const sh = reshuffle(a, p.render, p.seed, { kind: 'project' }, 9)
  assert.ok(sh.made.some((m) => m.scope === 'background@project'))
})

test('cycles continue across scenes that inherit; a scene override has its own track', () => {
  const opts = ['#000011', '#000022', '#000033'].map((color) => ({ kind: 'color' as const, color }))
  const p = withBg(scenes(), { pick: 'cycle', options: opts })
  const a = structuredClone(p.arrangement)
  a.scenes[2].effects = { background: { mode: 'override', value: { pick: 'single', options: [{ kind: 'color', color: '#ffffff' }] } } }
  const r = resolveEffects(a, p.render, p.seed).arrangement
  const colours = r.scenes.map((s) => sceneBaseColor(s, '#000000'))
  assert.deepEqual(colours.slice(0, 5), ['#000011', '#000022', '#ffffff', '#000033', '#000011'])
})

test('interval units count montage time and continue across scene cuts', () => {
  const p = withBg(scenes(), { pick: 'single', options: [{ kind: 'media', sourceId: 'v1' }], unit: 'interval', interval: 3, in: 1 })
  const r = resolved(p)
  const list = items(r)
  // 4 s scenes, 3 s intervals: scene 0 = i0 [0,90) i1 [90,120); scene 1 = i1 [120,180) i2 [180,240) ...
  assert.deepEqual(list.slice(0, 4).map((i) => [i.unit, i.f0, i.f1, i.u0]), [
    ['i0', 0, 90, 0],
    ['i1', 90, 120, 90],
    ['i1', 120, 180, 90],
    ['i2', 180, 240, 180]
  ])
  // The video continues: source time at the cut = in + time since the item started.
  assert.equal(list[2].inPoint, 1 + 1)
  // A shifted boundary (less than half an interval) moves only that boundary.
  const q = withBg(p, { pick: 'single', options: [{ kind: 'media', sourceId: 'v1' }], unit: 'interval', interval: 3, overrides: { i1: { shift: 0.5 } } })
  assert.deepEqual(items(resolved(q)).slice(0, 2).map((i) => [i.unit, i.f0, i.f1]), [
    ['i0', 0, 105],
    ['i1', 105, 120]
  ])
  const far = withBg(p, { pick: 'single', options: [{ kind: 'media', sourceId: 'v1' }], unit: 'interval', interval: 3, overrides: { i1: { shift: 10 } } })
  // Clamped to under half an interval (44 frames): i1 starts in the second scene.
  assert.deepEqual(items(resolved(far)).slice(0, 3).map((i) => [i.unit, i.f0, i.f1]), [
    ['i0', 0, 120],
    ['i0', 120, 134],
    ['i1', 134, 180]
  ])
  // Without a length the interval is BG_INTERVAL (4 s), the value the card shows (B11).
  assert.equal(BG_INTERVAL, 4)
  const unset = withBg(p, { pick: 'single', options: [{ kind: 'media', sourceId: 'v1' }], unit: 'interval' })
  assert.deepEqual(items(resolved(unset)).slice(0, 2).map((i) => [i.unit, i.f0, i.f1]), [
    ['i0', 0, 120],
    ['i1', 120, 240]
  ])
})

test('clip units: one item per clip change, short ones merged, ids follow the clip', () => {
  const p = withBg(project({}, 6), { pick: 'cycle', options: [{ kind: 'color', color: '#010101' }, { kind: 'color', color: '#020202' }], unit: 'clip', minLength: 1 })
  const a = structuredClone(p.arrangement)
  const lane = a.scenes[0].panels[0].clips
  assert.ok(lane.length >= 3)
  // Make the second clip short (0.5 s): the third clip's boundary comes too soon and merges into the second's item.
  lane[1].duration = 0.5
  settleEdits(a, FPS)
  const r = resolveEffects(a, p.render, p.seed).arrangement
  const list = r.scenes[0].bg!
  assert.equal(list[0].unit, `c:${lane[0].id}`)
  assert.equal(list[1].unit, `c:${lane[1].id}`)
  assert.ok(!list.some((i) => i.unit === `c:${lane[2].id}`))
  if (lane[3]) assert.equal(list[2].f0, Math.round(lane[3].start * FPS))
  for (const i of list) assert.ok(i.f1 - i.f0 >= FPS || i === list[list.length - 1])
})

test('item overrides: skip, own source, own filter', () => {
  const p = withBg(scenes(), {
    pick: 'single',
    options: [{ kind: 'color', color: '#111111' }],
    overrides: {}
  })
  const a = structuredClone(p.arrangement)
  const [s0, s1, s2] = a.scenes
  const rule = p.render.effects!.background!.value!
  rule.overrides = { [s0.id]: { skip: true }, [s1.id]: { source: { kind: 'media', sourceId: 'v9' } }, [s2.id]: { filter: [{ name: 'sepia' }] } }
  const r = resolveEffects(a, p.render, p.seed).arrangement
  assert.equal(r.scenes[0].bg![0].source, null)
  assert.deepEqual(r.scenes[1].bg![0].source, { kind: 'media', sourceId: 'v9' })
  assert.deepEqual(r.scenes[2].bg![0].look, [{ name: 'sepia' }])
})

test('normalization: bad values repaired, orphan overrides dropped, rules kept for 1.2-safe v4 files', () => {
  const p = scenes()
  const a = p.arrangement
  const fixed = normalizeBackgroundRule(
    {
      pick: 'weird',
      options: [{ kind: 'color', color: '#00ff00' }, { kind: 'media', sourceId: 'v1' }, { kind: 'gif' }, null],
      interval: 0,
      fit: 'stretch',
      overrides: { [a.scenes[0].id]: { skip: true }, gone: { skip: true }, i3: { shift: 1 }, 'c:nope': { skip: true } }
    },
    a,
    FPS,
    '#123456'
  )!
  assert.equal(fixed.pick, 'single')
  assert.deepEqual(fixed.options, [
    { kind: 'color', color: '#00ff00' },
    { kind: 'media', sourceId: 'v1' },
    { kind: 'color', color: '#123456' },
    { kind: 'color', color: '#123456' }
  ])
  assert.equal(fixed.fit, undefined)
  assert.ok(Math.abs(fixed.interval! - 4) < 1e-9)
  assert.deepEqual(Object.keys(fixed.overrides!).sort(), [a.scenes[0].id, 'i3'].sort())
  // Through normalizeProject, without mutating the input.
  const raw = withBg(p, { pick: 'single', options: [], overrides: { gone: { skip: true } } })
  const before = JSON.stringify(raw)
  const n = normalizeProject(JSON.parse(before) as Project)
  assert.equal(n.render.effects?.background?.value?.overrides, undefined)
  assert.equal(JSON.stringify(raw), before)
  const frozen = structuredClone(raw)
  deepFreeze(frozen)
  assert.doesNotThrow(() => normalizeProject(frozen))
  // The arrangement, title cards' new fields and fixed scenes survive a reopen.
  const b = structuredClone(p.arrangement)
  const card = insertCard(b, 0, 2, '#102030', FPS)
  card.card!.template = 'intro'
  card.card!.owner = { by: 'app', entitlement: 'free', lock: ['remove'] }
  b.scenes[1].fixed = true
  const re = normalizeProject(JSON.parse(JSON.stringify({ ...p, arrangement: b })) as Project)
  assert.deepEqual(re.arrangement.scenes[0].card, card.card)
  assert.equal(re.arrangement.scenes[1].fixed, true)
})

function deepFreeze(o: unknown): void {
  if (!o || typeof o !== 'object') return
  Object.freeze(o)
  for (const v of Object.values(o)) deepFreeze(v)
}

test('newer files: kept as read, never saved over', () => {
  const p = scenes()
  assert.equal(newerFileReason(p), null)
  assert.equal(newerFileReason(null), null)
  assert.match(newerFileReason({ ...p, version: PROJECT_VERSION + 1 })!, /newer version/)
  assert.match(newerFileReason({ ...p, requires: ['holograms'] })!, /holograms/)
  const edited = structuredClone(p.arrangement)
  edited.edited = true
  edited.scenes[0].duration = 1.5
  const opened = normalizeProject(JSON.parse(JSON.stringify({ ...p, version: 5, arrangement: edited, requires: ['holograms'] })) as Project)
  // The arrangement isn't regenerated (1.2 would have replaced it) and `requires` is kept.
  assert.equal(opened.arrangement.scenes[0].duration, 1.5)
  assert.deepEqual(opened.requires, ['holograms'])
  assert.equal(normalizeProject(JSON.parse(JSON.stringify(p)) as Project).requires, undefined)
})

test('stretched scenes keep their length when clips are edited', () => {
  const p = project({}, 6)
  const a = structuredClone(p.arrangement)
  assert.equal(a.scenes.length, 1)
  a.scenes[0].duration = 30
  a.scenes[0].fixed = true
  settleEdits(a, FPS)
  assert.equal(a.scenes[0].duration, 30)
  delete a.scenes[0].fixed
  settleEdits(a, FPS)
  assert.notEqual(a.scenes[0].duration, 30)
})

test('extra media used by backgrounds are kept, checked and left out like other files', () => {
  const p0 = withBg(scenes(), { pick: 'random', options: [{ kind: 'media', sourceId: 'bg1' }, { kind: 'color', color: '#000000' }] })
  const a = structuredClone(p0.arrangement)
  a.layers = [{ id: 'l1', name: 'o', sourceId: 'ov1', target: 'frame', start: 0, duration: 2 } as never, { id: 'l2', name: 'h', sourceId: 'ov2', hidden: true, target: 'frame', start: 0, duration: 2 } as never]
  a.scenes[1].effects = { background: { mode: 'off', value: { pick: 'single', options: [{ kind: 'media', sourceId: 'bg2' }], overrides: { x: { source: { kind: 'media', sourceId: 'bg3' } } } } } }
  const p: Project = { ...p0, arrangement: a, layerMedia: ['ov1', 'ov2', 'bg1', 'bg2', 'bg3', 'unused'].map(extra) }
  assert.deepEqual([...usedExtraMedia(p)].sort(), ['bg1', 'bg2', 'bg3', 'ov1', 'ov2'])
  // Render inputs (missing-file checks, estimate signatures): shown overlays and every background file.
  assert.deepEqual(extraMediaPaths(p).sort(), ['C:/bg/bg1.mp4', 'C:/bg/bg2.mp4', 'C:/bg/bg3.mp4', 'C:/bg/ov1.mp4'])
  assert.deepEqual([...backgroundOnlyMedia(p)].sort(), ['bg1', 'bg2', 'bg3'])
  // Leaving files out: a background file goes (its items show the base colour); overlay files stay as before.
  const out = withoutFiles(p, new Set(['C:/bg/bg1.mp4', 'C:/bg/ov1.mp4']))
  assert.deepEqual(out.layerMedia!.map((m) => m.id), ['ov1', 'ov2', 'bg2', 'bg3', 'unused'])
})

test('editing overlays keeps the files backgrounds use', async () => {
  const store = await import('../src/renderer/src/store/project')
  const { editLayers } = await import('../src/renderer/src/store/layers')
  const p0 = withBg(scenes(), { pick: 'single', options: [{ kind: 'media', sourceId: 'bg1' }] })
  const a = structuredClone(p0.arrangement)
  a.layers = [{ id: 'l1', name: 'o', sourceId: 'ov1', target: 'frame', start: 0, duration: 2 } as never]
  store.load({ ...p0, arrangement: a, layerMedia: ['ov1', 'bg1', 'unused'].map(extra) }, null)
  editLayers('Remove overlay', () => [])
  assert.deepEqual(store.getState().project.layerMedia?.map((m) => m.id), ['bg1'])
})

test('coverage: frames where the panels hide the background', () => {
  const ctx = (p: Project, showThrough = true) => ({ render: p.render, panels: p.panels, media: new Map(p.media.map((m) => [m.id, m])), showThrough })
  // One full-frame panel, pictures of the output's shape: covered while clips play.
  const p = project({}, 6)
  const s = p.arrangement.scenes[0]
  const total = Math.round(s.duration * FPS)
  assert.deepEqual(coverage(s, ctx(p)), [[0, total]])
  // Square pictures fitted into a wide panel leave bars: covered only when bars don't show the background.
  const sq = project({ fitMode: 'contain' }, 6, 1000, 1000)
  assert.deepEqual(coverage(sq.arrangement.scenes[0], ctx(sq)), [])
  assert.deepEqual(coverage(sq.arrangement.scenes[0], ctx(sq, false)), [[0, total]])
  assert.deepEqual(coverage(sq.arrangement.scenes[0], ctx({ ...sq, render: { ...sq.render, letterbox: 'blur' } })), [[0, total]])
  const cover = project({ fitMode: 'cover' }, 6, 1000, 1000)
  assert.deepEqual(coverage(cover.arrangement.scenes[0], ctx(cover)), [[0, total]])
  // A gutter leaves gaps.
  const g = scenes(30, { gutter: 2 })
  assert.deepEqual(coverage(g.arrangement.scenes[0], ctx(g)), [])
  // A lane edited shorter than its scene: covered until it ends.
  const a = structuredClone(p.arrangement)
  a.scenes[0].fixed = true
  a.scenes[0].duration += 2
  settleEdits(a, FPS)
  assert.deepEqual(coverage(a.scenes[0], ctx(p)), [[0, total]])
  // A black filler isn't opaque.
  const b = structuredClone(p.arrangement)
  b.scenes[0].panels[0].clips[1].sourceId = null
  const c1 = b.scenes[0].panels[0].clips[1]
  assert.deepEqual(coverage(b.scenes[0], ctx(p)), [
    [0, Math.round(c1.start * FPS)],
    [Math.round((c1.start + c1.duration) * FPS), total]
  ])
})

test('source time of video backgrounds: loop, trim, freeze', () => {
  assert.equal(bgSourceTime({ inPoint: 1, end: 'loop' }, 6, 5), 2)
  assert.equal(bgSourceTime({ inPoint: 1, end: 'trim' }, 6, 5), null)
  assert.equal(bgSourceTime({ inPoint: 1, end: 'freeze' }, 6, 5), 5)
  assert.equal(bgSourceTime({ inPoint: 1, end: 'trim' }, 2, 5), 3)
  assert.equal(bgSourceTime({ inPoint: 0, end: 'loop' }, 2, null), 2)
})

test('preview drawing plan: items and transitions at a frame, as the export mixes them', () => {
  const rule: BackgroundRule = {
    pick: 'cycle',
    options: [
      { kind: 'media', sourceId: 'v1' },
      { kind: 'media', sourceId: 'v2' }
    ],
    unit: 'interval',
    interval: 2,
    transition: { pick: 'single', options: [{ kind: 'dissolve', duration: 0.4 }] }
  }
  const q = withBg(scenes(), rule)
  const s = resolved(q).scenes[0]
  const list = s.bg!
  assert.equal(list.length, 2)
  assert.ok(bgCoversScene(s, FPS))
  const joins = bgJoins(list, FPS)
  assert.equal(joins.length, 1)
  const j = joins[0]
  assert.equal(j.at, list[1].f0)
  // Outside the transition: one item; frames past the scene's items clamp to the nearest.
  assert.deepEqual(bgFrameAt(list, list[0].f0, FPS), { a: list[0] })
  assert.equal(bgFrameAt(list, j.at - j.before - 1, FPS)?.b, undefined)
  assert.equal(bgFrameAt(list, j.at + j.after, FPS)?.a, list[1])
  assert.equal(bgFrameAt(list, list[1].f1 + 50, FPS)?.a, list[1])
  // Inside it: both items, with the join's weights.
  for (const F of [j.at - j.before, j.at - 1, j.at, j.at + j.after - 1]) {
    const fr = bgFrameAt(list, F, FPS)!
    assert.equal(fr.a, list[0])
    assert.equal(fr.b, list[1])
    assert.deepEqual(fr.mix, mixAt(j, F - (j.at - j.before)))
  }
  // Items that don't reach the scene's end: no background picture (the export keeps the colour).
  assert.equal(bgCoversScene({ ...s, bg: [list[0]] }, FPS), false)
})

test('preview video time of background items: handles, loop, freeze, trim', () => {
  const it = { inPoint: 1, end: 'loop' as const, f0: 30 }
  // Before its start (incoming handle): its first picture, standing still.
  assert.deepEqual(bgVideoTime(it, 25, FPS, 5), { time: 1 + 0.5 / FPS - 0.0005, still: true })
  assert.deepEqual(bgVideoTime(it, 30, FPS, 5), { time: 1 + 0.5 / FPS - 0.0005, still: false })
  // Frame centres, wrapping at the file's end.
  const wrap = bgVideoTime(it, 30 + 4 * FPS + 3, FPS, 5)!
  assert.ok(Math.abs(wrap.time - (3.5 / FPS - 0.0005)) < 1e-9 && !wrap.still)
  // Freeze: the last picture, still.
  const fz = bgVideoTime({ ...it, end: 'freeze' }, 30 + 5 * FPS, FPS, 5)!
  assert.ok(fz.still && Math.abs(fz.time - (5 - 0.0005)) < 1e-9)
  // Trim: the base colour from the frame the export's piece stops playing (round((dur - in) * fps) frames).
  const trim = { ...it, end: 'trim' as const, inPoint: 1.21 }
  const play = Math.round((5 - 1.21) * FPS)
  assert.ok(bgVideoTime(trim, 30 + play - 1, FPS, 5))
  assert.equal(bgVideoTime(trim, 30 + play, FPS, 5), null)
})

test('pausing covered backgrounds: on by default, off with the option or while the sound plays', () => {
  const rule: BackgroundRule = { pick: 'single', options: [{ kind: 'media', sourceId: 'v1' }] }
  const at = (r: BackgroundRule): boolean => {
    const q = withBg(scenes(), r)
    return pausesWhenCovered(resolved(q).scenes[0], q.render.effects?.background)
  }
  assert.equal(at(rule), true)
  assert.equal(at({ ...rule, pauseCovered: false }), false)
  assert.equal(at({ ...rule, sound: true }), false)
  const p = scenes()
  assert.equal(pausesWhenCovered(resolved(p).scenes[0], p.render.effects?.background), false)
})

test('inserted scenes keep a fallback colour for builds without backgrounds; picked files join extra media once', () => {
  const colour: Scoped<BackgroundRule> = { mode: 'override', value: { pick: 'single', options: [{ kind: 'color', color: '#AA2200' }] } }
  assert.equal(cardFallbackColor(colour, '#101010', '#333333'), '#aa2200')
  const video: Scoped<BackgroundRule> = { mode: 'override', value: { pick: 'single', options: [{ kind: 'media', sourceId: 'v1' }] } }
  assert.equal(cardFallbackColor(video, '#101010', '#333333'), '#101010')
  const set: Scoped<BackgroundRule> = { mode: 'override', value: { pick: 'random', options: [{ kind: 'color', color: '#ffffff' }, { kind: 'color', color: '#000000' }] } }
  assert.equal(cardFallbackColor(set, undefined, '#333333'), '#000000')
  assert.equal(cardFallbackColor({ mode: 'off' }, '#101010', '#333333'), '#101010')
  assert.equal(cardFallbackColor({ mode: 'inherit' }, '#101010', '#333333'), '#333333')
  assert.equal(cardFallbackColor(null, '#101010', '#333333'), '#333333')

  const a = extra('a')
  const { list, ids } = addExtraMedia([a], [extra('b'), { ...extra('dup'), path: a.path }])
  assert.deepEqual(
    list.map((m) => m.id),
    ['a', 'b']
  )
  assert.deepEqual(ids, ['b', 'a'])
})
