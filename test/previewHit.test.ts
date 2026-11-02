import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fillPanel, replaceClipSource } from '../src/shared/montage/edit'
import { panelRects } from '../src/shared/montage/layouts'
import type { Arrangement, ClipInstance, LayoutRef, Scene, ScenePanel } from '../src/shared/montage/model'
import { cellAt, clipCells, hitPanels, neighbourCell, scenesAt } from '../src/shared/montage/previewHit'
import type { MediaItem } from '../src/shared/types'

const FPS = 30
const W = 1920
const H = 1080

const clip = (id: string, start: number, duration: number, over: Partial<ClipInstance> = {}): ClipInstance => ({ id, sourceId: `m-${id}`, start, duration, hold: 0, filter: 'none', ...over })

function lane(id: string, index: number, clips: ClipInstance[], over: Partial<ScenePanel> = {}): ScenePanel {
  return { id, index, mirrorOf: null, flip: 'none', offset: 0, length: clips.reduce((t, c) => t + c.duration, 0), clips, itemCount: clips.length, passLength: 0, ...over }
}

function scene(id: string, start: number, duration: number, layout: LayoutRef, panels: ScenePanel[], over: Partial<Scene> = {}): Scene {
  return { id, start, duration, layout, panels, ...over }
}

const montage = (scenes: Scene[]): Arrangement => ({
  scenes,
  duration: scenes.reduce((t, s) => Math.max(t, s.start + s.duration), 0),
  mediaDuration: 0,
  audioDuration: 0,
  unusedCount: 0,
  generatedFrom: '',
  edited: false
})

const grid4: LayoutRef = { kind: 'grid', cols: 2, rows: 2 }
const four = (prefix = ''): ScenePanel[] => [0, 1, 2, 3].map((i) => lane(`${prefix}p${i}`, i, [clip(`${prefix}c${i}a`, 0, 2), clip(`${prefix}c${i}b`, 2, 2)]))
const frame = (t: number): number => Math.floor(t * FPS + 1e-6)
const keys = (a: Arrangement, t: number, x: number, y: number, gutter = 0): string[][] => hitPanels(a, FPS, W, H, gutter, frame(t), x, y).map((h) => h.clips.map((c) => c.key))

test('grid: each quadrant selects the clip its panel shows at the playhead', () => {
  const a = montage([scene('s', 0, 4, grid4, four())])
  assert.deepEqual(keys(a, 0.5, 10, 10), [['s/p0/c0a']])
  assert.deepEqual(keys(a, 0.5, W - 10, 10), [['s/p1/c1a']])
  assert.deepEqual(keys(a, 0.5, 10, H - 10), [['s/p2/c2a']])
  assert.deepEqual(keys(a, 3, W - 1, H - 1), [['s/p3/c3b']])
  // Exactly on the shared edge: the cell to the right / below (half-open cells).
  assert.deepEqual(keys(a, 0.5, W / 2, H / 2), [['s/p3/c3a']])
  // Outside the picture: nothing.
  assert.deepEqual(keys(a, 0.5, -1, 10), [])
  const h = hitPanels(a, FPS, W, H, 0, frame(2.5), 10, 10)[0]
  assert.equal(h.clips[0].from, 2)
  assert.equal(h.clips[0].to, 4)
  assert.equal(h.sceneRole, 'only')
})

test('gutters and gaps hit nothing; overlapping custom cells pick the one drawn on top', () => {
  const a = montage([scene('s', 0, 4, grid4, four())])
  // A 4% gutter of a 1080p picture opens up 12 px between cells at the centre lines.
  assert.deepEqual(keys(a, 0.5, W / 2, 100, 12), [])
  assert.deepEqual(keys(a, 0.5, W / 2 - 7, 100, 12), [['s/p0/c0a']])
  const custom: LayoutRef = {
    kind: 'custom',
    rects: [
      { x: 0, y: 0, w: 1, h: 1 },
      { x: 0.6, y: 0.6, w: 0.3, h: 0.3 },
      { x: 0.05, y: 0.05, w: 0.2, h: 0.2 }
    ]
  }
  const b = montage([scene('s', 0, 4, custom, [lane('big', 0, [clip('A', 0, 4)]), lane('pip', 1, [clip('B', 0, 4)]), lane('pip2', 2, [clip('C', 0, 4)])])])
  assert.deepEqual(keys(b, 1, W * 0.75, H * 0.75), [['s/pip/B']])
  assert.deepEqual(keys(b, 1, W * 0.1, H * 0.1), [['s/pip2/C']])
  assert.deepEqual(keys(b, 1, W * 0.4, H * 0.4), [['s/big/A']])
  // A layout with a gap (two cells side by side, nothing in the middle).
  const gap: LayoutRef = { kind: 'custom', rects: [{ x: 0, y: 0, w: 0.4, h: 1 }, { x: 0.6, y: 0, w: 0.4, h: 1 }] }
  const c = montage([scene('s', 0, 4, gap, [lane('l', 0, [clip('L', 0, 4)]), lane('r', 1, [clip('R', 0, 4)])])])
  assert.deepEqual(keys(c, 1, W / 2, H / 2), [])
  assert.equal(cellAt(panelRects(gap, W, H), W * 0.7, 5), 1)
})

test('a panel offset, a mirror panel and a panel that has run out of clips', () => {
  const p0 = lane('p0', 0, [clip('x', 0, 3), clip('y', 3, 3)], { offset: 2 })
  const mirror = lane('p1', 1, [], { mirrorOf: 0, offset: 2 })
  const short = lane('p2', 2, [clip('z', 0, 1)])
  const filler = lane('p3', 3, [clip('f', 0, 4, { sourceId: null })])
  const a = montage([scene('s', 0, 4, grid4, [p0, mirror, short, filler])])
  // Offset 2 s: at 0.5 s the lane is at 2.5 s (clip x); at 1.5 s it is at 3.5 s (clip y).
  assert.deepEqual(keys(a, 0.5, 10, 10), [['s/p0/x']])
  assert.deepEqual(keys(a, 1.5, 10, 10), [['s/p0/y']])
  // The mirror selects the clip it shows: the source panel's.
  const m = hitPanels(a, FPS, W, H, 0, frame(1.5), W - 10, 10)[0]
  assert.equal(m.panel.id, 'p1')
  assert.equal(m.lane.id, 'p0')
  assert.deepEqual(m.clips.map((c) => c.key), ['s/p0/y'])
  // Past its last clip: an empty panel (offers Add media).
  const e = hitPanels(a, FPS, W, H, 0, frame(2), 10, H - 10)[0]
  assert.deepEqual(e.clips, [])
  // A black filler is a clip with no item.
  assert.equal(hitPanels(a, FPS, W, H, 0, frame(2), W - 10, H - 10)[0].clips[0].sourceId, null)
  // Its cells: the panel itself and the mirror.
  assert.deepEqual(clipCells(a, 's/p0/y')?.cells, [0, 1])
  assert.equal(clipCells(a, 's/p0/gone'), null)
  // A mirror with its own offset reads the lane at its own time (as the preview draws it).
  a.scenes[0].panels[1].offset = 0
  assert.deepEqual(hitPanels(a, FPS, W, H, 0, frame(1.5), W - 10, 10)[0].clips.map((c) => c.key), ['s/p0/x'])
  assert.deepEqual(clipCells(a, 's/p0/y')?.cells, [0])
})

test('a clip transition offers both clips, the one being played first', () => {
  const p0 = lane('p0', 0, [clip('a', 0, 2), clip('b', 2, 2, { transition: { kind: 'dissolve', duration: 0.4 } })])
  const a = montage([scene('s', 0, 4, { kind: 'grid', cols: 1, rows: 1 }, [p0])])
  // 0.4 s at 30 fps: 6 frames centred on the join at frame 60 (54..65).
  const before = hitPanels(a, FPS, W, H, 0, 57, 10, 10)[0]
  assert.deepEqual(before.clips.map((c) => [c.key, c.role]), [['s/p0/a', 'outgoing'], ['s/p0/b', 'incoming']])
  assert.equal(before.active, 0)
  const after = hitPanels(a, FPS, W, H, 0, 62, 10, 10)[0]
  assert.equal(after.active, 1)
  // Outside the transition: one clip.
  assert.deepEqual(hitPanels(a, FPS, W, H, 0, 50, 10, 10)[0].clips.map((c) => c.role), ['only'])
  assert.deepEqual(hitPanels(a, FPS, W, H, 0, 66, 10, 10)[0].clips.map((c) => c.key), ['s/p0/b'])
})

test('a scene transition offers the panel of both scenes; layouts differ per scene', () => {
  const one: LayoutRef = { kind: 'grid', cols: 1, rows: 1 }
  const A = scene('A', 0, 4, grid4, four('a'))
  const B = scene('B', 4, 4, one, [lane('bp', 0, [clip('only', 0, 4)])], { transition: { kind: 'dissolve', duration: 0.4 } })
  const a = montage([A, B])
  const at = scenesAt(a, FPS, 118)
  assert.deepEqual(at.map((s) => [s.index, s.role]), [[0, 'outgoing'], [1, 'incoming']])
  // Before the join the outgoing scene plays; its bottom-right cell, then scene B's single cell.
  const h = hitPanels(a, FPS, W, H, 0, 118, W - 10, H - 10)
  assert.deepEqual(h.map((x) => [x.scene.id, x.sceneRole, x.clips[0].key]), [['A', 'outgoing', 'A/ap3/ac3b'], ['B', 'incoming', 'B/bp/only']])
  // After the join the incoming scene is first; the outgoing one stands on its last frame.
  const k = hitPanels(a, FPS, W, H, 0, 121, W - 10, H - 10)
  assert.deepEqual(k.map((x) => x.scene.id), ['B', 'A'])
  assert.equal(k[1].clips[0].key, 'A/ap3/ac3b')
  // Well inside scene B: only B, a different layout (one cell covers the whole picture).
  assert.deepEqual(keys(a, 6, 10, 10), [['B/bp/only']])
  // A title card has no panels: nothing to select.
  const card = montage([scene('T', 0, 2, one, [], { card: { color: '#000000' } })])
  assert.deepEqual(keys(card, 1, 10, 10), [])
})

test('64 panels: every cell hits its own panel and the arrow keys walk the grid', () => {
  const g: LayoutRef = { kind: 'grid', cols: 8, rows: 8 }
  const panels = Array.from({ length: 64 }, (_, i) => lane(`p${i}`, i, [clip(`c${i}`, 0, 4)]))
  const a = montage([scene('s', 0, 4, g, panels)])
  const rects = panelRects(g, W, H)
  for (let i = 0; i < 64; i++) {
    const r = rects[i]
    assert.deepEqual(keys(a, 1, r.x + r.w / 2, r.y + r.h / 2), [[`s/p${i}/c${i}`]])
    // Corners of each small cell too.
    assert.deepEqual(keys(a, 1, r.x, r.y), [[`s/p${i}/c${i}`]])
    assert.deepEqual(keys(a, 1, r.x + r.w - 0.01, r.y + r.h - 0.01), [[`s/p${i}/c${i}`]])
  }
  assert.equal(neighbourCell(rects, 0, 'right'), 1)
  assert.equal(neighbourCell(rects, 0, 'down'), 8)
  assert.equal(neighbourCell(rects, 0, 'left'), -1)
  assert.equal(neighbourCell(rects, 0, 'up'), -1)
  assert.equal(neighbourCell(rects, 63, 'up'), 55)
  assert.equal(neighbourCell(rects, 9, 'left'), 8)
  // Unequal custom cells: right of the big left cell is whichever is closest in line.
  const custom = panelRects({ kind: 'custom', rects: [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }] }, W, H)
  assert.ok([1, 2].includes(neighbourCell(custom, 0, 'right')))
  assert.equal(neighbourCell(custom, 2, 'left'), 0)
  assert.equal(neighbourCell(custom, 1, 'down'), 2)
})

test('hit testing stays fast on a large project (64 panels x 80 clips, 40 scenes)', () => {
  const g: LayoutRef = { kind: 'grid', cols: 8, rows: 8 }
  const scenes = Array.from({ length: 40 }, (_, s) =>
    scene(`s${s}`, s * 20, 20, g, Array.from({ length: 64 }, (_, i) => lane(`p${i}`, i, Array.from({ length: 80 }, (_, k) => clip(`c${k}`, k * 0.25, 0.25)))))
  )
  const a = montage(scenes)
  const t0 = performance.now()
  for (let n = 0; n < 500; n++) hitPanels(a, FPS, W, H, 0, (n * 37) % (800 * FPS), (n * 97) % W, (n * 53) % H)
  assert.ok(performance.now() - t0 < 500, 'under 1 ms per click')
})

test('replacing media keeps the clip timing and settings; filling an empty panel; nothing else moves', () => {
  const item = (id: string): MediaItem => ({ id, path: `C:/x/${id}.mp4`, name: `${id}.mp4`, kind: 'video', naturalDuration: 1 }) as MediaItem
  const p0 = lane('p0', 0, [clip('a', 0, 2, { in: 1.5, title: 'Old', crop: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, flip: 'h', gain: -3, hold: 0.5 }), clip('b', 2, 2)])
  const p1 = lane('p1', 1, [clip('c', 0, 1)])
  const a = montage([scene('s', 0, 4, grid4, [p0, p1])])
  const before = JSON.stringify(a.scenes[0].panels[0].clips[1])
  assert.equal(replaceClipSource(a, { scene: 's', panel: 'p0', clip: 'a' }, item('new')), true)
  const c = a.scenes[0].panels[0].clips[0]
  assert.equal(c.sourceId, 'new')
  assert.deepEqual([c.start, c.duration, c.hold, c.flip, c.gain], [0, 2, 0.5, 'h', -3])
  assert.equal(c.in, undefined)
  assert.equal(c.title, undefined)
  assert.equal(c.crop, undefined)
  assert.equal(JSON.stringify(a.scenes[0].panels[0].clips[1]), before)
  // The same item again, or a clip that's gone: no change.
  assert.equal(replaceClipSource(a, { scene: 's', panel: 'p0', clip: 'a' }, item('new')), false)
  assert.equal(replaceClipSource(a, { scene: 's', panel: 'p0', clip: 'zz' }, item('new')), false)
  // p1 runs out after 1 s of a 4 s scene: a 3 s clip fills it.
  const made = fillPanel(a, 's', 'p1', item('fill'))
  assert.deepEqual(made, { scene: 's', panel: 'p1', clip: a.scenes[0].panels[1].clips[1].id })
  assert.deepEqual([a.scenes[0].panels[1].clips[1].start, a.scenes[0].panels[1].clips[1].duration, a.scenes[0].panels[1].clips[1].sourceId], [1, 3, 'fill'])
  assert.notEqual(made!.clip, 'c')
  // A full panel is not short: nothing added.
  assert.equal(fillPanel(a, 's', 'p0', item('fill')), null)
})
