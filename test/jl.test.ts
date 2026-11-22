import assert from 'node:assert/strict'
import { test } from 'node:test'
import { produce } from 'immer'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import { allRefs, locate } from '../src/shared/montage/edit'
import { generateArrangement } from '../src/shared/montage/generate'
import { audioEvents } from '../src/shared/montage/audio'
import { deriveRequires, withRequires } from '../src/shared/montage/migrate'
import { clearClipJL, effectiveJL, hasJL, jlLimits, jlOf, jlRefusal, JL_FEATURE, setClipJL } from '../src/shared/montage/jl'
import { jlEdgeAt } from '../src/renderer/src/components/timelineViewPointerDownHelpers'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const video = (i: number): MediaItem =>
  ({ id: `m${i}`, path: `C:/lib/${i}.mp4`, name: `${i}`, kind: 'video', naturalDuration: 30, hasAudio: true, width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: [], assetId: `a${i}` }) as MediaItem

function project(): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    audioFadeOut: 0,
    audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: false },
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 1, maxPanels: 1, sceneLength: 8 }
  }
  const r = { media: [video(0), video(1)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

/** A project whose first panel holds two clips (4 s each, from 5 s into a 30 s source). */
function twoClips(): { p: Project; a: ReturnType<typeof locate>; b: ReturnType<typeof locate> } {
  const p = project()
  const refs = allRefs(p.arrangement).slice(0, 2)
  const a = locate(p.arrangement, refs[0])
  const b = locate(p.arrangement, refs[1])
  assert.ok(a && b, 'two clips')
  return { p, a, b }
}

const events = (p: Project) => audioEvents(p, p.arrangement)

test('no offsets: events are exactly what they were; no requires', () => {
  const { p } = twoClips()
  const before = JSON.stringify(events(p))
  const { a } = twoClips()
  assert.equal(hasJL(a!.clip), false)
  assert.equal(JSON.stringify(events(p)), before)
  assert.ok(!deriveRequires(p).includes(JL_FEATURE))
})

test('J cut: the sound starts earlier, reads earlier source, same end', () => {
  const { p, b } = twoClips()
  const c = b!.clip
  c.in = 5
  const base = events(p).find((e) => e.key.endsWith(`:${c.id}`))!
  const got = setClipJL(c, { audioIn: 1 }, 30)
  assert.equal(got.audioIn, 1)
  const e = events(p).find((x) => x.key.endsWith(`:${c.id}`))!
  assert.ok(Math.abs(e.at - (base.at - 1)) < 1e-9)
  assert.ok(Math.abs(e.in - (base.in - 1)) < 1e-9)
  assert.ok(Math.abs(e.duration - (base.duration + 1)) < 1e-9)
  assert.ok(Math.abs(e.at + e.duration - (base.at + base.duration)) < 1e-9)
})

test('L cut: the sound ends later, same start; clamped to the source handle', () => {
  const { p, a } = twoClips()
  const c = a!.clip
  c.in = 0
  const play = c.duration - c.hold
  const base = events(p).find((e) => e.key.endsWith(`:${c.id}`))!
  assert.equal(setClipJL(c, { audioOut: 0.5 }, 30).audioOut, 0.5)
  const e = events(p).find((x) => x.key.endsWith(`:${c.id}`))!
  assert.ok(Math.abs(e.at - base.at) < 1e-9)
  assert.ok(Math.abs(e.duration - (base.duration + 0.5)) < 1e-9)
  // Handle: only (30 - play) seconds are left after the clip.
  const lim = jlLimits(c, 30)
  assert.ok(Math.abs(lim.maxOut - Math.min(30, 30 - play)) < 1e-9)
  assert.equal(setClipJL(c, { audioOut: 999 }, 30).audioOut, lim.maxOut)
  // Unknown length: no source limit, only the cap.
  assert.equal(jlLimits(c, null).maxOut, 30)
})

test('J clamps to the handle before the clip and cannot start before the timeline', () => {
  const { p, a } = twoClips()
  const c = a!.clip
  c.in = 0.4
  assert.equal(setClipJL(c, { audioIn: 5 }, 30).audioIn, 0.4)
  // The first clip starts at 0: nothing before it, so the event is cut at 0 (no negative time).
  c.in = 3
  setClipJL(c, { audioIn: 2 }, 30)
  for (const e of events(p)) assert.ok(e.at >= 0)
})

test('clear removes the fields; tiny / zero values remove too', () => {
  const { b } = twoClips()
  const c = b!.clip
  c.in = 5
  setClipJL(c, { audioIn: 1, audioOut: 1 }, 30)
  assert.equal(hasJL(c), true)
  assert.equal(setClipJL(c, { audioIn: 0 }, 30).audioIn, 0)
  assert.equal('audioIn' in c, false)
  assert.equal(clearClipJL(c), true)
  assert.equal('audioOut' in c, false)
  assert.equal(clearClipJL(c), false)
})

test('silent clips: refused and no sound is added', () => {
  const { p, b } = twoClips()
  const c = b!.clip
  c.in = 5
  c.audioIn = 1
  c.muteAudio = true
  assert.equal(effectiveJL(c, 30).audioIn, 0)
  assert.match(jlRefusal(c, true) ?? '', /off/)
  assert.ok(!events(p).some((e) => e.key.endsWith(`:${c.id}`)))
  assert.match(jlRefusal(c, false) ?? '', /no sound/)
  c.muteAudio = false
  c.freeze = true
  assert.match(jlRefusal(c, true) ?? '', /silent/)
})

test('requires: core-edit-jl is stamped, and listed as a known feature; an old build ignoring the fields still plays the picture clip', () => {
  const { p, b } = twoClips()
  b!.clip.in = 5
  setClipJL(b!.clip, { audioIn: 1 }, 30)
  assert.ok(withRequires(p).requires?.includes(JL_FEATURE))
  clearClipJL(b!.clip)
  assert.ok(!(withRequires(p).requires ?? []).includes(JL_FEATURE))
})

test('speed: offsets are output seconds; source reach scales with the rate', () => {
  const { p, b } = twoClips()
  const c = b!.clip
  c.in = 6
  c.speed = 2
  assert.equal(jlLimits(c, 30).maxIn, 3)
  const base = events(p).find((e) => e.key.endsWith(`:${c.id}`))!
  setClipJL(c, { audioIn: 1 }, 30)
  const e = events(p).find((x) => x.key.endsWith(`:${c.id}`))!
  assert.ok(Math.abs(e.in - (base.in - 2)) < 1e-9, 'one output second at 2x reads two source seconds earlier')
  assert.equal(e.rate, 2)
})

test('ops jl.set / jl.clear: planned, applied on a copy (undo = previous state), cleared on request', () => {
  const ctx = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null } as never
  const batch = (...ops: [string, Record<string, unknown>][]) => ({ v: 1 as const, label: 'jl', ops: ops.map(([op, args], i) => ({ id: `o${i}`, op, args })) })
  const p = project()
  const ref = allRefs(p.arrangement)[1]
  locate(p.arrangement, ref)!.clip.in = 5
  const set = batch(['jl.set', { ref, audioIn: 1, audioOut: 0.5 }])
  assert.equal(planBatch(p, set, 'user', ctx).ok, true)
  const on = produce(p, (d) => applyProjectBatch(d, set, ctx))
  const c = locate(on.arrangement, ref)!.clip
  assert.equal(c.audioIn, 1)
  assert.equal(c.audioOut, 0.5)
  assert.equal(locate(p.arrangement, ref)!.clip.audioIn, undefined)
  assert.equal(planBatch(p, batch(['jl.set', { ref }]), 'user', ctx).ok, false, 'needs a value')
  const off = produce(on, (d) => applyProjectBatch(d, batch(['jl.clear', { refs: [ref] }]), ctx))
  assert.equal(hasJL(locate(off.arrangement, ref)!.clip), false)
})

test('edge drag: replaying from the original is idempotent, clamps, and never changes the picture length', () => {
  const { a } = twoClips()
  const c = a!.clip
  c.in = 2
  const original = { ...c }
  const dur = c.duration
  const drag = (side: 'in' | 'out', delta: number): void => {
    setClipJL(c, side === 'in' ? { audioIn: jlOf(original).audioIn - delta } : { audioOut: jlOf(original).audioOut + delta }, 30)
  }
  drag('in', -1.5)
  assert.equal(c.audioIn, 1.5)
  drag('in', -1.5)
  assert.equal(c.audioIn, 1.5)
  drag('in', -10)
  assert.equal(c.audioIn, 2, 'J clamps to the 2 s before the clip')
  drag('in', 3)
  assert.equal(c.audioIn, undefined, 'dragging back past the clip edge removes J')
  drag('out', 0.75)
  assert.equal(c.audioOut, 0.75)
  assert.equal(c.duration, dur)
})

test('jlEdgeAt: only in the band, nearer edge wins, outside the reach is null', () => {
  const o = { xIn: 100, xOut: 300, edgePx: 6, inBand: true }
  assert.equal(jlEdgeAt({ ...o, x: 103 }), 'in')
  assert.equal(jlEdgeAt({ ...o, x: 297 }), 'out')
  assert.equal(jlEdgeAt({ ...o, x: 200 }), null)
  assert.equal(jlEdgeAt({ ...o, x: 103, inBand: false }), null)
  assert.equal(jlEdgeAt({ ...o, xIn: 100, xOut: 102, x: 101 }), 'out')
})
