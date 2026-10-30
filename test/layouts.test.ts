import assert from 'node:assert/strict'
import { test } from 'node:test'
import { autoArrangement, regenerateScenes } from '../src/shared/montage/auto'
import { generateArrangement, recipeHash } from '../src/shared/montage/generate'
import {
  designLayout,
  fixedLayout,
  gridDesign,
  gutterPx,
  legacyLayout,
  panelCount,
  panelRects,
  TEMPLATES,
  toDesign,
  validateDesign,
  type PxRect
} from '../src/shared/montage/layouts'
import { normalizeRender } from '../src/shared/montage/migrate'
import type { Recipe } from '../src/shared/montage/model'
import { decodeTime, fitRect, panelFrameAt, resolveFit, sceneAtFrame, sceneFrames } from '../src/shared/montage/resolve'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, MAX_PANELS, type MediaItem, type RenderSettings } from '../src/shared/types'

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
      width: i % 4 === 0 ? 1080 : 1920,
      height: i % 4 === 0 ? 1920 : 1080,
      durationOverride: null,
      filter: 'inherit',
      panels: []
    }
  })
}

function recipe(over: Partial<RenderSettings> = {}, n = 40, audio = 0): Recipe {
  const render = { ...DEFAULT_RENDER_SETTINGS, ...over }
  return {
    media: media(n),
    audio: audio ? [{ id: 'a1', path: 'C:/m.mp3', name: 'm', duration: audio }] : [],
    render,
    panels: normalizePanels([], 64),
    seed: 777
  }
}

/** Every pixel of the frame is covered by at most one rect; returns the covered count. */
function coverage(rects: PxRect[], W: number, H: number): number {
  const grid = new Uint8Array(W * H)
  let n = 0
  for (const r of rects) {
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H, `rect inside frame ${JSON.stringify(r)}`)
    assert.equal(r.w % 2, 0)
    assert.equal(r.h % 2, 0)
    assert.equal(r.x % 2, 0)
    assert.equal(r.y % 2, 0)
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) {
        assert.equal(grid[y * W + x], 0, 'panels overlap')
        grid[y * W + x] = 1
        n++
      }
  }
  return n
}

test('original grids keep their exact rectangles; a template id never changes them', () => {
  for (const [W, H] of [
    [1920, 1080],
    [1080, 1920],
    [1280, 720]
  ]) {
    for (const n of [1, 2, 3, 4, 8] as const) {
      const a = panelRects(legacyLayout(n), W, H)
      const b = panelRects(legacyLayout(n), W, H, 0)
      assert.deepEqual(a, b)
      assert.equal(a.length, n)
    }
  }
  // 1080p, 3 panels: even 640 px cells from x = 0.
  assert.deepEqual(panelRects(legacyLayout(3), 1920, 1080).map((r) => r.x), [0, 640, 1280])
})

test('every template tiles the frame with even, non-overlapping panels', () => {
  for (const t of TEMPLATES) {
    for (const [W, H] of [
      [1920, 1080],
      [1080, 1920],
      [1280, 720],
      [3840, 2160]
    ]) {
      const rects = panelRects(t.layout, W, H)
      assert.equal(rects.length, panelCount(t.layout), t.id)
      const covered = coverage(rects, W, H)
      if (t.layout.kind === 'custom') assert.equal(covered, W * H, `${t.id} covers the frame at ${W}x${H}`)
    }
  }
  const labels = TEMPLATES.filter((t) => t.group === 'grid').map((t) => t.label)
  assert.deepEqual(labels, ['1×1', '1×2', '2×1', '2×2', '3×2', '3×3', '4×3'])
  // "columns × rows": 1×2 is one column, two rows.
  const r12 = panelRects(TEMPLATES[1].layout, 1920, 1080)
  assert.equal(r12[0].w, 1920)
  assert.equal(r12[1].y, 540)
})

test('gutters open only the edges between panels and stay even', () => {
  const W = 1920
  const H = 1080
  const g = gutterPx({ gutter: 2 }, W, H)
  assert.equal(g % 4, 0)
  assert.ok(g > 0)
  for (const t of TEMPLATES) {
    const rects = panelRects(t.layout, W, H, g)
    coverage(rects, W, H)
    if (rects.length > 1) {
      // The outer border is untouched.
      assert.equal(Math.min(...rects.map((r) => r.x)), Math.min(...panelRects(t.layout, W, H).map((r) => r.x)))
    }
  }
  const two = panelRects({ kind: 'grid', cols: 2, rows: 1 }, W, H, g)
  assert.equal(two[1].x - (two[0].x + two[0].w), g)
})

test('designs validate spans and overlaps and round-trip through the designer', () => {
  const d = gridDesign(3, 2)
  assert.equal(validateDesign(d), null)
  assert.equal(validateDesign({ ...d, cells: [...d.cells, { c: 0, r: 0, cs: 1, rs: 1 }] }), 'Two panels overlap.')
  assert.equal(validateDesign({ ...d, cells: [{ c: 2, r: 0, cs: 2, rs: 1 }] }), 'A panel reaches outside the grid.')
  const many = gridDesign(9, 8)
  assert.match(validateDesign(many)!, new RegExp(`at most ${MAX_PANELS}`))
  const merged = { cols: [0.6, 0.4], rows: [0.5, 0.5], cells: [{ c: 0, r: 0, cs: 1, rs: 2 }, { c: 1, r: 0, cs: 1, rs: 1 }, { c: 1, r: 1, cs: 1, rs: 1 }] }
  const ref = designLayout(merged)
  assert.deepEqual(toDesign(ref, 1920, 1080), merged)
  const rects = panelRects(ref, 1920, 1080)
  assert.equal(coverage(rects, 1920, 1080), 1920 * 1080)
  assert.equal(rects[0].w, 1152)
  // Plain rectangles convert back to the same cells.
  const back = toDesign({ kind: 'custom', rects: ref.kind === 'custom' ? ref.rects : [] }, 1920, 1080)
  assert.deepEqual(back.cells, merged.cells)
})

test('render settings from files get a valid panel count and layout', () => {
  assert.equal(normalizeRender({ layout: 4 }).layout, 4)
  assert.equal(normalizeRender({ layout: 4 }).template, undefined)
  const big = normalizeRender({ layout: 200 })
  assert.equal(big.layout <= MAX_PANELS, true)
  assert.equal(panelCount(fixedLayout(big)), big.layout)
  const five = normalizeRender({ layout: 5 })
  assert.equal(panelCount(fixedLayout(five)), five.layout)
  const t = normalizeRender({ layout: 1, template: { kind: 'grid', cols: 3, rows: 3 } })
  assert.equal(t.layout, 9)
  assert.equal(normalizeRender({ template: { kind: 'grid', cols: 9, rows: 9 } }).template, undefined)
  assert.equal(normalizeRender({ fitMode: 'bogus' as never }).fitMode, 'contain')
})

test('framing, gutters, background and a switched-off auto layout never change the recipe hash', () => {
  const base = recipe({ layout: 4 })
  const h = recipeHash(base)
  const styled: Recipe = {
    ...base,
    render: { ...base.render, gutter: 2, background: '#223344', letterbox: 'blur', fitMode: 'adaptive', autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: false } },
    panels: base.panels.map((p, i) => (i === 1 ? { ...p, fit: 'cover', focusX: 0.2, focusY: 0.9 } : p))
  }
  assert.equal(recipeHash(styled), h)
  assert.notEqual(recipeHash({ ...base, render: { ...base.render, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true } } }), h)
  assert.notEqual(recipeHash({ ...base, render: { ...base.render, template: { kind: 'grid', cols: 3, rows: 3 }, layout: 9 } }), h)
  // A fixed template uses the original generator: same clips per panel as a grid of that count.
  const nine = generateArrangement({ ...base, render: { ...base.render, template: { kind: 'grid', cols: 3, rows: 3 }, layout: 9 } })
  assert.equal(nine.scenes.length, 1)
  assert.deepEqual(nine.scenes[0].layout, { kind: 'grid', cols: 3, rows: 3 })
  assert.equal(nine.scenes[0].panels.length, 9)
})

function checkScenes(a: ReturnType<typeof autoArrangement>, ids: Set<string>): void {
  let t = 0
  for (const sc of a.scenes) {
    assert.ok(Math.abs(sc.start - t) < 1e-9, 'scenes are back to back')
    assert.equal(sc.panels.length, panelCount(sc.layout))
    for (const p of sc.panels) {
      let at = 0
      for (const c of p.clips) {
        assert.ok(Math.abs(c.start - at) < 1e-6, `clips are contiguous in ${sc.id}/${p.id}`)
        assert.ok(c.duration > 0)
        assert.ok(!c.sourceId || ids.has(c.sourceId))
        at += c.duration
      }
      assert.ok(Math.abs(at - sc.duration) < 1e-6, `panel ${p.id} of ${sc.id} fills its scene (${at} vs ${sc.duration})`)
    }
    t += sc.duration
  }
  assert.ok(Math.abs(t - a.duration) < 1e-6)
}

test('automatic layouts: scenes from the allowed templates, filled back to back, deterministic', () => {
  const r = recipe({ autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1', '2x2', 'tall-2', 'big-5'], minPanels: 2, maxPanels: 4, sceneLength: 6 } }, 60)
  const ids = new Set(r.media.map((m) => m.id))
  const a = autoArrangement(r.media, r, r.seed)
  assert.ok(a.scenes.length > 3)
  checkScenes(a, ids)
  const allowed = new Set(['2x1', '2x2', 'tall-2'].map((id) => JSON.stringify(TEMPLATES.find((t) => t.id === id)!.layout)))
  for (const sc of a.scenes) assert.ok(allowed.has(JSON.stringify(sc.layout)), 'only allowed templates within the panel limits')
  for (let i = 1; i < a.scenes.length; i++) assert.notDeepEqual(a.scenes[i].layout, a.scenes[i - 1].layout, 'changing geometry never repeats a layout back to back')
  // Every item appears once (media decides the length).
  const shown = new Set(a.scenes.flatMap((s) => s.panels.flatMap((p) => p.clips.map((c) => c.sourceId))))
  for (const m of r.media) assert.ok(shown.has(m.id))
  assert.deepEqual(autoArrangement(r.media, r, r.seed), a)
  // Fixed geometry: one template throughout.
  const fixed = autoArrangement(r.media, { ...r, render: { ...r.render, autoLayout: { ...r.render.autoLayout!, geometry: 'fixed' } } }, r.seed)
  assert.equal(new Set(fixed.scenes.map((s) => JSON.stringify(s.layout))).size, 1)
  // Synced timing and music-length scenes.
  const music = autoArrangement(r.media, { ...r, audio: [{ id: 'a', path: 'C:/a.mp3', name: 'a', duration: 61 }], render: { ...r.render, lengthMode: 'loopMedia', panelTiming: 'synced' } }, 3)
  checkScenes(music, ids)
  assert.ok(Math.abs(music.duration - 61) < 1e-9)
  assert.equal(music.scenes.length, 10)
})

test('the last scenes use templates the remaining media can fill', () => {
  for (const n of [7, 13, 24, 25]) {
    const r = recipe({ photoDuration: 1, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1', 'big-5', 'tall-2', '2-3'], minPanels: 1, maxPanels: 6, sceneLength: 1 } }, n)
    r.media = r.media.map((m) => ({ ...m, kind: 'image' as const, naturalDuration: null }))
    const a = autoArrangement(r.media, r, r.seed)
    for (const sc of a.scenes) for (const p of sc.panels) assert.ok(p.clips.some((c) => c.sourceId), `${n} items: ${sc.id}/${p.id} shows media`)
  }
})

test('clips continue across scene changes with an in point, and decode from it', () => {
  const vids = media(30).map((m) => ({ ...m, kind: 'video' as const, naturalDuration: 10, path: m.path.replace(/\.\w+$/, '.mp4') }))
  const r = { ...recipe({ autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1'], minPanels: 2, maxPanels: 2, sceneLength: 4, continueClips: true }, panelTiming: 'independent' }), media: vids }
  const a = autoArrangement(r.media, r, 1)
  checkScenes(a, new Set(vids.map((m) => m.id)))
  const second = a.scenes[1].panels[0].clips[0]
  const last = a.scenes[0].panels[0].clips.at(-1)!
  assert.equal(second.sourceId, last.sourceId)
  assert.ok(Math.abs((second.in ?? 0) - ((last.in ?? 0) + last.duration)) < 1e-9)
  // The preview decodes from the in point (as the export seeks there).
  const pf = panelFrameAt(a.scenes[1], a.scenes[1].panels[0], 0, 30, (id) => vids.find((m) => m.id === id))!
  assert.ok(Math.abs(pf.sourceTime - decodeTime(0, 30, 10, second.in)) < 1e-9)
  assert.ok(pf.sourceTime > 3)
})

test('regenerating selected scenes keeps the others and each scene keeps its media and timing', () => {
  const r = recipe({ autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates: ['2x1', '1x2', '2x2', 'tall-2', 'big-3'], minPanels: 1, maxPanels: 4, sceneLength: 5 } }, 50)
  const a = { ...generateArrangement(r) }
  const target = a.scenes[2]
  const b = regenerateScenes(r, a, new Set([target.id]), 99)
  assert.equal(b.edited, true)
  assert.equal(b.scenes.length, a.scenes.length)
  b.scenes.forEach((s, i) => {
    if (i !== 2) assert.equal(s, a.scenes[i])
  })
  const nb = b.scenes[2]
  assert.equal(nb.start, target.start)
  assert.equal(nb.duration, target.duration)
  assert.notDeepEqual(nb.layout, target.layout)
  const before = new Set(target.panels.flatMap((p) => p.clips.map((c) => c.sourceId)))
  for (const p of nb.panels) for (const c of p.clips) assert.ok(before.has(c.sourceId))
  checkScenes({ ...b, mediaDuration: 0, audioDuration: 0, unusedCount: 0 }, new Set(r.media.map((m) => m.id)))
})

test('scene edges are whole output frames; each frame belongs to exactly one scene', () => {
  const r = recipe({ fps: 29.97, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, sceneLength: 3.3 } }, 30, 47.3)
  const a = generateArrangement({ ...r, render: { ...r.render, lengthMode: 'loopMedia' } })
  const fps = 29.97
  let expect = 0
  for (const sc of a.scenes) {
    const { f0, f1 } = sceneFrames(sc, fps)
    assert.equal(f0, expect)
    for (const f of [f0, f1 - 1]) assert.equal(sceneAtFrame(a, f, fps)!.scene, sc)
    expect = f1
  }
  assert.equal(expect, Math.round(a.duration * fps))
})

test('framing: Adaptive fills close shapes and fits far ones; focus and centring round like FFmpeg', () => {
  assert.equal(resolveFit('adaptive', 1920, 1080, 960, 540), 'cover')
  assert.equal(resolveFit('adaptive', 1080, 1920, 960, 540), 'contain')
  // 16:10 in 16:9 crops 10% (fill); 4:3 in 16:9 would crop 25% (fit).
  assert.equal(resolveFit('adaptive', 1920, 1200, 960, 540), 'cover')
  assert.equal(resolveFit('adaptive', 1440, 1080, 960, 540), 'contain')
  assert.equal(resolveFit('contain', 1920, 1080, 960, 540), 'contain')
  // Contain: pad's centring offset rounds down to even.
  const c = fitRect(1000, 1000, 426, 240, 'contain')
  assert.equal(c.dw, 240)
  assert.equal(c.dx, 92)
  // force_divisible_by=2 rounds the scaled side to the nearest even size: 232 * 4/3 = 309.3 -> 310.
  const g = fitRect(400, 300, 418, 232, 'contain')
  assert.equal(g.dw, 310)
  assert.equal(g.dx, 54)
  // Cover with focus: the crop offset is (overflow * focus) rounded down to even.
  const left = fitRect(1920, 1080, 540, 540, 'cover', 0, 0.5)
  const right = fitRect(1920, 1080, 540, 540, 'cover', 1, 0.5)
  assert.equal(left.sx, 0)
  assert.ok(Math.abs(right.sx + right.sw - 1920) < 1e-6)
})
