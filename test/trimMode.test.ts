import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandById, validateCommands } from '../src/shared/commands'
import { refKey, locate } from '../src/shared/montage/edit'
import type { Arrangement, ClipInstance, ScenePanel } from '../src/shared/montage/model'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

;(globalThis as unknown as { window: unknown }).window = { api: { ops: { audit: async () => {} }, library: { op: async () => ({}) } } }

const video = (id: string): MediaItem => ({
  id,
  path: `C:/lib/${id}.mp4`,
  name: `${id}.mp4`,
  kind: 'video',
  naturalDuration: 20,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: []
})

const clip = (id: string, sourceId: string, start: number, duration: number, inn: number): ClipInstance =>
  ({ id, sourceId, start, duration, hold: 0, filter: 'none', in: inn }) as ClipInstance

function arrangement(): Arrangement {
  const clips = [clip('c1', 'a', 0, 3, 2), clip('c2', 'b', 3, 3, 4)]
  const panel: ScenePanel = { id: 'p1', index: 0, mirrorOf: null, flip: 'none', offset: 0, length: 6, clips, itemCount: 2, passLength: 6 }
  return {
    scenes: [{ id: 's1', start: 0, duration: 6, panels: [panel], layout: { kind: 'auto-grid', count: 1 } }],
    duration: 6,
    mediaDuration: 6,
    audioDuration: 0,
    unusedCount: 0,
    generatedFrom: 'trim-ui-test',
    edited: true
  }
}

const REF1 = { scene: 's1', panel: 'p1', clip: 'c1' }
const REF2 = { scene: 's1', panel: 'p1', clip: 'c2' }

async function setup() {
  const store = await import('../src/renderer/src/store/project')
  const sel = await import('../src/renderer/src/store/selection')
  const trim = await import('../src/renderer/src/store/trimMode')
  const p = store.emptyProject(DEFAULT_RENDER_SETTINGS)
  store.load({ ...p, media: [video('a'), video('b')], arrangement: arrangement() }, null)
  sel.setSelection([refKey(REF1)])
  trim.resetTrimModeForTests()
  return { store, trim, sel }
}

const dur = (store: Awaited<ReturnType<typeof setup>>['store'], r = REF1): number => locate(store.getState().project.arrangement, r)!.clip.duration

test('trim mode commands: additive defaults, no registry collisions', () => {
  assert.deepEqual(validateCommands(), [])
  assert.equal(commandById('trimMode.toggle')?.shortcut, 'Shift+T')
  assert.equal(commandById('trimMode.ripple')?.shortcut, 'B')
  assert.equal(commandById('trimMode.roll')?.shortcut, 'N')
  assert.equal(commandById('trimMode.slip')?.shortcut, 'Y')
  assert.equal(commandById('trimMode.slide')?.shortcut, 'U')
  // The existing keys keep their defaults; trim mode takes them only while it is on.
  assert.equal(commandById('timeline.insert')?.shortcut, ',')
  assert.equal(commandById('preview.stepBack')?.shortcut, ',')
  assert.equal(commandById('timeline.addKeyframe')?.shortcut, 'Mod+Alt+K')
})

test('edit point: the selected clip and the next one on its lane', async () => {
  const { trim, store } = await setup()
  const a = store.getState().project.arrangement
  assert.deepEqual(trim.editPointOf(a, REF1), { out: REF1, in: REF2 })
  assert.deepEqual(trim.editPointOf(a, REF2), { out: REF2, in: null })
  assert.equal(trim.editPointOf(a, { scene: 's1', panel: 'p1', clip: 'gone' }), null)
  assert.equal(trim.trimCall({ out: REF2, in: null }, 'roll', 'out', 0.1), null)
  assert.deepEqual(trim.trimCall({ out: REF1, in: REF2 }, 'ripple', 'in', 0.1), { op: 'trim.ripple', args: { ref: REF2, edge: 'start', delta: 0.1 } })
})

test('readout label', async () => {
  const { trim } = await setup()
  assert.equal(trim.deltaLabel(0, 30), '±0:00')
  assert.equal(trim.deltaLabel(3 / 30, 30), '+0:03')
  assert.equal(trim.deltaLabel(-(33 / 30), 30), '−1:03')
})

test('a dynamic gesture is ONE undo step; Esc takes it back', async () => {
  const { trim, store } = await setup()
  assert.equal(trim.enterTrimMode('roll'), null)
  const before = { c1: dur(store), c2: dur(store, REF2), undo: 0 }
  trim.trimFrames(3)
  trim.trimFrames(3)
  trim.trimFrames(-1)
  assert.ok(Math.abs(dur(store) - (before.c1 + 5 / 30)) < 1e-6, `c1 ${dur(store)}`)
  assert.ok(Math.abs(dur(store, REF2) - (before.c2 - 5 / 30)) < 1e-6)
  const g = trim.getTrimState().gesture!
  assert.equal(g.steps, 3)
  assert.ok(Math.abs(g.applied - 5 / 30) < 1e-6)
  assert.equal(trim.cancelTrim(), 'restored')
  assert.ok(Math.abs(dur(store) - before.c1) < 1e-6)
  assert.ok(Math.abs(dur(store, REF2) - before.c2) < 1e-6)
  assert.equal(trim.getTrimState().on, true)
  assert.equal(trim.cancelTrim(), 'left')
  assert.equal(trim.getTrimState().on, false)
  void before.undo
})

test('K commits: the whole run undoes in one step; one key press is its own step', async () => {
  const { trim, store } = await setup()
  trim.enterTrimMode('ripple')
  const d0 = dur(store)
  trim.trimFrames(2)
  trim.trimFrames(2)
  trim.stopDynamic()
  assert.equal(trim.getTrimState().gesture, null)
  assert.ok(Math.abs(dur(store) - (d0 + 4 / 30)) < 1e-6)
  trim.trimKeyStep(1)
  assert.ok(Math.abs(dur(store) - (d0 + 5 / 30)) < 1e-6)
  // The readout keeps the last gesture's value after it ended (key step: 1 frame), and a tool change clears it.
  assert.ok(Math.abs(trim.getTrimState().shown - 1 / 30) < 1e-6)
  trim.setTrimTool('roll')
  assert.equal(trim.getTrimState().shown, 0)
  store.undo()
  assert.ok(Math.abs(dur(store) - (d0 + 4 / 30)) < 1e-6)
  store.undo()
  assert.ok(Math.abs(dur(store) - d0) < 1e-6)
})

test('limits are reported, nothing changes past the source', async () => {
  const { trim, store } = await setup()
  trim.enterTrimMode('roll')
  const d0 = dur(store)
  // c2 (3 s) can only give up all but one frame; asking for 30 s clamps, the next ask is refused with a note.
  const got = trim.trimFrames(30 * 30)
  assert.ok(Math.abs(got - (3 - 1 / 30)) < 1e-6, `applied ${got}`)
  assert.ok(Math.abs(dur(store, REF2) - 1 / 30) < 1e-6)
  assert.equal(trim.trimFrames(5), 0)
  assert.match(trim.getTrimState().note, /Limit|nothing|Cannot|frame/i)
  trim.exitTrimMode()
  assert.ok(dur(store) > d0)
})
