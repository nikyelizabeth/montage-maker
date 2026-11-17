import assert from 'node:assert/strict'
import { test } from 'node:test'
import { locate } from '../src/shared/montage/edit'
import {
  arrangementUsesLaneLock,
  insertMusicSpacer,
  LANE_LOCK_FEATURE,
  lockRefusalForPanel,
  setLaneLocked,
  setLaneSyncLock,
  syncPanelPeers
} from '../src/shared/montage/laneLock'
import { deriveRequires, KNOWN_FEATURES, normalizeProject } from '../src/shared/montage/migrate'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
import { editInsert } from '../src/shared/montage/pointEdit'
import { rippleRemove } from '../src/shared/montage/ripple'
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
    generatedFrom: 'lane-lock-test',
    edited: true
  }
}

const clip = (id: string, sourceId: string | null, duration: number, extra: Partial<ClipInstance> = {}): ClipInstance => ({
  id,
  sourceId,
  start: 0,
  duration,
  hold: 0,
  filter: 'none',
  ...extra
})

test('audit: no persisted ScenePanel.locked/syncLock on empty arrangement; helpers name the lane', () => {
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)], { index: 2 })], 2)
  assert.equal(a.scenes[0].panels[0].locked, undefined)
  assert.equal(a.scenes[0].panels[0].syncLock, undefined)
  assert.equal(arrangementUsesLaneLock(a), false)
  a.scenes[0].panels[0].locked = true
  assert.match(lockRefusalForPanel(a.scenes[0].panels[0])!, /Panel 3/)
  assert.ok(KNOWN_FEATURES.includes(LANE_LOCK_FEATURE))
})

test('locked lane refuses ripple delete and names the lane; unlocked peer still ripples', () => {
  const a = arrangement(
    [
      panel('p1', [clip('a1', 'old', 2), clip('a2', 'old', 2)], { locked: true, index: 0 }),
      panel('p2', [clip('b1', 'old', 2), clip('b2', 'old', 2)], { index: 1 })
    ],
    4
  )
  const r = rippleRemove(a, [{ scene: 's1', panel: 'p1', clip: 'a1' }], FPS)
  assert.equal(r.removed, 0)
  assert.match(r.reason ?? '', /Panel 1.*locked/i)
  assert.equal(a.scenes[0].panels[0].clips.length, 2)
})

test('ripple without sync lock: other panels unchanged', () => {
  const a = arrangement(
    [
      panel('p1', [clip('a1', 'old', 2), clip('a2', 'old', 2)], { index: 0 }),
      panel('p2', [clip('b1', 'old', 2), clip('b2', 'old', 2)], { index: 1 })
    ],
    4
  )
  const peer = a.scenes[0].panels[1].clips.map((c) => ({ id: c.id, start: c.start, duration: c.duration }))
  const r = rippleRemove(a, [{ scene: 's1', panel: 'p1', clip: 'a1' }], FPS)
  assert.equal(r.removed, 1)
  assert.equal(a.scenes[0].panels[1].clips.length, peer.length)
  peer.forEach((c, i) => {
    assert.equal(a.scenes[0].panels[1].clips[i].id, c.id)
    near(a.scenes[0].panels[1].clips[i].start, c.start)
  })
})

test('ripple with sync lock closes the same Δ on peers', () => {
  const a = arrangement(
    [
      panel('p1', [clip('a1', 'old', 2), clip('a2', 'old', 2)], { syncLock: true, index: 0 }),
      panel('p2', [clip('b1', 'old', 2), clip('b2', 'old', 2)], { syncLock: true, index: 1 })
    ],
    4
  )
  assert.equal(syncPanelPeers(a.scenes[0], 'p1').length, 1)
  const r = rippleRemove(a, [{ scene: 's1', panel: 'p1', clip: 'a1' }], FPS)
  assert.equal(r.removed, 1)
  assert.equal(a.scenes[0].panels[0].clips.length, 1)
  near(a.scenes[0].panels[0].clips[0].start, 0)
  // Peer lost 2 s at the same point (b1 removed / closed).
  assert.equal(a.scenes[0].panels[1].clips.length, 1)
  near(a.scenes[0].panels[1].clips[0].start, 0)
  assert.equal(a.scenes[0].panels[1].clips[0].id, 'b2')
})

test('insert with sync lock + musicSyncLock adds a silence spacer', () => {
  const media = video('v1')
  const a = arrangement(
    [
      panel('p1', [clip('a1', 'old', 2), clip('a2', 'old', 2)], { syncLock: true, index: 0 }),
      panel('p2', [clip('b1', 'old', 2), clip('b2', 'old', 2)], { syncLock: true, index: 1 })
    ],
    4
  )
  a.musicSyncLock = true
  a.music = [{ id: 'm0', sourceId: 't1', in: 0, duration: 4 }]
  const syn = editInsert(
    a,
    { sceneId: 's1', panelId: 'p1', media, points: { srcIn: 0, srcOut: 1, timelineIn: 2, timelineOut: 3 } },
    FPS
  )
  assert.equal(syn.ok, true)
  assert.ok(a.music?.some((c) => c.spacer === true))
  const peer = a.scenes[0].panels[1]
  assert.ok(peer.clips.some((c) => c.sourceId === null))
})

test('setLaneLocked / setLaneSyncLock omit defaults; requires stamps when used', () => {
  const a = arrangement([panel('p1', [clip('c1', 'old', 2)])], 2)
  setLaneLocked(a, { sceneId: 's1', panelId: 'p1' }, true)
  setLaneSyncLock(a, { lane: 'music' }, true)
  assert.equal(a.scenes[0].panels[0].locked, true)
  assert.equal(a.musicSyncLock, true)
  assert.ok(deriveRequires({ arrangement: a }).includes(LANE_LOCK_FEATURE))
  setLaneLocked(a, { sceneId: 's1', panelId: 'p1' }, false)
  setLaneSyncLock(a, { lane: 'music' }, false)
  assert.equal(a.scenes[0].panels[0].locked, undefined)
  assert.equal(a.musicSyncLock, undefined)
})

test('old project without lock fields opens unchanged (normalize keeps absents)', () => {
  const raw = {
    version: 4,
    name: 'old',
    media: [],
    audio: [],
    panels: [],
    render: { ...DEFAULT_RENDER_SETTINGS },
    arrangement: arrangement([panel('p1', [clip('c1', 'm0', 2)])], 2),
    seed: 1
  }
  const n = normalizeProject(raw as never)
  assert.equal(n.arrangement.scenes[0].panels[0].locked, undefined)
  assert.equal(n.arrangement.scenes[0].panels[0].syncLock, undefined)
  assert.equal(n.arrangement.musicLocked, undefined)
  assert.ok(!deriveRequires(n).includes(LANE_LOCK_FEATURE))
})

test('oplayer lane.lock / lane.syncLock register; undo restores flags', async () => {
  assert.ok(opByName('lane.lock'))
  assert.ok(opByName('lane.syncLock'))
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
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, fps: FPS, layout: 1 })
  p.arrangement = arrangement([panel('p1', [clip('c1', 'old', 2)])], 2) as never
  store.load(p, 'C:/lane-lock.montage.json')
  const batch = {
    v: 1,
    label: 'Lock lane',
    ops: [{ id: '1', op: 'lane.lock', args: { sceneId: 's1', panelId: 'p1', locked: true } }]
  }
  const r = applyProjectOps(batch, 'user')
  assert.equal(r.ok, true, JSON.stringify(r))
  assert.equal(store.getState().project.arrangement.scenes[0].panels[0].locked, true)
  store.undo()
  assert.equal(store.getState().project.arrangement.scenes[0].panels[0].locked, undefined)
})

test('insertMusicSpacer alone advances later music without changing source in/duration of real pieces', () => {
  const a = arrangement([panel('p1', [clip('c1', 'old', 4)])], 4)
  a.music = [{ id: 'm0', sourceId: 't1', in: 1, duration: 4 }]
  insertMusicSpacer(a, 2, 1, FPS)
  assert.equal(a.music!.length, 3)
  assert.equal(a.music!.some((c) => c.spacer), true)
  const real = a.music!.filter((c) => !c.spacer)
  assert.equal(real[0].in, 1)
  near(real[0].duration + real[1].duration, 4)
})

test('locate still finds clips after sync insert', () => {
  const media = video('vx')
  const a = arrangement(
    [
      panel('p1', [clip('a1', 'old', 2)], { syncLock: true, index: 0 }),
      panel('p2', [clip('b1', 'old', 2)], { syncLock: true, index: 1 })
    ],
    2
  )
  const r = editInsert(a, { sceneId: 's1', panelId: 'p1', media, points: { srcIn: 0, srcOut: 1, timelineIn: 0, timelineOut: 1 } }, FPS)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.ok(locate(a, r.result.refs[0]))
})
