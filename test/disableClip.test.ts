import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { allRefs, locate, setClipDisabled, settleEdits, trimClipStart } from '../src/shared/montage/edit'
import { generateArrangement, sceneTimeline } from '../src/shared/montage/generate'
import { audioEvents } from '../src/shared/montage/audio'
import { withRequires } from '../src/shared/montage/migrate'
import { clipAudible, clipShowsPicture } from '../src/shared/montage/speed'
import { laneJoins } from '../src/shared/montage/transitions'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import { normalizePanels } from '../src/shared/project'
import { segmentKey } from '../src/main/segmentGraph'
import { DEFAULT_AUDIO_MIX, DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import type { Clip } from '../src/shared/timeline'
import { CUT } from '../src/shared/types'

const video = (i: number): MediaItem =>
  ({
    id: `m${i}`,
    path: `C:/lib/${i}.mp4`,
    name: `${i}`,
    kind: 'video',
    naturalDuration: 30,
    hasAudio: true,
    width: 1920,
    height: 1080,
    durationOverride: null,
    filter: 'inherit',
    panels: [],
    assetId: `a${i}`
  }) as MediaItem

function project(): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false },
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 1, maxPanels: 1, sceneLength: 8 }
  }
  const r = { media: [video(0), video(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const ctx: OpsContext = {
  allowProtected: true,
  mediaItem: () => null,
  lib: () => null,
  folderExists: () => false,
  folderProtected: () => false,
  collection: () => null
}
const batch = (...ops: [string, Record<string, unknown>][]): Batch => ({
  v: 1,
  label: 'test',
  ops: ops.map(([op, args], i) => ({ id: `o${i}`, op, args }))
})

test('helpers: disabled is silent and has no picture; absent is audible', () => {
  assert.equal(clipAudible({}), true)
  assert.equal(clipAudible({ disabled: true }), false)
  assert.equal(clipShowsPicture({}), true)
  assert.equal(clipShowsPicture({ disabled: true }), false)
})

test('old projects: absent disabled leaves sceneTimeline item and requires unchanged', () => {
  const p = project()
  const ref = allRefs(p.arrangement)[0]
  const c = locate(p.arrangement, ref)!.clip
  assert.equal(c.disabled, undefined)
  const tl = sceneTimeline(p.arrangement, p.media, 0)
  assert.ok(tl.lanes[0].clips[0].item)
  assert.equal(tl.lanes[0].clips[0].disabled, undefined)
  const stamped = withRequires(p)
  assert.ok(!stamped.requires?.includes('core-edit-disable'))
})

test('disabled projects as black filler; sourceId stays; duration and neighbours unchanged', () => {
  const p = project()
  const refs = allRefs(p.arrangement)
  const ref = refs[0]
  const before = locate(p.arrangement, ref)!
  const dur = before.clip.duration
  const start = before.clip.start
  const sourceId = before.clip.sourceId
  const next = produce(p, (d) => {
    setClipDisabled(locate(d.arrangement, ref)!.clip, true)
    settleEdits(d.arrangement, d.render.fps)
  })
  const c = locate(next.arrangement, ref)!.clip
  assert.equal(c.disabled, true)
  assert.equal(c.sourceId, sourceId)
  assert.equal(c.duration, dur)
  assert.equal(c.start, start)
  const tl = sceneTimeline(next.arrangement, next.media, 0)
  const out = tl.lanes[0].clips.find((x) => Math.abs(x.start - start) < 1e-9)!
  assert.equal(out.item, null)
  assert.equal(out.disabled, true)
  assert.equal(out.duration, dur)
  // Neighbour / join math still sees the disabled clip.
  const joins = laneJoins(
    next.arrangement.scenes[0].panels[0].clips,
    30,
    CUT
  )
  assert.ok(joins)
  const stamped = withRequires(next)
  assert.ok(stamped.requires?.includes('core-edit-disable'))
})

test('disabled clip: no audio events; export segment key matches null-item black filler', () => {
  const p = project()
  const ref = allRefs(p.arrangement)[0]
  const next = produce(p, (d) => applyProjectBatch(d, batch(['clip.disable', { refs: [ref], disabled: true }]), ctx))
  const c = locate(next.arrangement, ref)!.clip
  assert.equal(c.disabled, true)
  const events = audioEvents(next, next.arrangement, new Map(next.media.map((m) => [m.id, m])))
  assert.ok(!events.some((e) => e.key.includes(c.id)))
  const tl = sceneTimeline(next.arrangement, next.media, 0)
  const clip = tl.lanes[0].clips[0]
  assert.equal(clip.item, null)
  const s = { ...DEFAULT_RENDER_SETTINGS, fps: 30 }
  const look = { cw: 960, ch: 540, fit: 'contain' as const, focusX: 0.5, focusY: 0.5, letterbox: 'color' as const, background: '#000000' }
  const black: Clip = { item: null, start: clip.start, duration: clip.duration, hold: clip.hold, filter: 'none' }
  const frames = Math.round(clip.duration * 30)
  assert.equal(segmentKey(clip, frames, frames, s, look, '', ''), segmentKey(black, frames, frames, s, look, '', ''))
})

test('op clip.disable toggles; re-enable restores item; trim still finds the clip', () => {
  const p = project()
  const ref = allRefs(p.arrangement)[0]
  assert.equal(planBatch(p, batch(['clip.disable', { refs: [ref], disabled: true }]), 'user', ctx).ok, true)
  const off = produce(p, (d) => applyProjectBatch(d, batch(['clip.disable', { refs: [ref], disabled: true }]), ctx))
  assert.equal(locate(off.arrangement, ref)!.clip.disabled, true)
  const on = produce(off, (d) => applyProjectBatch(d, batch(['clip.disable', { refs: [ref], disabled: false }]), ctx))
  const restored = locate(on.arrangement, ref)!.clip
  assert.equal(restored.disabled, undefined)
  assert.ok(sceneTimeline(on.arrangement, on.media, 0).lanes[0].clips[0].item)
  // Trim still operates on a disabled clip (keeps place; edit index / trims see it).
  const trimmed = produce(off, (d) => {
    const l = locate(d.arrangement, ref)!
    const item = d.media.find((m) => m.id === l.clip.sourceId)
    trimClipStart(l.clip, 1 / 30, d.render.fps, item)
    settleEdits(d.arrangement, d.render.fps)
  })
  assert.equal(locate(trimmed.arrangement, ref)!.clip.disabled, true)
  assert.ok(locate(trimmed.arrangement, ref)!.clip.duration > 0)
})
