import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { allRefs, locate } from '../src/shared/montage/edit'
import { generateArrangement, sceneTimeline } from '../src/shared/montage/generate'
import { audioEvents } from '../src/shared/montage/audio'
import { atempoChain, clipAudible, clipSpeed, isRemapped, MAX_REVERSE_SOURCE, remapTime, sourceSpan, speedBadge } from '../src/shared/montage/speed'
import { decodeTime } from '../src/shared/montage/resolve'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { segmentKey, segmentPicture, timeRemap } from '../src/main/segmentGraph'
import { DEFAULT_AUDIO_MIX, DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'
import type { Clip } from '../src/shared/timeline'
import type { Look } from '../src/main/graphs'

const video = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.mp4`, name: `${i}`, kind: 'video', naturalDuration: 30, hasAudio: true, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: [], assetId: `a${i}` }) as MediaItem

function project(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false }, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 1, maxPanels: 1, sceneLength: 8 } }
  const r = { media: [video(0), video(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }
const batch = (...ops: [string, Record<string, unknown>][]): Batch => ({ v: 1, label: 'test', ops: ops.map(([op, args], i) => ({ id: `o${i}`, op, args })) })

test('remapTime: speed, reverse and freeze map output frames to source time', () => {
  const fps = 30
  // Normal clips agree with decodeTime.
  assert.equal(remapTime({ in: 2 }, 5, 90, fps, 30), decodeTime(5, fps, 30, 2))
  // 2×: output frame 30 (1 s in) is source second 2 (+ half a frame).
  assert.ok(Math.abs(remapTime({ speed: 2 }, 30, 90, fps, 30) - (2 + 0.5 / fps - 0.0005)) < 1e-9)
  // Reverse: the first output frame shows the last source frame of the stretch, the last shows the first.
  const first = remapTime({ reverse: true, in: 1 }, 0, 90, fps, 30)
  const last = remapTime({ reverse: true, in: 1 }, 89, 90, fps, 30)
  assert.ok(Math.abs(first - (1 + 3 - 0.5 / fps - 0.0005)) < 1e-9)
  assert.ok(Math.abs(last - (1 + 0.5 / fps - 0.0005)) < 1e-9)
  // Freeze: one source frame throughout.
  assert.equal(remapTime({ freeze: true, in: 4 }, 0, 60, fps, 30), remapTime({ freeze: true, in: 4 }, 59, 60, fps, 30))
})

test('speed helpers: clamp, span, audible, atempo chain, badge', () => {
  assert.equal(clipSpeed({}), 1)
  assert.equal(clipSpeed({ speed: 9 }), 4)
  assert.equal(clipSpeed({ speed: 0.01 }), 0.25)
  assert.equal(clipSpeed({ speed: 2, freeze: true }), 1)
  assert.equal(isRemapped({}), false)
  assert.equal(isRemapped({ speed: 1 }), false)
  assert.equal(isRemapped({ speed: 0.5 }), true)
  assert.equal(sourceSpan({ speed: 2 }, 3, 30), 6)
  assert.equal(sourceSpan({ reverse: true, in: 28 }, 10, 30), 2)
  assert.equal(sourceSpan({ reverse: true }, 100, null), MAX_REVERSE_SOURCE)
  assert.equal(clipAudible({ reverse: true }), false)
  assert.equal(clipAudible({ freeze: true }), false)
  assert.equal(clipAudible({ muteAudio: true }), false)
  assert.equal(clipAudible({ speed: 2 }), true)
  assert.deepEqual(atempoChain(1), [])
  assert.deepEqual(atempoChain(2), ['atempo=2.000000'])
  assert.deepEqual(atempoChain(0.25), ['atempo=0.5', 'atempo=0.500000'])
  assert.equal(speedBadge({}), '')
  assert.equal(speedBadge({ speed: 0.5 }), '0.5×')
  assert.equal(speedBadge({ reverse: true, speed: 2 }), 'Rev 2×')
  assert.equal(speedBadge({ freeze: true }), 'Freeze')
})

const look: Look = { cw: 960, ch: 540, fit: 'contain', focusX: 0.5, focusY: 0.5, letterbox: 'color', background: '#000000' }
const clipOf = (extra: Partial<Clip>): Clip => ({ item: video(0), start: 0, duration: 3, hold: 0, filter: 'none', ...extra })

test('export graph: old clips are unchanged; speed, reverse and freeze add their filters', () => {
  assert.equal(timeRemap(clipOf({}), 90, 30, 960), '')
  assert.match(timeRemap(clipOf({ speed: 2 }), 90, 30, 960), /^setpts=\(PTS-STARTPTS\)\/2,$/)
  const rev = timeRemap(clipOf({ reverse: true }), 90, 30, 960)
  assert.match(rev, /trim=end_frame=90,setpts=PTS-STARTPTS,reverse,setpts=\(PTS-STARTPTS\)\/1,/)
  assert.match(rev, /^scale=w='min\(iw,1920\)'/)
  assert.match(timeRemap(clipOf({ freeze: true }), 90, 30, 960), /^trim=end_frame=1,/)
  // A photo is never remapped.
  assert.equal(timeRemap(clipOf({ item: { ...video(0), kind: 'image' } as MediaItem, speed: 2 }), 90, 30, 960), '')
  const picture = segmentPicture({ clip: clipOf({ speed: 2 }), look, play: 90, skip: 0, lead: 0 }, 30, () => '')
  assert.match(picture, /^\[0:v\]setpts=\(PTS-STARTPTS\)\/2,/)
})

test('segment cache key: unchanged without speed, different with it', () => {
  const s = { ...DEFAULT_RENDER_SETTINGS, fps: 30 }
  const L = look
  const k0 = segmentKey(clipOf({}), 90, 90, s, L, 'sig', '')
  assert.equal(segmentKey(clipOf({ speed: 1 }), 90, 90, s, L, 'sig', ''), k0)
  assert.notEqual(segmentKey(clipOf({ speed: 2 }), 90, 90, s, L, 'sig', ''), k0)
  assert.notEqual(segmentKey(clipOf({ reverse: true }), 90, 90, s, L, 'sig', ''), k0)
  assert.notEqual(segmentKey(clipOf({ freeze: true }), 90, 90, s, L, 'sig', ''), k0)
})

test('clip alternates: the exported clip follows the active choice (source and in), no extra field', () => {
  const s = { ...DEFAULT_RENDER_SETTINGS, fps: 30 }
  const k0 = segmentKey(clipOf({}), 90, 90, s, look, 'sig', '')
  assert.notEqual(segmentKey(clipOf({ item: video(1) }), 90, 90, s, look, 'sig', ''), k0)
  assert.notEqual(segmentKey(clipOf({ in: 4 } as Partial<Clip>), 90, 90, s, look, 'sig', ''), k0)
  const picture = segmentPicture({ clip: clipOf({ item: video(1) }), look, play: 90, skip: 0, lead: 0 }, 30, () => '')
  assert.match(picture, /^\[0:v\]/)
})

test('ops: speed with ripple changes the length; without it the length stays; reverse and freeze', () => {
  const p = project()
  const ref = allRefs(p.arrangement)[0]
  const len = locate(p.arrangement, ref)!.clip.duration
  const fast = produce(p, (d) => applyProjectBatch(d, batch(['clip.set', { ref, speed: 2 }]), ctx))
  const c = locate(fast.arrangement, ref)!.clip
  assert.equal(c.speed, 2)
  assert.ok(Math.abs(c.duration - len / 2) <= 1 / 30 + 1e-9)
  const keep = produce(p, (d) => applyProjectBatch(d, batch(['clip.set', { ref, speed: 0.5, ripple: false }]), ctx))
  assert.equal(locate(keep.arrangement, ref)!.clip.duration, len)
  const back = produce(fast, (d) => applyProjectBatch(d, batch(['clip.set', { ref, speed: 1 }]), ctx))
  assert.equal(locate(back.arrangement, ref)!.clip.speed, undefined)
  assert.ok(Math.abs(locate(back.arrangement, ref)!.clip.duration - len) <= 1 / 30 + 1e-9)
  assert.equal(planBatch(p, batch(['clip.set', { ref, speed: 9 }]), 'user', ctx).ok, false)
  // Reverse is limited to MAX_REVERSE_SOURCE seconds of video.
  const long = produce(p, (d) => {
    locate(d.arrangement as never, ref)!.clip.duration = 40
  })
  assert.equal(planBatch(long, batch(['clip.set', { ref, reverse: true }]), 'user', ctx).ok, false)
  // Freeze frame: splits the clip and inserts a silent still between the halves.
  const at = locate(p.arrangement, ref)!.clip.start + 1
  const frozen = produce(p, (d) => applyProjectBatch(d, batch(['clip.freeze', { ref, at, seconds: 2 }]), ctx))
  const lane = locate(frozen.arrangement, ref)!.panel.clips
  const i = lane.findIndex((x) => x.freeze)
  assert.ok(i > 0)
  assert.equal(lane[i].duration, 2)
  assert.ok(Math.abs((lane[i].in ?? 0) - 1) < 1e-6)
  assert.equal(lane[i - 1].id, ref.clip)
  assert.ok(Math.abs(lane[i + 1].in! - 1) < 1e-6)
})

test('audio events: speed sets the rate and source length; reverse, freeze and mute are silent', () => {
  const p = project()
  const ref = allRefs(p.arrangement)[0]
  const withClip = (patch: Record<string, unknown>): Project =>
    produce(p, (d) => {
      Object.assign(locate(d.arrangement as never, ref)!.clip, patch)
    })
  const first = (pr: Project) => audioEvents(pr, pr.arrangement).find((e) => e.key.endsWith(`:${ref.clip}`))
  const base = first(p)
  assert.ok(base)
  assert.equal(base!.rate, undefined)
  const fast = first(withClip({ speed: 2 }))!
  assert.equal(fast.rate, 2)
  assert.equal(fast.in, base!.in)
  assert.equal(first(withClip({ reverse: true })), undefined)
  assert.equal(first(withClip({ freeze: true })), undefined)
  assert.equal(first(withClip({ muteAudio: true })), undefined)
})

test('timeline clips carry the speed fields', () => {
  const p = project()
  const ref = allRefs(p.arrangement)[0]
  const next = produce(p, (d) => {
    Object.assign(locate(d.arrangement as never, ref)!.clip, { speed: 0.5, reverse: true })
  })
  const t = sceneTimeline(next.arrangement, next.media)
  assert.equal(t.lanes[0].clips[0].speed, 0.5)
  assert.equal(t.lanes[0].clips[0].reverse, true)
  assert.equal(sceneTimeline(p.arrangement, p.media).lanes[0].clips[0].speed, undefined)
  // Boomerang reaches the export timeline (TL-freeze-reverse-b); a clip that also reverses does not carry both.
  const boom = produce(p, (d) => {
    Object.assign(locate(d.arrangement as never, ref)!.clip, { boomerang: 2 })
  })
  assert.equal(sceneTimeline(boom.arrangement, boom.media).lanes[0].clips[0].boomerang, 2)
  assert.equal(sceneTimeline(p.arrangement, p.media).lanes[0].clips[0].boomerang, undefined)
})
