import assert from 'node:assert/strict'
import { test } from 'node:test'
import { locate } from '../src/shared/montage/edit'
import {
  editFitToFill,
  editInsert,
  editOverwrite,
  editReplace,
  fitSpeed,
  inferPoints,
  laneFlags,
  syncPeers
} from '../src/shared/montage/pointEdit'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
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

function panel(id: string, clips: ClipInstance[], extra: Partial<ScenePanel> = {}): ScenePanel {
  const length = clips.reduce((t, c) => t + c.duration, 0)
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
    length,
    clips,
    itemCount: clips.filter((c) => c.sourceId).length,
    passLength: length,
    ...extra
  }
}

function arrangement(panels: ScenePanel[], duration = 6): Arrangement {
  for (const p of panels) {
    let t = 0
    for (const c of p.clips) {
      c.start = t
      t += c.duration
    }
    p.length = t
    p.passLength = t
  }
  return {
    scenes: [
      {
        id: 's1',
        start: 0,
        duration,
        panels,
        layout: { kind: 'auto-grid', count: 1 }
      }
    ],
    duration,
    mediaDuration: duration,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'point-edit-test',
    edited: true
  }
}

const clip = (id: string, sourceId: string, duration: number, extra: Partial<ClipInstance> = {}): ClipInstance => ({
  id,
  sourceId,
  start: 0,
  duration,
  hold: 0,
  filter: 'none',
  ...extra
})

test('inferPoints: any three marks infer the fourth on the frame grid', () => {
  const a = inferPoints({ srcIn: 1, srcOut: 3, timelineIn: 2 }, FPS)
  assert.equal(a.ok, true)
  if (!a.ok) return
  near(a.result.timelineOut, 4)
  near(a.result.srcIn, 1)
  const b = inferPoints({ srcIn: 0, timelineIn: 1, timelineOut: 3.5 }, FPS)
  assert.equal(b.ok, true)
  if (!b.ok) return
  near(b.result.srcOut, 2.5)
  const few = inferPoints({ srcIn: 0, srcOut: 1 }, FPS)
  assert.equal(few.ok, false)
})

test('fitSpeed refuses outside 0.25..4 with a clear message', () => {
  const ok = fitSpeed(2, 1)
  assert.ok('speed' in ok && ok.speed === 2)
  const slow = fitSpeed(1, 10)
  assert.ok('reason' in slow)
  assert.match((slow as { reason: string }).reason, /0\.25/)
  const fast = fitSpeed(10, 1)
  assert.ok('reason' in fast)
  assert.match((fast as { reason: string }).reason, /4/)
})

test('edit.insert ripples later clips on the lane', () => {
  const media = video('v1')
  const a = arrangement([panel('p1', [clip('c1', 'old', 2), clip('c2', 'old', 2)])], 4)
  const beforeLen = a.scenes[0].panels[0].clips.length
  const r = editInsert(
    a,
    {
      sceneId: 's1',
      panelId: 'p1',
      media,
      points: { srcIn: 0, srcOut: 1, timelineIn: 2, timelineOut: 3 }
    },
    FPS
  )
  assert.equal(r.ok, true)
  assert.equal(a.scenes[0].panels[0].clips.length, beforeLen + 1)
  near(a.scenes[0].panels[0].clips[1].duration, 1)
  near(a.scenes[0].panels[0].clips[2].start, 3)
  near(a.duration, 5)
})

test('edit.overwrite replaces a span without moving later material past the span', () => {
  const media = video('v2')
  const a = arrangement([panel('p1', [clip('c1', 'old', 2), clip('c2', 'old', 2), clip('c3', 'old', 2)])], 6)
  const endStartBefore = a.scenes[0].panels[0].clips[2].start
  const r = editOverwrite(
    a,
    {
      sceneId: 's1',
      panelId: 'p1',
      media,
      points: { srcIn: 1, srcOut: 3, timelineIn: 2, timelineOut: 4 }
    },
    FPS
  )
  assert.equal(r.ok, true)
  const lane = a.scenes[0].panels[0]
  const last = lane.clips[lane.clips.length - 1]
  near(last.start, endStartBefore)
  near(a.duration, 6)
  assert.ok(lane.clips.some((c) => c.sourceId === 'v2'))
})

test('edit.replace keeps duration and speed; refuses a mismatched source span', () => {
  const media = video('v3')
  const a = arrangement([panel('p1', [clip('c1', 'old', 2, { speed: 2 })])], 2)
  const bad = editReplace(a, { ref: { scene: 's1', panel: 'p1', clip: 'c1' }, media, srcIn: 0, srcOut: 1 }, FPS)
  assert.equal(bad.ok, false)
  if (!bad.ok) assert.match(bad.reason, /fit-to-fill/i)
  // At 2×, a 2 s clip needs 4 s of source.
  const ok = editReplace(a, { ref: { scene: 's1', panel: 'p1', clip: 'c1' }, media, srcIn: 0, srcOut: 4 }, FPS)
  assert.equal(ok.ok, true)
  const c = locate(a, { scene: 's1', panel: 'p1', clip: 'c1' })!.clip
  assert.equal(c.sourceId, 'v3')
  near(c.duration, 2)
  near(c.speed!, 2)
})

test('edit.fitToFill retimes into the timeline span and refuses out-of-range speed', () => {
  const media = video('v4', 20)
  const a = arrangement([panel('p1', [clip('c1', 'old', 4)])], 4)
  const refused = editFitToFill(
    a,
    {
      sceneId: 's1',
      panelId: 'p1',
      media,
      points: { srcIn: 0, srcOut: 20, timelineIn: 0, timelineOut: 1 }
    },
    FPS
  )
  assert.equal(refused.ok, false)
  if (!refused.ok) assert.match(refused.reason, /4/)

  const a2 = arrangement([panel('p1', [clip('c1', 'old', 4)])], 4)
  const ok = editFitToFill(
    a2,
    {
      sceneId: 's1',
      panelId: 'p1',
      media,
      points: { srcIn: 0, srcOut: 2, timelineIn: 0, timelineOut: 4 }
    },
    FPS
  )
  assert.equal(ok.ok, true)
  if (!ok.ok) return
  near(ok.result.speed, 0.5)
  const c = a2.scenes[0].panels[0].clips[0]
  near(c.duration, 4)
  near(c.speed!, 0.5)
  assert.equal(c.sourceId, 'v4')
})

test('locked lane refuses insert; linked peer clips are not shifted; sync lock peers get black', () => {
  const media = video('v5')
  const locked = arrangement([panel('p1', [clip('c1', 'old', 2)], { locked: true } as never)], 2)
  const refuse = editInsert(
    locked,
    { sceneId: 's1', panelId: 'p1', media, points: { srcIn: 0, srcOut: 1, timelineIn: 0, timelineOut: 1 } },
    FPS
  )
  assert.equal(refuse.ok, false)
  if (!refuse.ok) assert.match(refuse.reason, /locked/i)

  const linked = arrangement(
    [
      panel('p1', [clip('a1', 'old', 2), clip('a2', 'old', 2)], { link: 'L1', index: 0 }),
      panel('p2', [clip('b1', 'old', 2), clip('b2', 'old', 2)], { link: 'L1', index: 1 })
    ],
    4
  )
  const peerBefore = linked.scenes[0].panels[1].clips.map((c) => ({ id: c.id, start: c.start, duration: c.duration }))
  const ins = editInsert(
    linked,
    { sceneId: 's1', panelId: 'p1', media, points: { srcIn: 0, srcOut: 1, timelineIn: 2, timelineOut: 3 } },
    FPS
  )
  assert.equal(ins.ok, true)
  const peerAfter = linked.scenes[0].panels[1].clips
  assert.equal(peerAfter.length, peerBefore.length)
  peerAfter.forEach((c, i) => {
    assert.equal(c.id, peerBefore[i].id)
    near(c.start, peerBefore[i].start)
  })

  const synced = arrangement(
    [
      panel('p1', [clip('a1', 'old', 2), clip('a2', 'old', 2)], { syncLock: true } as never),
      panel('p2', [clip('b1', 'old', 2), clip('b2', 'old', 2)], { syncLock: true, index: 1 } as never)
    ],
    4
  )
  assert.equal(syncPeers(synced.scenes[0], 'p1').length, 1)
  assert.equal(laneFlags(synced.scenes[0].panels[0]).syncLock, true)
  const syn = editInsert(
    synced,
    { sceneId: 's1', panelId: 'p1', media, points: { srcIn: 0, srcOut: 1, timelineIn: 2, timelineOut: 3 } },
    FPS
  )
  assert.equal(syn.ok, true)
  const peer = synced.scenes[0].panels[1]
  assert.ok(peer.clips.some((c) => c.sourceId === null))
  near(peer.clips[peer.clips.length - 1].start, 3)
})

test('oplayer registers edit.insert/overwrite/replace/fitToFill', () => {
  for (const name of ['edit.insert', 'edit.overwrite', 'edit.replace', 'edit.fitToFill']) {
    assert.ok(opByName(name), name)
  }
})

test('edit.insert via applyProjectOps is one undo step', async () => {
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
  const media = video('vu')
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, fps: FPS, layout: 1 })
  p.media = [media, video('old')]
  const lane = panel('p1', [clip('c1', 'old', 2), clip('c2', 'old', 2)])
  p.arrangement = arrangement([lane], 4) as never
  store.load(p, 'C:/point-edit.montage.json')
  const before = store.getState().project.arrangement.duration
  const batch = {
    v: 1,
    label: 'Insert mark',
    ops: [
      {
        id: '1',
        op: 'edit.insert',
        args: { sceneId: 's1', panelId: 'p1', mediaId: 'vu', srcIn: 0, srcOut: 1, at: 2 }
      }
    ]
  }
  const r = applyProjectOps(batch, 'user')
  assert.equal(r.ok, true, JSON.stringify(r))
  assert.equal(store.getState().undoLabel, 'Insert mark')
  near(store.getState().project.arrangement.duration, before + 1)
  store.undo()
  near(store.getState().project.arrangement.duration, before)
  assert.equal(store.getState().undoLabel, null)
})
