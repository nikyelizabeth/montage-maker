// DAW-E7d: per-strip automation mode (one shared state), live gesture recording (one undo step per gesture) and plugin lanes
// from the slot menu entries.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { buildAutomationSnapshot } from '../src/shared/music/automationSnapshot'
import { automateSlotEntries, engineSection, findLane, nextAutomationMode } from '../src/shared/music/automationControl'

function base(): MusicSection {
  let s = emptyMusicSection()
  for (const id of ['t1', 't2']) {
    const r = applyMusicCommand(s, { op: 'addTrack', id, name: id === 't1' ? 'Bass' : 'Keys' })
    assert.ok(r.ok)
    s = r.section
  }
  return s
}
function withLane(s: MusicSection, curveId: string, target: string, prop: 'volume' | 'pan'): MusicSection {
  for (const pos of [0, 48000]) {
    const r = applyMusicCommand(s, { op: 'automationAddPoint', curveId, pos, v: pos ? -6 : 0, ...(pos === 0 ? { create: { target, prop, anchor: 'absolute' as const } } : {}) })
    assert.ok(r.ok, r.ok ? '' : r.reason)
    s = r.section
  }
  return s
}

async function stores() {
  const project = await import('../src/renderer/src/store/project')
  const ctl = await import('../src/renderer/src/store/automationControl')
  const transport = await import('../src/renderer/src/store/musicTransport')
  const { DEFAULT_RENDER_SETTINGS } = await import('../src/shared/types')
  return { project, ctl, transport, load: (music: MusicSection) => project.load({ ...project.emptyProject(DEFAULT_RENDER_SETTINGS), music }, null) }
}

test('cp1: the mixer strip and the track header read one mode; the snapshot and the engine section follow it', async () => {
  const { ctl, load } = await stores()
  const s = withLane(withLane(base(), 'v1', 't1', 'volume'), 'p2', 't2', 'pan')
  load(s)
  // both views (AutomationModeButton for "mixer-automation-mode" and "arr-automation-mode") read automationModeOf(target)
  assert.equal(ctl.automationModeOf('t1'), 'read')
  ctl.setAutomationMode('t1', 'off')
  assert.equal(ctl.automationModeOf('t1'), 'off')
  assert.equal(ctl.automationModeOf('t2'), 'read', 'per strip')
  const snap = buildAutomationSnapshot(s, { gen: 1, modeOf: ctl.automationModeOf })
  assert.deepEqual(snap.lanes.map((l) => l.track), ['t2'], 'the off strip lane is left out')
  assert.deepEqual(ctl.engineSectionNow(s).automation!.map((c) => c.id), ['p2'])
  assert.equal(s.automation!.length, 2, 'the project keeps every lane')
  // the command cycles the same state
  ctl.cycleAutomationMode('t1')
  assert.equal(ctl.automationModeOf('t1'), nextAutomationMode('off'))
  assert.equal(nextAutomationMode('off'), 'read')
  ctl.setAutomationMode('t1', 'read')
  assert.equal(engineSection(s, { modeOf: ctl.automationModeOf }), s, 'unchanged section when nothing is off or overridden')
})

test('cp2: touch, latch and write fader gestures are one undo step each; the lane is overridden while touched', async () => {
  const { project, ctl, transport, load } = await stores()
  load(withLane(base(), 'v1', 't1', 'volume'))
  const ref = { target: 't1', prop: 'volume' as const }
  const labels: string[] = []
  for (const mode of ['touch', 'latch', 'write'] as const) {
    ctl.setAutomationMode('t1', mode)
    transport.setMusicPlayhead(1000)
    transport.setMusicPlaying(true)
    assert.equal(ctl.laneValue(ref, -3), true, `${mode}: recorded, not a fader change`)
    assert.ok(ctl.overriddenLanes().has('v1'), `${mode}: overridden while touched`)
    const played = ctl.engineSectionNow(project.getState().project.music as MusicSection)
    assert.equal(findLane(played, ref), null, 'the engine plays the live value instead of the lane')
    assert.equal(played.tracks.find((t) => t.id === 't1')!.gainDb, -3)
    transport.setMusicPlayhead(2000)
    ctl.laneValue(ref, -9)
    transport.setMusicPlayhead(3000)
    ctl.laneValue(ref, -12)
    transport.setMusicPlayhead(4000)
    assert.equal(ctl.laneRelease(ref), true)
    if (mode === 'touch') assert.equal(ctl.overriddenLanes().size, 0, 'touch: back to the lane on release')
    transport.setMusicPlayhead(6000)
    transport.setMusicPlaying(false)
    assert.equal(ctl.overriddenLanes().size, 0)
    labels.push(project.getState().undoLabel ?? '')
  }
  assert.deepEqual(labels, ['Record volume automation (touch)', 'Record volume automation (latch)', 'Record volume automation (write)'])
  const pts = findLane(project.getState().project.music as MusicSection, ref)!.points
  // the last gesture (write) keeps writing while the transport runs, so the held value at release is a point too
  assert.deepEqual(pts.filter((p) => p.pos >= 1000 && p.pos <= 4000).map((p) => [p.pos, p.v]), [[1000, -3], [2000, -9], [3000, -12], [4000, -12]])
  // three gestures, three undo steps, then the original lane
  for (let i = 0; i < 3; i++) assert.equal(project.undoScope('music'), true)
  assert.deepEqual(findLane(project.getState().project.music as MusicSection, ref)!.points.map((p) => p.pos), [0, 48000])
  // stopped transport or read mode: the control changes the setting (not recorded)
  ctl.setAutomationMode('t1', 'touch')
  assert.equal(ctl.laneValue(ref, -3), false)
  transport.setMusicPlaying(true)
  ctl.setAutomationMode('t1', 'read')
  assert.equal(ctl.laneValue(ref, -3), false)
  transport.setMusicPlaying(false)
})

test('cp2: a gesture on a lane that does not exist yet creates it in the same step', async () => {
  const { project, ctl, transport, load } = await stores()
  load(base())
  const ref = { target: 't2', prop: 'pan' as const }
  ctl.setAutomationMode('t2', 'touch')
  transport.setMusicPlayhead(500)
  transport.setMusicPlaying(true)
  ctl.laneValue(ref, 0.5)
  transport.setMusicPlayhead(900)
  ctl.laneValue(ref, -0.25)
  ctl.laneRelease(ref)
  transport.setMusicPlaying(false)
  const lane = findLane(project.getState().project.music as MusicSection, ref)
  assert.ok(lane)
  assert.equal(lane.points.length, 2)
  assert.equal(project.getState().undoLabel, 'Record pan automation (touch)')
  ctl.setAutomationMode('t2', 'read')
})

test('cp3: the slot menu entries create a dry/wet lane and a parameter lane (one undo step each, never twice)', async () => {
  const { project, ctl, load } = await stores()
  load(base())
  const entries = automateSlotEntries('t1', 'slotA', false, [{ id: 7, name: 'Cutoff' }])
  assert.deepEqual(entries.map((e) => e.label), ['Automate dry/wet', 'Automate Cutoff'])
  assert.deepEqual(automateSlotEntries('t1', 'slotA', true).map((e) => e.label), ['Automate level'])
  assert.equal(ctl.hasAutomationLane(entries[0].lane), false, 'slot menu entry unchecked before the lane exists')
  for (const e of entries) assert.equal(ctl.addAutomationLane(e.lane), null)
  assert.equal(ctl.hasAutomationLane(entries[0].lane), true, 'slot menu entry checked once the lane exists (FIX-DAW-E7d-review)')
  const s = project.getState().project.music as MusicSection
  const mix = findLane(s, entries[0].lane)
  const param = findLane(s, entries[1].lane)
  assert.ok(mix && param)
  assert.equal(mix.prop, 'pluginMix')
  assert.deepEqual(mix.param, { slot: 'slotA' })
  assert.equal(mix.points[0].v, 1, 'a slot without a stored mix starts fully wet')
  assert.equal(param.prop, 'pluginParam')
  assert.deepEqual(param.param, { slot: 'slotA', id: 7 })
  assert.equal(ctl.addAutomationLane(entries[0].lane), null)
  assert.equal((project.getState().project.music as MusicSection).automation!.length, 2, 'an existing lane is kept, not doubled')
})
