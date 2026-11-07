import assert from 'node:assert/strict'
import { test } from 'node:test'
import { autoArrangement } from '../src/shared/montage/auto'
import {
  allRefs,
  duplicateClips,
  laneFit,
  locate,
  moveClips,
  normalizeCrop,
  removeClips,
  setClipDuration,
  setClipFields,
  settleEdits,
  slipClip,
  splitClip,
  trimClipStart,
  type ClipRef
} from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Arrangement, Recipe } from '../src/shared/montage/model'
import { combineFlips, croppedSize } from '../src/shared/montage/resolve'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type RenderSettings } from '../src/shared/types'

const FPS = 30

function media(n: number): MediaItem[] {
  return Array.from({ length: n }, (_, i) => {
    const video = i % 2 === 1
    return {
      id: `m${i}`,
      path: `C:/lib/${i}.${video ? 'mp4' : 'jpg'}`,
      name: `${i}`,
      kind: video ? 'video' : 'image',
      naturalDuration: video ? 4 : null,
      width: 1920,
      height: 1080,
      durationOverride: null,
      filter: 'inherit',
      panels: []
    }
  })
}

function recipe(over: Partial<RenderSettings> = {}, n = 8): Recipe {
  return {
    media: media(n),
    audio: [],
    render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, ...over },
    panels: normalizePanels([], 64),
    seed: 5
  }
}

const items = (r: Recipe): Map<string, MediaItem> => new Map(r.media.map((m) => [m.id, m]))

/** Clips back to back, panel lengths and scene starts agree, durations whole frames. */
function checkConsistent(a: Arrangement): void {
  let t = 0
  for (const s of a.scenes) {
    assert.ok(Math.abs(s.start - t) < 1e-9, 'scenes back to back')
    t += s.duration
    for (const p of s.panels) {
      if (p.mirrorOf !== null) continue
      let at = 0
      const ids = new Set<string>()
      for (const c of p.clips) {
        assert.ok(!ids.has(c.id), `unique clip id ${c.id}`)
        ids.add(c.id)
        assert.ok(Math.abs(c.start - at) < 1e-9, 'contiguous')
        assert.ok(Math.abs(c.duration * FPS - Math.round(c.duration * FPS)) < 1e-6, 'whole frames')
        assert.ok(c.hold >= 0 && c.hold < c.duration + 1e-9)
        at += c.duration
      }
      assert.ok(Math.abs(p.length - at) < 1e-9)
    }
  }
  assert.ok(Math.abs(a.duration - t) < 1e-9)
}

function single(over: Partial<RenderSettings> = {}): { a: Arrangement; r: Recipe } {
  const r = recipe({ layout: 2, ...over })
  return { a: generateArrangement(r), r }
}

const first = (a: Arrangement, panel = 'p1'): ClipRef[] => allRefs(a, (_s, p) => p.id === panel)

test('split keeps the lane length and continues the source', () => {
  const { a, r } = single()
  const isVideo = (id: string | null): boolean => r.media.find((m) => m.id === id)?.kind === 'video'
  const lane = a.scenes[0].panels.find((p) => p.clips.some((c) => isVideo(c.sourceId)))!
  const before = lane.length
  const video = lane.clips.find((c) => isVideo(c.sourceId))!
  const ref = { scene: a.scenes[0].id, panel: lane.id, clip: video.id }
  const at = video.start + 1
  const made = splitClip(a, ref, at, FPS, items(r).get(video.sourceId!))
  assert.ok(made)
  settleEdits(a, FPS)
  checkConsistent(a)
  const second = locate(a, made)!.clip
  assert.equal(locate(a, ref)!.clip.duration, 1)
  assert.ok(Math.abs((second.in ?? 0) - ((video.in ?? 0) + 1)) < 1e-9 || second.in === undefined)
  assert.ok(Math.abs(lane.length - before) < 1e-9)
  assert.equal(a.edited, true)
  // Can't split at a clip's very edge.
  assert.equal(splitClip(a, ref, locate(a, ref)!.clip.start, FPS, undefined), null)
})

test('splitting in a frozen tail keeps the second part frozen', () => {
  const { a } = single()
  const lane = a.scenes[0].panels[0]
  const c = lane.clips[0]
  c.duration = 3
  c.hold = 2
  settleEdits(a, FPS)
  const ref = { scene: a.scenes[0].id, panel: lane.id, clip: c.id }
  const made = splitClip(a, ref, c.start + 2, FPS, { ...media(2)[1], naturalDuration: 1 })!
  const second = locate(a, made)!.clip
  assert.equal(c.hold, 1)
  assert.ok(Math.abs(second.hold - (1 - 1 / FPS)) < 1e-9)
  assert.ok(Math.abs((second.in ?? 0) - (1 - 1 / FPS)) < 1e-9)
})

test('remove and duplicate ripple; a single scene follows its longest panel', () => {
  const { a } = single()
  const [p1, p2] = a.scenes[0].panels
  const longest = (): number => Math.max(p1.length - p1.offset, p2.length - p2.offset)
  const refs = first(a)
  const gone = p1.clips[0].duration + p1.clips[1].duration
  const len = p1.length
  assert.equal(removeClips(a, refs.slice(0, 2)), 2)
  settleEdits(a, FPS)
  checkConsistent(a)
  assert.ok(Math.abs(p1.length - (len - gone)) < 1e-9)
  assert.ok(Math.abs(a.scenes[0].duration - Math.round(longest() * FPS) / FPS) < 1e-9)

  const copies = duplicateClips(a, first(a).slice(0, 2))
  settleEdits(a, FPS)
  checkConsistent(a)
  assert.equal(copies.length, 2)
  assert.equal(p1.clips[1].id, copies[0].clip)
  assert.equal(p1.clips[1].sourceId, p1.clips[0].sourceId)
  assert.equal(p1.clips[3].sourceId, p1.clips[2].sourceId)
})

test('move reorders within a panel and between panels without id clashes', () => {
  const { a } = single()
  const [p1, p2] = a.scenes[0].panels
  const ids = p1.clips.map((c) => c.id)
  const last = first(a).slice(-1)
  const moved = moveClips(a, last, { scene: a.scenes[0].id, panel: 'p1', before: ids[0] })
  settleEdits(a, FPS)
  checkConsistent(a)
  assert.equal(p1.clips[0].id, moved[0].clip)
  assert.deepEqual(
    p1.clips.map((c) => c.id),
    [ids[ids.length - 1], ...ids.slice(0, -1)]
  )

  // Move two clips into p2, at its end; ids that already exist there get a suffix.
  p2.clips[0].id = p1.clips[1].id
  const n2 = p2.clips.length
  const out = moveClips(a, first(a).slice(1, 3), { scene: a.scenes[0].id, panel: 'p2', before: null })
  settleEdits(a, FPS)
  checkConsistent(a)
  assert.equal(p2.clips.length, n2 + 2)
  assert.equal(out.length, 2)
  assert.ok(out[0].clip.includes('~'))
  assert.equal(p2.clips[n2].id, out[0].clip)

  // Moving clips to just before themselves changes nothing.
  const order = p1.clips.map((c) => c.id)
  moveClips(a, first(a).slice(0, 1), { scene: a.scenes[0].id, panel: 'p1', before: order[0] })
  assert.deepEqual(
    p1.clips.map((c) => c.id),
    order
  )
})

test('durations and trims stay whole frames and inside the source', () => {
  const { a, r } = single()
  const c = a.scenes[0].panels[0].clips[0]
  c.hold = 0.5
  c.duration = 2
  setClipDuration(c, 1.7, FPS)
  assert.ok(Math.abs(c.duration - 1.7) < 1e-9)
  assert.ok(Math.abs(c.hold - 0.2) < 1e-9)
  setClipDuration(c, 0.001, FPS)
  assert.ok(Math.abs(c.duration - 1 / FPS) < 1e-9)
  assert.equal(c.hold, 0)

  const video = { ...r.media[1], naturalDuration: null }
  c.duration = 2
  c.hold = 0
  trimClipStart(c, 0.5, FPS, video)
  assert.ok(Math.abs(c.duration - 1.5) < 1e-9)
  assert.ok(Math.abs((c.in ?? 0) - 0.5) < 1e-9)
  // Can't start before the source does.
  trimClipStart(c, -2, FPS, video)
  assert.equal(c.in, undefined)
  assert.ok(Math.abs(c.duration - 2) < 1e-9)
  // A photo only changes length.
  trimClipStart(c, 1, FPS, r.media[0])
  assert.equal(c.in, undefined)
  assert.ok(Math.abs(c.duration - 1) < 1e-9)
})

test('slip moves the source window only, inside the source, and undoes by the opposite drag', () => {
  const { a, r } = single()
  const c = a.scenes[0].panels[0].clips[0]
  const video = { ...r.media[1], naturalDuration: 10 }
  c.duration = 2
  c.hold = 0
  c.in = 3
  const start = c.start
  assert.ok(Math.abs(slipClip(c, -1, FPS, video) - 1) < 1e-9)
  assert.ok(Math.abs((c.in ?? 0) - 4) < 1e-9)
  assert.equal(c.duration, 2)
  assert.equal(c.start, start)
  // Undo gesture: the opposite drag restores the in point.
  slipClip(c, 1, FPS, video)
  assert.ok(Math.abs((c.in ?? 0) - 3) < 1e-9)
  // Clamped at both ends of the source.
  slipClip(c, -100, FPS, video)
  assert.ok(Math.abs((c.in ?? 0) - 8) < 1e-9)
  slipClip(c, 100, FPS, video)
  assert.equal(c.in, undefined)
  // Photos and freezes do not slip.
  assert.equal(slipClip(c, -1, FPS, r.media[0]), 0)
  c.freeze = true
  assert.equal(slipClip(c, -1, FPS, video), 0)
})

test('a scene sequence keeps scene lengths; short and long panels are reported', () => {
  const r = recipe({ autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true } }, 30)
  const auto = autoArrangement(r.media, r, 3)
  const a: Arrangement = { ...auto, generatedFrom: 'x', edited: false }
  assert.ok(a.scenes.length > 1)
  const lengths = a.scenes.map((s) => s.duration)
  const scene = a.scenes[0]
  const panel = scene.panels.find((p) => p.mirrorOf === null)!
  const refs = allRefs(a, (s, p) => s.id === scene.id && p.id === panel.id)
  removeClips(a, refs.slice(0, 1))
  settleEdits(a, FPS)
  checkConsistent(a)
  assert.deepEqual(
    a.scenes.map((s) => s.duration),
    lengths
  )
  assert.ok(laneFit(scene, panel).short > 0)
  duplicateClips(a, allRefs(a, (s, p) => s.id === scene.id && p.id === panel.id).slice(0, 2))
  settleEdits(a, FPS)
  assert.ok(laneFit(scene, panel).over > 0)
  assert.equal(laneFit(scene, panel).short, 0)
})

test('crop, flip and filter fields', () => {
  const { a } = single()
  const c = a.scenes[0].panels[0].clips[0]
  setClipFields(c, { flip: 'h', filter: 'invert', crop: { x: 0.9, y: -1, w: 0.5, h: 0.01 } })
  assert.equal(c.flip, 'h')
  assert.deepEqual(c.effects?.filter, { mode: 'override', value: { pick: 'single', options: [[{ name: 'invert' }]] } })
  setClipFields(c, { filter: 'inherit' })
  assert.equal(c.effects, undefined)
  assert.deepEqual(c.crop, { x: 0.5, y: 0, w: 0.5, h: 0.05 })
  setClipFields(c, { flip: 'none', crop: { x: 0, y: 0, w: 1, h: 1 } })
  assert.equal(c.flip, undefined)
  assert.equal(c.crop, undefined)
  assert.equal(normalizeCrop({ x: 0, y: 0, w: 1, h: 1 }), null)
  assert.deepEqual(croppedSize(1920, 1080, { w: 0.5, h: 0.5 }), { w: 960, h: 540 })
  assert.equal(combineFlips('h', 'h'), 'none')
  assert.equal(combineFlips('h', 'v'), 'hv')
  assert.equal(combineFlips('hv', 'v'), 'h')
  assert.equal(combineFlips('none', 'v'), 'v')
})

test('mirrored panels are read-only', () => {
  const r = recipe({ layout: 2 })
  r.panels[1] = { ...r.panels[1], source: 'mirror', mirrorOf: 0 }
  const a = generateArrangement(r)
  const mirror = a.scenes[0].panels[1]
  assert.equal(mirror.mirrorOf, 0)
  assert.equal(allRefs(a, (_s, p) => p.id === mirror.id).length, 0)
  assert.equal(locate(a, { scene: a.scenes[0].id, panel: mirror.id, clip: 'anything' }), null)
  assert.deepEqual(moveClips(a, first(a).slice(0, 1), { scene: a.scenes[0].id, panel: mirror.id, before: null }), first(a).slice(0, 1))
})
