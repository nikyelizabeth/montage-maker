import assert from 'node:assert/strict'
import { test } from 'node:test'
import { locate, settleEdits, type ClipRef } from '../src/shared/montage/edit'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
import { rippleTrim, rollTrim, slideTrim, slipTrim } from '../src/shared/montage/trim'
import { opByName } from '../src/shared/oplayer/defs'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const FPS = 30
const near = (x: number, y: number, msg?: string): void => assert.ok(Math.abs(x - y) < 1e-6, `${msg ?? ''} ${x} ≠ ${y}`)

const video = (id: string, natural = 10): MediaItem => ({
  id,
  path: `C:/lib/${id}.mp4`,
  name: `${id}.mp4`,
  kind: 'video',
  naturalDuration: natural,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

const photo = (id: string): MediaItem => ({
  id,
  path: `C:/lib/${id}.jpg`,
  name: `${id}.jpg`,
  kind: 'image',
  naturalDuration: null,
  width: 1920,
  height: 1080,
  durationOverride: 2,
  filter: 'inherit',
  panels: []
})

const clip = (id: string, sourceId: string, duration: number, extra: Partial<ClipInstance> = {}): ClipInstance => ({
  id,
  sourceId,
  start: 0,
  duration,
  hold: 0,
  filter: 'none',
  ...extra
})

function panel(id: string, clips: ClipInstance[], extra: Partial<ScenePanel> = {}): ScenePanel {
  let t = 0
  for (const c of clips) {
    c.start = t
    t += c.duration
  }
  return {
    id,
    index: 0,
    mirrorOf: null,
    flip: 'none',
    offset: 0,
    length: t,
    clips,
    itemCount: clips.filter((c) => c.sourceId).length,
    passLength: t,
    ...extra
  }
}

function arrangement(panels: ScenePanel[], duration?: number): Arrangement {
  for (const [i, p] of panels.entries()) p.index = i
  for (const p of panels) {
    let t = 0
    for (const c of p.clips) {
      c.start = t
      t += c.duration
    }
    p.length = t
    p.passLength = t
  }
  const dur = duration ?? Math.max(...panels.map((p) => p.length), 1 / FPS)
  return {
    scenes: [{ id: 's1', start: 0, duration: dur, panels, layout: { kind: 'auto-grid', count: 1 } }],
    duration: dur,
    mediaDuration: dur,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'trim-test',
    edited: true
  }
}

/** Two scenes back to back (multi-scene keeps each scene length on settleEdits). */
function twoScenes(laneClips: ClipInstance[]): Arrangement {
  const p0 = panel('p1', laneClips.map((c) => ({ ...c })))
  const p1 = panel('p1', [clip('x1', 'v1', 2)])
  const d0 = p0.length
  return {
    scenes: [
      { id: 's1', start: 0, duration: d0, panels: [p0], layout: { kind: 'auto-grid', count: 1 } },
      { id: 's2', start: d0, duration: 2, panels: [p1], layout: { kind: 'auto-grid', count: 1 } }
    ],
    duration: d0 + 2,
    mediaDuration: d0 + 2,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'trim-test',
    edited: true
  }
}

const mediaMap = (...items: MediaItem[]): ((id: string | null | undefined) => MediaItem | undefined) => {
  const m = new Map(items.map((i) => [i.id, i]))
  return (id) => (id ? m.get(id) : undefined)
}

const ref = (clipId: string, panelId = 'p1', sceneId = 's1'): ClipRef => ({ scene: sceneId, panel: panelId, clip: clipId })

test('audit helpers: slip/trim/setDuration share frame grid, min length, source-in handle', () => {
  // Documented in trim.ts header; this smoke keeps the shared clamps honest for CE-trim-core.
  const v = video('v1', 4)
  const a = arrangement([panel('p1', [clip('c1', 'v1', 2, { in: 0.5 })])])
  const media = mediaMap(v)
  const short = rippleTrim(a, ref('c1'), 'end', -10, FPS, media)
  assert.equal(short.ok, true)
  near(short.report.applied, -(2 - 1 / FPS))
  assert.equal(short.report.limitedBy, 'min-duration')
  const a2 = arrangement([panel('p1', [clip('c1', 'v1', 2, { in: 0 })])])
  const extend = rippleTrim(a2, ref('c1'), 'start', -1, FPS, media)
  assert.equal(extend.ok, false)
  assert.equal(extend.report.limitedBy, 'source-in')
})

test('ripple trim end lengthens and shortens; later clips follow', () => {
  const v = video('v1', 20)
  const a = arrangement([panel('p1', [clip('c1', 'v1', 2), clip('c2', 'v1', 2, { in: 2 })])])
  const media = mediaMap(v)
  const r = rippleTrim(a, ref('c1'), 'end', 1, FPS, media)
  assert.equal(r.ok, true)
  near(r.report.applied, 1)
  near(a.scenes[0].panels[0].clips[0].duration, 3)
  near(a.scenes[0].panels[0].clips[1].start, 3)
  near(a.duration, 5)
  const r2 = rippleTrim(a, ref('c1'), 'end', -0.5, FPS, media)
  assert.equal(r2.ok, true)
  near(a.scenes[0].panels[0].clips[1].start, 2.5)
})

test('ripple trim start honouring source-in and min duration', () => {
  const v = video('v1', 10)
  const a = arrangement([panel('p1', [clip('c1', 'v1', 3, { in: 1 }), clip('c2', 'v1', 2)])])
  const media = mediaMap(v)
  const shorter = rippleTrim(a, ref('c1'), 'start', 1, FPS, media)
  assert.equal(shorter.ok, true)
  near(shorter.report.applied, 1)
  near(a.scenes[0].panels[0].clips[0].duration, 2)
  near(a.scenes[0].panels[0].clips[0].in ?? 0, 2)
  near(a.scenes[0].panels[0].clips[1].start, 2)
  const back = rippleTrim(a, ref('c1'), 'start', -0.5, FPS, media)
  assert.equal(back.ok, true)
  near(a.scenes[0].panels[0].clips[0].in ?? 0, 1.5)
})

test('ripple trim clamps source-out on end extend', () => {
  const v = video('v1', 3)
  // in=0.5, duration=2 → play ends at source 2.5; 0.5 s room before natural 3.
  const a = arrangement([panel('p1', [clip('c1', 'v1', 2, { in: 0.5 })])])
  const media = mediaMap(v)
  const r = rippleTrim(a, ref('c1'), 'end', 5, FPS, media)
  assert.equal(r.ok, true)
  near(r.report.applied, 0.5)
  assert.equal(r.report.limitedBy, 'source-out')
  near(a.scenes[0].panels[0].clips[0].duration, 2.5)
})

test('roll moves the edit between adjacent clips; sources adjust; lane length stable', () => {
  const v = video('v1', 20)
  const a = arrangement([panel('p1', [clip('c1', 'v1', 2), clip('c2', 'v1', 3, { in: 2 }), clip('c3', 'v1', 2, { in: 5 })])])
  const media = mediaMap(v)
  const lane0 = a.scenes[0].panels[0].length
  const r = rollTrim(a, ref('c1'), 1, FPS, media)
  assert.equal(r.ok, true)
  near(r.report.applied, 1)
  near(a.scenes[0].panels[0].clips[0].duration, 3)
  near(a.scenes[0].panels[0].clips[1].duration, 2)
  near(a.scenes[0].panels[0].clips[1].in ?? 0, 3)
  near(a.scenes[0].panels[0].clips[2].start, 5)
  near(a.scenes[0].panels[0].length, lane0)
  const back = rollTrim(a, ref('c1'), -1, FPS, media)
  assert.equal(back.ok, true)
  near(a.scenes[0].panels[0].clips[0].duration, 2)
  near(a.scenes[0].panels[0].clips[1].duration, 3)
})

test('roll refuses without a next neighbour and clamps neighbour-min', () => {
  const v = video('v1', 20)
  const a = arrangement([panel('p1', [clip('c1', 'v1', 2)])])
  const media = mediaMap(v)
  const none = rollTrim(a, ref('c1'), 1, FPS, media)
  assert.equal(none.ok, false)
  assert.equal(none.report.limitedBy, 'no-neighbour')
  const a2 = arrangement([panel('p1', [clip('c1', 'v1', 2), clip('c2', 'v1', 1 / FPS, { in: 2 })])])
  const floor = rollTrim(a2, ref('c1'), 1, FPS, media)
  assert.equal(floor.ok, false)
  assert.equal(floor.report.limitedBy, 'neighbour-min')
})

test('slide moves the middle clip; neighbours absorb; mid source window unchanged', () => {
  const v = video('v1', 30)
  const a = arrangement([
    panel('p1', [clip('c1', 'v1', 2), clip('c2', 'v1', 2, { in: 4 }), clip('c3', 'v1', 3, { in: 8 })])
  ])
  const media = mediaMap(v)
  const midIn = a.scenes[0].panels[0].clips[1].in
  const midDur = a.scenes[0].panels[0].clips[1].duration
  const lane0 = a.scenes[0].panels[0].length
  const r = slideTrim(a, ref('c2'), 1, FPS, media)
  assert.equal(r.ok, true)
  near(r.report.applied, 1)
  near(a.scenes[0].panels[0].clips[0].duration, 3)
  near(a.scenes[0].panels[0].clips[1].duration, midDur)
  assert.equal(a.scenes[0].panels[0].clips[1].in, midIn)
  near(a.scenes[0].panels[0].clips[1].start, 3)
  near(a.scenes[0].panels[0].clips[2].duration, 2)
  near(a.scenes[0].panels[0].length, lane0)
})

test('slip reuses slipClip: position/length fixed, source window moves, handles clamp', () => {
  const v = video('v1', 10)
  const a = arrangement([panel('p1', [clip('c1', 'v1', 2, { in: 3 })])])
  const media = mediaMap(v)
  const start = a.scenes[0].panels[0].clips[0].start
  const r = slipTrim(a, ref('c1'), -1, FPS, media)
  assert.equal(r.ok, true)
  near(a.scenes[0].panels[0].clips[0].in ?? 0, 4)
  near(a.scenes[0].panels[0].clips[0].duration, 2)
  near(a.scenes[0].panels[0].clips[0].start, start)
  const clamp = slipTrim(a, ref('c1'), -100, FPS, media)
  assert.equal(clamp.ok, true)
  assert.equal(clamp.report.limitedBy, 'source-out')
  near(a.scenes[0].panels[0].clips[0].in ?? 0, 8)
  assert.equal(slipTrim(a, ref('c1'), 1, FPS, mediaMap(photo('p'))).ok, false)
})

test('locked lane refuses ripple/roll/slide/slip', () => {
  const v = video('v1', 10)
  const a = arrangement([panel('p1', [clip('c1', 'v1', 2), clip('c2', 'v1', 2), clip('c3', 'v1', 2)], { locked: true })])
  const media = mediaMap(v)
  for (const r of [
    rippleTrim(a, ref('c1'), 'end', 1, FPS, media),
    rollTrim(a, ref('c1'), 1, FPS, media),
    slideTrim(a, ref('c2'), 1, FPS, media),
    slipTrim(a, ref('c1'), -1, FPS, media)
  ]) {
    assert.equal(r.ok, false)
    assert.equal(r.report.limitedBy, 'locked')
  }
})

test('sync-locked peer gets a black filler when ripple lengthens', () => {
  const v = video('v1', 20)
  const p1 = panel('p1', [clip('c1', 'v1', 2), clip('c2', 'v1', 2)], { syncLock: true, index: 0 })
  const p2 = panel('p2', [clip('d1', 'v1', 4, { in: 1 })], { syncLock: true, index: 1 })
  const a = arrangement([p1, p2], 4)
  const media = mediaMap(v)
  const r = rippleTrim(a, ref('c1'), 'end', 1, FPS, media)
  assert.equal(r.ok, true)
  const peer = a.scenes[0].panels[1]
  assert.ok(peer.clips.some((c) => c.sourceId === null), 'peer black filler')
  near(peer.length, 5)
})

test('multi-scene: scene length stays (boundary); later scene start unchanged after in-scene ripple', () => {
  const v = video('v1', 20)
  const a = twoScenes([clip('c1', 'v1', 2), clip('c2', 'v1', 2)])
  const media = mediaMap(v)
  const s2 = a.scenes[1].start
  const sceneDur = a.scenes[0].duration
  const r = rippleTrim(a, ref('c1'), 'end', -1, FPS, media)
  assert.equal(r.ok, true)
  near(a.scenes[0].duration, sceneDur)
  near(a.scenes[1].start, s2)
  // Lane shortened inside the scene → black at end of scene window, not a scene ripple.
  near(a.scenes[0].panels[0].length, 3)
})

test('Esc-snapshot restore: cloning arrangement before a gesture undoes every incremental trim', () => {
  const v = video('v1', 30)
  const a = arrangement([panel('p1', [clip('c1', 'v1', 2), clip('c2', 'v1', 2, { in: 2 }), clip('c3', 'v1', 2, { in: 4 })])])
  const media = mediaMap(v)
  const snap = structuredClone(a)
  rippleTrim(a, ref('c1'), 'end', 0.5, FPS, media)
  rollTrim(a, ref('c1'), 0.5, FPS, media)
  slideTrim(a, ref('c2'), 0.5, FPS, media)
  assert.notDeepEqual(a.scenes[0].panels[0].clips.map((c) => c.duration), snap.scenes[0].panels[0].clips.map((c) => c.duration))
  // Esc cancel: replace with the pre-gesture snapshot.
  a.scenes = snap.scenes
  a.duration = snap.duration
  settleEdits(a, FPS)
  near(a.scenes[0].panels[0].clips[0].duration, 2)
  near(a.scenes[0].panels[0].clips[1].duration, 2)
  near(a.scenes[0].panels[0].clips[2].duration, 2)
})

test('oplayer registers trim.ripple / trim.roll / trim.slide / trim.slip', () => {
  for (const name of ['trim.ripple', 'trim.roll', 'trim.slide', 'trim.slip']) {
    assert.ok(opByName(name), name)
  }
})

test('trim.ripple via applyProjectOps is one undo step', async () => {
  ;(globalThis as unknown as { window: unknown }).window = {
    api: {
      ops: {
        audit: async () => undefined,
        policy: async () => ({ allowProtected: false }),
        approve: async () => 't',
        redeem: async () => true
      },
      library: { op: async () => ({}) }
    }
  }
  const store = await import('../src/renderer/src/store/project')
  const { applyProjectOps } = await import('../src/renderer/src/store/ops')
  const media = video('vu', 20)
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, fps: FPS, layout: 1 })
  p.media = [media]
  p.arrangement = arrangement([panel('p1', [clip('c1', 'vu', 2), clip('c2', 'vu', 2, { in: 2 })])], 4) as never
  store.load(p, 'C:/trim-core.montage.json')
  const before = store.getState().project.arrangement.duration
  const batch = {
    v: 1,
    label: 'Ripple trim',
    ops: [{ id: '1', op: 'trim.ripple', args: { ref: { scene: 's1', panel: 'p1', clip: 'c1' }, edge: 'end', delta: 1 } }]
  }
  const r = applyProjectOps(batch, 'user')
  assert.equal(r.ok, true, JSON.stringify(r))
  assert.equal(store.getState().undoLabel, 'Ripple trim')
  near(store.getState().project.arrangement.duration, before + 1)
  near(locate(store.getState().project.arrangement, ref('c1'))!.clip.duration, 3)
  store.undo()
  near(store.getState().project.arrangement.duration, before)
  assert.equal(store.getState().undoLabel, null)
})
