import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement, needsRegenerate, recipeHash, sceneTimeline } from '../src/shared/montage/generate'
import { panelRects } from '../src/shared/montage/layouts'
import { isLegacyProject, normalizeProject, normalizeSession } from '../src/shared/montage/migrate'
import type { Recipe } from '../src/shared/montage/model'
import { clipFrames, clipIndexAt, decodeTime, fitRect, musicAt, musicGain, musicPlan, panelFrameAt } from '../src/shared/montage/resolve'
import { normalizePanels } from '../src/shared/project'
import { buildTimeline, panelGrid, type Timeline } from '../src/shared/timeline'
import { DEFAULT_RENDER_SETTINGS, type Layout, type MediaItem, type RenderSettings } from '../src/shared/types'

function media(n: number): MediaItem[] {
  const kinds = ['image', 'video', 'gif'] as const
  return Array.from({ length: n }, (_, i) => {
    const kind = kinds[i % 3]
    return {
      id: `m${i}`,
      path: `C:/lib/${i}.${kind === 'image' ? 'jpg' : kind === 'gif' ? 'gif' : 'mp4'}`,
      name: `${i}`,
      kind,
      naturalDuration: kind === 'image' ? null : 1 + (i % 7) * 0.7,
      width: 1920,
      height: 1080,
      durationOverride: i % 11 === 0 ? 2.5 : null,
      filter: 'inherit',
      panels: i % 13 === 0 ? [1] : []
    }
  })
}

function recipe(over: Partial<RenderSettings> = {}, n = 60): Recipe {
  const render = { ...DEFAULT_RENDER_SETTINGS, ...over }
  return {
    media: media(n),
    audio: [{ id: 'a1', path: 'C:/m.mp3', name: 'm', duration: 47.3 }],
    render,
    panels: normalizePanels([], render.layout),
    seed: 12345
  }
}

function sameClips(a: Timeline, b: Timeline): void {
  assert.equal(a.lanes.length, b.lanes.length)
  assert.equal(a.videoDuration, b.videoDuration)
  a.lanes.forEach((la, i) => {
    const lb = b.lanes[i]
    assert.deepEqual(
      { panel: la.panel, mirrorOf: la.mirrorOf, flip: la.flip, offset: la.offset, length: la.length },
      { panel: lb.panel, mirrorOf: lb.mirrorOf, flip: lb.flip, offset: lb.offset, length: lb.length }
    )
    assert.equal(la.clips.length, lb.clips.length)
    la.clips.forEach((c, k) => {
      const d = lb.clips[k]
      assert.equal(c.item?.id ?? null, d.item?.id ?? null)
      assert.equal(c.item?.path ?? null, d.item?.path ?? null)
      assert.equal(c.start, d.start)
      assert.equal(c.duration, d.duration)
      assert.equal(c.hold, d.hold)
      assert.equal(c.filter, d.filter)
    })
  })
}

const variants: Partial<RenderSettings>[] = [
  { layout: 1 },
  { layout: 2, panelTiming: 'cascade' },
  { layout: 3, panelTiming: 'random', lengthMode: 'audio' },
  { layout: 4, panelTiming: 'independent', unevenMode: 'black', videoEnd: 'shortest' },
  { layout: 8, lengthMode: 'loopMedia', filterMode: 'alternate', alternateFilters: ['invert', 'none', 'colorBoost'] },
  { layout: 4, unevenMode: 'hold', lengthMode: 'media' }
]

test('generated arrangement reproduces the original timeline clip for clip', () => {
  for (const v of variants) {
    const r = recipe(v)
    const original = buildTimeline(r.media, r.audio, r.panels, r.render, r.seed)
    sameClips(sceneTimeline(generateArrangement(r), r.media), original)
  }
})

test('mirrors, flips, assignments and per-panel shuffles survive the round trip', () => {
  const r = recipe({ layout: 4, panelTiming: 'cascade' })
  r.panels = normalizePanels(r.panels, 4)
  r.panels[1] = { ...r.panels[1], source: 'assigned', shuffle: true, offset: 1.5 }
  r.panels[2] = { ...r.panels[2], source: 'mirror', mirrorOf: 0, flip: 'h' }
  r.panels[3] = { ...r.panels[3], shuffle: true }
  const original = buildTimeline(r.media, r.audio, r.panels, r.render, r.seed)
  const a = generateArrangement(r)
  sameClips(sceneTimeline(a, r.media), original)
  assert.equal(a.scenes[0].panels[2].mirrorOf, 0)
  assert.equal(a.scenes[0].panels[2].clips.length, 0)
})

test('ids are stable and generation is deterministic', () => {
  const r = recipe({ layout: 2 })
  const a = generateArrangement(r)
  const b = generateArrangement(r)
  assert.deepEqual(a, b)
  assert.equal(a.scenes[0].id, 's1')
  assert.deepEqual(a.scenes[0].panels.map((p) => p.id), ['p1', 'p2'])
  assert.equal(a.scenes[0].panels[0].clips[0].id, 'p1.1')
  const ids = a.scenes[0].panels.flatMap((p) => p.clips.map((c) => c.id))
  assert.equal(new Set(ids).size, ids.length)
})

test('later batch videos are deterministic, and shuffle only when asked', () => {
  const r = recipe({ layout: 2, shuffleEachRender: true })
  const b1 = generateArrangement(r, { batch: 1 })
  assert.deepEqual(b1, generateArrangement(r, { batch: 1 }))
  const order = (x: typeof b1): string => x.scenes[0].panels[0].clips.map((c) => c.sourceId).join()
  assert.notEqual(order(b1), order(generateArrangement(r)))
  const plain = recipe({ layout: 2 })
  const seeded = buildTimeline(plain.media, plain.audio, plain.panels, plain.render, plain.seed + 1)
  sameClips(sceneTimeline(generateArrangement(plain, { batch: 1 }), plain.media), seeded)
})

test('output-only settings do not change the recipe hash; generation settings do', () => {
  const r = recipe({ layout: 2 })
  const h = recipeHash(r)
  const out: Partial<RenderSettings>[] = [
    { resolution: '1080x1920' },
    { fps: 60 },
    { fitMode: 'cover' },
    { quality: 'high' },
    { batchCount: 5 },
    { shuffleEachRender: true },
    { loopAudio: false },
    { audioFadeOut: 9 }
  ]
  for (const o of out) assert.equal(recipeHash({ ...r, render: { ...r.render, ...o } }), h, JSON.stringify(o))
  const gen: Partial<RenderSettings>[] = [{ photoDuration: 9 }, { layout: 4 }, { panelTiming: 'cascade' }, { filterMode: 'invert' }]
  for (const g of gen) assert.notEqual(recipeHash({ ...r, render: { ...r.render, ...g } }), h, JSON.stringify(g))
  assert.notEqual(recipeHash({ ...r, seed: 1 }), h)
  assert.notEqual(recipeHash({ ...r, media: [...r.media].reverse() }), h)
  assert.notEqual(recipeHash({ ...r, media: r.media.map((m, i) => (i === 3 ? { ...m, durationOverride: 7 } : m)) }), h)
  // Renaming or relinking a file doesn't need a new arrangement.
  assert.equal(recipeHash({ ...r, media: r.media.map((m) => ({ ...m, path: `D:/moved/${m.name}`, name: 'x' })) }), h)
})

test('needsRegenerate respects hand edits', () => {
  const r = recipe()
  const a = generateArrangement(r)
  const changed = { ...r, render: { ...r.render, photoDuration: 8 } }
  assert.equal(needsRegenerate(a, r), false)
  assert.equal(needsRegenerate(a, changed), true)
  assert.equal(needsRegenerate({ ...a, edited: true }, changed), false)
})

test('version 2 projects migrate to the arrangement they always rendered', () => {
  const r = recipe({ layout: 3, panelTiming: 'cascade' })
  const v2 = { version: 2 as const, media: r.media, audio: r.audio, render: r.render, panels: r.panels, seed: r.seed }
  assert.equal(isLegacyProject(v2), true)
  const p = normalizeProject(JSON.parse(JSON.stringify(v2)))
  assert.equal(p.version, 3)
  assert.equal(isLegacyProject(p), false)
  sameClips(sceneTimeline(p.arrangement, p.media), buildTimeline(r.media, r.audio, r.panels, r.render, r.seed))
  // Version 1 files (no panels/seed) still open.
  const v1 = normalizeProject({ media: r.media.map(({ panels: _p, ...m }) => m as MediaItem) } as never)
  assert.equal(v1.panels.length >= v1.render.layout, true)
  assert.equal(typeof v1.seed, 'number')
})

test('a stored arrangement is kept exactly, even when it no longer matches the recipe', () => {
  const r = recipe({ layout: 2 })
  const p = normalizeProject({ version: 2, ...r })
  p.arrangement.scenes[0].panels[0].clips[0].duration = 99
  p.arrangement.edited = true
  p.render.photoDuration = 7
  const reopened = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(reopened.arrangement, p.arrangement)
  const broken = normalizeProject({ ...JSON.parse(JSON.stringify(p)), arrangement: { scenes: 'x' } })
  assert.equal(broken.arrangement.edited, false)
})

test('legacy sessions migrate with the saved render defaults', () => {
  const r = recipe({ layout: 2 })
  const s = normalizeSession({ media: r.media, audio: r.audio, panels: r.panels, seed: r.seed }, r.render)
  assert.ok(s)
  assert.equal(s.version, 3)
  assert.equal(s.project.render.layout, 2)
  assert.equal(s.dirty, false)
  sameClips(sceneTimeline(s.project.arrangement, r.media), buildTimeline(r.media, r.audio, r.panels, r.render, r.seed))
  const again = normalizeSession(JSON.parse(JSON.stringify(s)), DEFAULT_RENDER_SETTINGS)
  assert.deepEqual(again?.project.arrangement, s.project.arrangement)
  assert.equal(normalizeSession(null, DEFAULT_RENDER_SETTINGS), null)
})

test('grid rectangles match the original xstack placement', () => {
  const even = (n: number): number => Math.max(2, Math.floor(n / 2) * 2)
  for (const res of ['1920x1080', '1280x720', '3840x2160', '1080x1920', '1080x1080']) {
    const [W, H] = res.split('x').map(Number)
    for (const n of [1, 2, 3, 4, 8] as Layout[]) {
      const { cols, rows } = panelGrid(n, W, H)
      const cw = even(W / cols)
      const ch = even(H / rows)
      const rects = panelRects({ kind: 'auto-grid', count: n }, W, H)
      assert.equal(rects.length, n)
      rects.forEach((rc, i) => {
        // xstack placed cells at (i % cols) * cw, then pad centred the block on an even offset.
        assert.equal(rc.x, (i % cols) * cw + Math.floor((W - cols * cw) / 4) * 2)
        assert.equal(rc.y, Math.floor(i / cols) * ch + Math.floor((H - rows * ch) / 4) * 2)
        assert.equal(rc.w, cw)
        assert.equal(rc.h, ch)
      })
    }
  }
})

test('frame lookup follows offsets, holds and video loops', () => {
  const r = recipe({ layout: 2, panelTiming: 'cascade', unevenMode: 'hold', lengthMode: 'media' }, 9)
  const a = generateArrangement(r)
  const scene = a.scenes[0]
  const byId = new Map(r.media.map((m) => [m.id, m]))
  const fps = 30
  const p2 = scene.panels[1]
  const f = panelFrameAt(scene, p2, 0, fps, (id) => byId.get(id))
  assert.ok(f)
  const laneFrame = Math.round(p2.offset * fps)
  const idx = clipIndexAt(p2.clips, laneFrame / fps)
  assert.equal(f.clipIndex, idx)
  // Last frame of the montage on panel 1 falls inside the held tail of its last clip.
  const p1 = scene.panels[0]
  const last = p1.clips[p1.clips.length - 1]
  const end = panelFrameAt(scene, p1, scene.duration - 1 / fps, fps, (id) => byId.get(id))
  assert.ok(end)
  const cf = clipFrames(last, fps)
  if (end.clip.id === last.id && last.hold > 0) assert.ok(end.sourceTime < (cf.play - 0.5) / fps)
  // Videos loop within their natural length.
  for (let t = 0; t < scene.duration; t += 0.37) {
    const x = panelFrameAt(scene, p1, t, fps, (id) => byId.get(id))
    if (!x?.clip.sourceId) continue
    const it = byId.get(x.clip.sourceId)!
    if (it.kind !== 'image' && it.naturalDuration) assert.ok(x.sourceTime < it.naturalDuration)
    if (it.kind === 'image') assert.ok(x.sourceTime >= 0)
  }
})

test('fitRect letterboxes for contain and crops for cover', () => {
  const c = fitRect(1920, 1080, 960, 1080, 'contain')
  assert.equal(c.dw, 960)
  assert.equal(c.dh, 540)
  assert.equal(c.dy, 270)
  const v = fitRect(1920, 1080, 960, 1080, 'cover')
  assert.equal(v.dw, 960)
  assert.equal(v.dh, 1080)
  assert.equal(v.sh, 1080)
  assert.equal(v.sw, 960)
  assert.equal(v.sx, 480)
  // Contain keeps even sizes and floors the centring offset, like scale + pad.
  const o = fitRect(400, 300, 426, 720, 'contain')
  assert.equal(o.dw, 426)
  assert.equal(o.dh, 320)
  assert.equal(o.dy, 200)
})

test('decode times pick the source frame the fps filter picks', () => {
  // Last source frame with round(pts * fps) <= k, i.e. pts < (k + 0.5) / fps.
  const exportPick = (k: number, srcFps: number, fps: number): number => {
    let m = 0
    while (Math.round(((m + 1) * fps) / srcFps) <= k) m++
    return m
  }
  const decoderPick = (t: number, srcFps: number): number => Math.floor(t * srcFps + 1e-9)
  for (const [srcFps, fps] of [[30, 30], [30, 25], [24, 30], [60, 30], [25, 60], [29.97, 30]]) {
    for (let k = 0; k < 200; k++) assert.equal(decoderPick(decodeTime(k, fps, null), srcFps), exportPick(k, srcFps, fps), `${srcFps}->${fps} frame ${k}`)
  }
  // Looping wraps at the natural length.
  assert.ok(Math.abs(decodeTime(191, 30, 6) - (11.5 / 30 - 0.0005)) < 1e-9)
})

test('music plan places, loops, ends and fades like the export mix', () => {
  const once = musicPlan([{ duration: 4 }, { duration: 3 }], false, 2, 10)
  assert.deepEqual(once.parts.map((p) => [p.track, p.start]), [[0, 0], [1, 4]])
  assert.equal(once.end, 7)
  assert.deepEqual(musicAt(once, 5), { part: 1, offset: 1 })
  assert.equal(musicAt(once, 8), null)
  const looped = musicPlan([{ duration: 4 }, { duration: 3 }], true, 2, 10)
  assert.equal(looped.end, 10)
  assert.deepEqual(musicAt(looped, 9), { part: 2, offset: 2 })
  assert.equal(musicGain(looped, 7), 1)
  assert.equal(musicGain(looped, 9), 0.5)
  assert.equal(musicGain(looped, 10), 0)
  // The fade never takes more than half the video.
  assert.equal(musicPlan([{ duration: 4 }], false, 6, 4).fade, 2)
})
