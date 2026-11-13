// DAW-E7b cp3: recording. Each touch / latch / write gesture becomes ONE batch command (one undo step) that replaces the
// curve inside the gesture's range; read / trim / off record nothing.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AutomationRecorder, RECORD_MAX_POINTS, recordCommand, type RecordedGesture } from '../src/shared/music/automationRecord'
import { applyMusicCommand, emptyMusicSection, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import type { AutomationMode } from '../src/shared/music/automationModes'

function base(): MusicSection {
  const r = applyMusicCommand(emptyMusicSection(), { op: 'addTrack', id: 't1', name: 'Bass' })
  assert.ok(r.ok)
  return r.section
}
const create = { target: 't1', prop: 'volume' as const, anchor: 'absolute' as const }

/** Plays the transport from 0, touches at 100, moves to -6/-12/-3 every 100 samples, releases at 500, stops at 800. */
function gesture(mode: AutomationMode): RecordedGesture[] {
  const r = new AutomationRecorder(mode, 'volume', 10)
  const done: RecordedGesture[] = []
  const push = (e: Parameters<AutomationRecorder['push']>[0], at: number): void => {
    const g = r.push(e, at, 0).done
    if (g) done.push(g)
  }
  push({ t: 'transport', running: true }, 0)
  push({ t: 'touch' }, 100)
  push({ t: 'value', v: -6 }, 100)
  push({ t: 'value', v: -12 }, 200)
  push({ t: 'value', v: -3 }, 300)
  push({ t: 'value', v: -3 }, 400)
  push({ t: 'release' }, 500)
  push({ t: 'value', v: -3 }, 600)
  push({ t: 'transport', running: false }, 800)
  return done
}

test('touch, latch and write gestures each end as one gesture; read, trim and off record nothing', () => {
  for (const mode of ['touch', 'latch', 'write'] as const) assert.equal(gesture(mode).length, 1, mode)
  for (const mode of ['read', 'trim', 'off'] as const) assert.equal(gesture(mode).length, 0, mode)
  assert.deepEqual(gesture('touch')[0].points, [{ sample: 100, v: -6 }, { sample: 200, v: -12 }, { sample: 300, v: -3 }, { sample: 400, v: -3 }])
  // latch keeps writing after release until the transport stops
  assert.deepEqual(gesture('latch')[0].points.at(-1), { sample: 600, v: -3 })
})

test('one gesture = one command = one undo step; the range is replaced, points outside stay', () => {
  let s = base()
  for (const pos of [0, 250, 1000]) {
    const r = applyMusicCommand(s, { op: 'automationAddPoint', curveId: 'c1', pos, v: 0, ...(pos === 0 ? { create } : {}) })
    assert.ok(r.ok)
    s = r.section
  }
  const cmds: MusicCommand[] = []
  for (const mode of ['touch', 'latch', 'write'] as const) {
    const [g] = gesture(mode)
    const cmd = recordCommand({ curveId: 'c1', curve: s.automation!.find((c) => c.id === 'c1')! }, g)
    assert.ok(cmd && cmd.op === 'batch', mode)
    assert.match(cmd.label, new RegExp(`Record volume automation \\(${mode}\\)`))
    cmds.push(cmd)
    const r = applyMusicCommand(s, cmd)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    s = r.section
  }
  assert.equal(cmds.length, 3, 'three gestures, three undo steps')
  const pts = s.automation!.find((c) => c.id === 'c1')!.points
  // the old point at 250 (inside the range) is gone, 0 and 1000 (outside) stay; the flat -3 run keeps only its ends
  assert.deepEqual(pts.map((p) => p.pos), [0, 100, 200, 300, 600, 1000])
  assert.deepEqual(pts.map((p) => p.v), [0, -6, -12, -3, -3, 0])
})

test('in the editor store each gesture is exactly one undo step', async () => {
  const store = await import('../src/renderer/src/store/project')
  const { musicCommand } = await import('../src/renderer/src/store/musicEdits')
  const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
  store.load({ ...store.emptyProject(DEFAULT_RENDER_SETTINGS), music: base() }, null)
  const states = [store.getState().project.music]
  for (const mode of ['touch', 'latch', 'write'] as const) {
    const s = store.getState().project.music as MusicSection
    const curve = s.automation?.find((c) => c.id === 'c1') ?? null
    const cmd = recordCommand({ curveId: 'c1', curve, create }, gesture(mode)[0])!
    assert.equal(musicCommand(cmd), null)
    assert.equal(store.getState().undoLabel, `Record volume automation (${mode})`)
    states.push(store.getState().project.music)
  }
  for (let i = states.length - 2; i >= 0; i--) {
    assert.equal(store.undoScope('music'), true)
    assert.deepEqual(store.getState().project.music, states[i], `one undo goes back exactly one gesture (${i})`)
  }
})

test('a gesture on a lane without a curve creates it in the same command; spacing and the point cap are kept', () => {
  const r = new AutomationRecorder('write', 'pan', 48)
  r.push({ t: 'transport', running: true }, 0, 0)
  let done: RecordedGesture | null = null
  for (let i = 0; i < 20000; i++) r.push({ t: 'value', v: Math.sin(i / 50) }, i * 10, 0)
  done = r.push({ t: 'transport', running: false }, 200000, 0).done
  assert.ok(done)
  assert.ok(done.points.length <= RECORD_MAX_POINTS)
  for (let i = 1; i < done.points.length; i++) assert.ok(done.points[i].sample > done.points[i - 1].sample)
  const cmd = recordCommand({ curveId: 'p1', curve: null, create: { target: 't1', prop: 'pan', anchor: 'absolute' } }, done)
  const a = applyMusicCommand(base(), cmd!)
  assert.ok(a.ok, a.ok ? '' : a.reason)
  assert.equal(a.section.automation![0].points.length, done.points.length)
  assert.equal(recordCommand({ curveId: 'p1', curve: null }, done), null, 'no curve and nothing to create')
})
