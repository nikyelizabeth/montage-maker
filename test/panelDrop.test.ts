import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, enablePatches, produceWithPatches } from 'immer'
import { appendMusicRange } from '../src/shared/montage/audio'
import { insertClips, locate, rangeTarget, replaceClipSource, settleEdits } from '../src/shared/montage/edit'
import { rangeToClipTrim } from '../src/shared/playerActions'
import type { Arrangement, ClipInstance, LayoutRef, Scene, ScenePanel } from '../src/shared/montage/model'
import { planDrop } from '../src/shared/montage/panelDrop'
import { hitPanels } from '../src/shared/montage/previewHit'
import type { MediaItem } from '../src/shared/types'

enablePatches()
const FPS = 30
const W = 1920
const H = 1080

const clip = (id: string, start: number, duration: number, over: Partial<ClipInstance> = {}): ClipInstance => ({ id, sourceId: `m-${id}`, start, duration, hold: 0, filter: 'none', ...over })
const lane = (id: string, index: number, clips: ClipInstance[], over: Partial<ScenePanel> = {}): ScenePanel => ({
  id,
  index,
  mirrorOf: null,
  flip: 'none',
  offset: 0,
  length: clips.reduce((t, c) => t + c.duration, 0),
  clips,
  itemCount: clips.length,
  passLength: 0,
  ...over
})
const scene = (id: string, start: number, duration: number, layout: LayoutRef, panels: ScenePanel[]): Scene => ({ id, start, duration, layout, panels })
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
const item = (id: string, kind: MediaItem['kind'] = 'video', naturalDuration: number | null = 1): MediaItem =>
  ({ id, path: `C:/x/${id}`, name: id, kind, naturalDuration: kind === 'image' ? null : naturalDuration }) as MediaItem
const hitsAt = (a: Arrangement, t: number, x: number, y: number) => hitPanels(a, FPS, W, H, 0, Math.floor(t * FPS + 1e-6), x, y)

/** Panel 0 has a 2 s clip with a 0.5 s hold then a 2 s clip; panel 1 runs out after 1 s; panel 3 mirrors panel 0. */
function fixture(): Arrangement {
  const p0 = lane('p0', 0, [clip('a', 0, 2, { hold: 0.5, flip: 'h', gain: -3 }), clip('b', 2, 2)])
  const p1 = lane('p1', 1, [clip('c', 0, 1)])
  const p2 = lane('p2', 2, [clip('d', 0, 4)])
  const p3 = lane('p3', 3, [], { mirrorOf: 0 })
  return montage([scene('s', 0, 4, grid4, [p0, p1, p2, p3])])
}

test('a drop on a panel replaces the clip it shows, keeping its place, and says how a short video is handled', () => {
  const a = fixture()
  const plan = planDrop(hitsAt(a, 0.5, 100, 100), [item('new', 'video', 1)], [1], false, false)
  assert.equal(plan.op, 'replace')
  assert.equal(plan.clip, 'a')
  assert.equal(plan.lane, 'p0')
  assert.match(plan.label, /Replace clip in panel 1/)
  assert.match(plan.label, /keeps its place and length/)
  // 1.5 s plays before the hold; the new video is 1 s long.
  assert.match(plan.label, /0\.5 s shorter than the clip, so it loops to fill it \(the hold at the end stays\)/)
  assert.match(plan.label, /Shift: insert instead/)
  // A photo or a long enough video says nothing about looping.
  assert.doesNotMatch(planDrop(hitsAt(a, 0.5, 100, 100), [item('ph', 'image')], [3], false, false).label, /loops/)
  assert.doesNotMatch(planDrop(hitsAt(a, 0.5, 100, 100), [item('long', 'video', 5)], [5], false, false).label, /loops/)
  // The same item again: nothing to do.
  assert.equal(planDrop(hitsAt(a, 0.5, 100, 100), [item('m-a')], [1], false, false).op, null)
  // Several items: replace takes the first and says so.
  assert.match(planDrop(hitsAt(a, 0.5, 100, 100), [item('x'), item('y')], [1, 1], false, false).label, /uses the first of 2 items/)
})

test('Shift inserts before the clip and shows the time it adds; a scene sequence keeps its length', () => {
  const a = fixture()
  const plan = planDrop(hitsAt(a, 2.5, 100, 100), [item('x'), item('y')], [1.5, 2.5], true, false)
  assert.equal(plan.op, 'insert')
  assert.equal(plan.clip, 'b')
  assert.equal(plan.adds, 4)
  assert.match(plan.label, /Insert 2 items, in order, before this clip: adds 4\.0 s to panel 1; later clips of this panel move later$/)
  assert.match(planDrop(hitsAt(a, 2.5, 100, 100), [item('x')], [3], true, true).label, /scene keeps its length/)
})

test('a panel that has run out of clips is filled; nothing outside a panel is a target', () => {
  const a = fixture()
  const plan = planDrop(hitsAt(a, 2, 1500, 100), [item('x')], [3], false, false)
  assert.equal(plan.op, 'add')
  assert.equal(plan.clip, null)
  assert.equal(plan.adds, 3)
  assert.match(plan.label, /^Add to panel 2: fills its black end \(3\.0 s\)/)
  assert.equal(planDrop([], [item('x')], [3], false, false).op, null)
  assert.equal(planDrop(hitsAt(a, 0.5, 100, 100), [], [], false, false).op, null)
})

test('a mirrored panel targets the panel it mirrors', () => {
  const a = fixture()
  const plan = planDrop(hitsAt(a, 0.5, 1500, 900), [item('x')], [1], false, false)
  assert.equal(plan.lane, 'p0')
  assert.equal(plan.clip, 'a')
  assert.match(plan.label, /panel 1 \(shown mirrored in panel 4\)/)
})

test('inserting clips pushes the later ones and keeps the rest; replacing keeps timing and settings', () => {
  const a = fixture()
  const made = insertClips(a, 's', 'p0', 'b', [{ item: item('x'), seconds: 1.5 }, { item: item('y'), seconds: 1.01 }], FPS)
  settleEdits(a, FPS)
  const p0 = a.scenes[0].panels[0]
  assert.deepEqual(p0.clips.map((c) => c.sourceId), ['m-a', 'x', 'y', 'm-b'])
  assert.equal(made.length, 2)
  assert.equal(new Set(p0.clips.map((c) => c.id)).size, 4)
  // Whole frames; the clip after them starts later by what was added.
  assert.equal(p0.clips[2].duration, 1)
  assert.equal(p0.clips[3].start, 4.5)
  // A single scene grows to its longest panel.
  assert.equal(a.scenes[0].duration, 6.5)
  // At the end when there's no clip to go before; mirrored panels refuse.
  assert.equal(insertClips(a, 's', 'p1', null, [{ item: item('z'), seconds: 1 }], FPS).length, 1)
  assert.equal(a.scenes[0].panels[1].clips.at(-1)?.sourceId, 'z')
  assert.deepEqual(insertClips(a, 's', 'p3', null, [{ item: item('z'), seconds: 1 }], FPS), [])

  const b = fixture()
  assert.ok(replaceClipSource(b, { scene: 's', panel: 'p0', clip: 'a' }, item('new')))
  const c = locate(b, { scene: 's', panel: 'p0', clip: 'a' })!.clip
  assert.deepEqual([c.sourceId, c.start, c.duration, c.hold, c.flip, c.gain], ['new', 0, 2, 0.5, 'h', -3])
})

test('send range to timeline: target is the selected panel or the playhead, the clip carries in/duration, undo/redo and save/reload keep it', () => {
  const base = fixture()
  // Playhead at 2.5 s, nothing selected: first own panel of the scene, before the first clip starting at/after the playhead (none: the end).
  assert.deepEqual(rangeTarget(base, 2.5, null), { scene: 's', panel: 'p0', before: null })
  assert.deepEqual(rangeTarget(base, 1, null), { scene: 's', panel: 'p0', before: 'b' })
  // A selected clip picks its panel; a mirrored panel's clips live in its source panel.
  assert.deepEqual(rangeTarget(base, 0, { scene: 's', panel: 'p2', clip: 'd' }), { scene: 's', panel: 'p2', before: 'd' })
  assert.deepEqual(rangeTarget(base, 9, { scene: 's', panel: 'p2', clip: 'd' }), { scene: 's', panel: 'p2', before: null }, 'a playhead past the scene: the end of the track')
  assert.deepEqual(rangeTarget(base, 0, { scene: 's', panel: 'p3', clip: 'x' }), { scene: 's', panel: 'p0', before: 'a' })
  assert.equal(rangeTarget({ ...base, scenes: [] }, 0, null), null)

  const trim = rangeToClipTrim({ start: 2.01, end: 5.02 }, FPS, 60)!
  assert.ok(Math.abs(trim.in - 2.01) <= 1 / FPS && Math.abs(trim.in + trim.duration - 5.02) <= 1 / FPS)
  const where = rangeTarget(base, 1, null)!
  const [next, patches, inverse] = produceWithPatches(base, (d) => {
    const made = insertClips(d, where.scene, where.panel, where.before, [{ item: item('v', 'video', 60), seconds: trim.duration, trimIn: trim.in }], FPS)
    assert.equal(made.length, 1)
    settleEdits(d, FPS)
  })
  const p0 = next.scenes[0].panels[0]
  const sent = p0.clips[1]
  assert.deepEqual(p0.clips.map((c) => c.id === sent.id || c.sourceId), ['m-a', true, 'm-b'])
  assert.equal(sent.in, trim.in)
  assert.equal(sent.duration, trim.duration)
  assert.equal(sent.start, 2, 'at the playhead slot, after the clip before it')
  assert.equal(base.scenes[0].panels[0].clips.length, 2, 'the original arrangement is untouched')
  // One undo step: its inverse restores the arrangement exactly, redo brings it back.
  const undone = applyPatches(next, inverse)
  assert.deepEqual(undone, base)
  assert.deepEqual(applyPatches(undone, patches), next)
  // Save and reload (a project file is JSON): the clip keeps its trim; an old clip without `in` stays without one.
  const back = JSON.parse(JSON.stringify(next)) as Arrangement
  assert.equal(back.scenes[0].panels[0].clips[1].in, trim.in)
  assert.equal(back.scenes[0].panels[0].clips[0].in, undefined)
  // Music: a piece of a track is appended as its own clip with in/duration.
  const music = appendMusicRange([{ id: 'm0', sourceId: 't1', in: 0, duration: 30 }], 't2', 4, 3)
  assert.deepEqual(music[1], { id: 'm1', sourceId: 't2', in: 4, duration: 3 })
})
