import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { addVcaCommand, applyVcas, readVcas } from '../src/shared/music/vca'
import { addMacroCommand, editMacroTargetCommand, macroKindRange, macroTargetValue, moveMacroCommand, readMacros } from '../src/shared/music/macros'
import { findLane, newLaneCommand, staticValue } from '../src/shared/music/automationControl'
import { buildAutomationSnapshot, snapshotValueAt } from '../src/shared/music/automationSnapshot'

const must = (s: MusicSection | undefined, c: MusicCommand | null): MusicSection => {
  assert.ok(c, 'command built')
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}

function base(): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'dr', name: 'Drums' })
  s = must(s, { op: 'addTrack', id: 'bs', name: 'Bass' })
  s = must(s, { op: 'setTrack', id: 'dr', gainDb: -6 })
  return must(s, addVcaCommand(s, { id: 'r', name: 'Rhythm', members: ['dr'] }))
}

test('"Automate VCA level" creates the VCA volume lane in one step; a point on it moves only the members', () => {
  const s0 = base()
  const ref = { target: 'r', prop: 'volume' as const }
  // the menu entry's path: addAutomationLane -> newLaneCommand(section, ref, id, staticValue, playhead)
  assert.equal(staticValue(s0, ref), 0, 'a new VCA lane starts at 0 dB (no jump)')
  let s = must(s0, newLaneCommand(s0, ref, 'rv', staticValue(s0, ref), 0))
  assert.equal(findLane(s, ref)?.id, 'rv')
  assert.equal(newLaneCommand(s, ref, 'rv2', 0, 0), null, 'one lane per VCA: the entry then shows "Level lane shown"')
  // the lane's double-click path in the arrangement
  const created = s
  s = must(s, { op: 'automationAddPoint', curveId: 'rv', pos: 48000, v: -12, e: { k: 'linear' } })
  // the music undo restores the previous section object (one command = one step): the lane is back to one point
  assert.equal(created.automation?.find((c) => c.id === 'rv')?.points.length, 1)
  const snap = buildAutomationSnapshot(applyVcas(s), { gen: 1 })
  const dr = snap.lanes.find((l) => l.track === 'dr')
  assert.ok(dr, 'the member gets the VCA lane')
  assert.equal(snapshotValueAt(dr.pts, 0), 0)
  assert.equal(snapshotValueAt(dr.pts, 24000), -6)
  assert.equal(snapshotValueAt(dr.pts, 48000), -12)
  assert.equal(snap.lanes.some((l) => l.track === 'bs'), false, 'a track outside the VCA is not touched')
  assert.equal(snap.lanes.some((l) => l.track === 'r'), false, 'the VCA lane itself never reaches the engine')
  assert.equal(applyVcas(s).tracks.find((t) => t.id === 'dr')?.gainDb, -6, 'the member fader is unchanged')
})

test('a new macro can start at 100 % (the levels its targets hold): a small move does not jump the mix', () => {
  let s = base()
  s = must(s, addMacroCommand(s, { id: 'm1', name: 'Fade', value: 1, targets: [{ kind: 'gainDb', id: 'dr', min: -30, max: -6 }] }))
  assert.equal(readMacros(s)[0].value, 1)
  s = must(s, moveMacroCommand(s, 'm1', 0.99))
  assert.ok(Math.abs((s.tracks.find((t) => t.id === 'dr')?.gainDb ?? 0) - -6.24) < 1e-9)
  assert.equal(readMacros(must(base(), addMacroCommand(base(), { id: 'm2', name: 'X' })))[0].value, 0, 'default stays 0')
})

test('macro target range: kind, min and max edit in one undo step and the macro moves to the new range', () => {
  let s = base()
  s = must(s, addMacroCommand(s, { id: 'm1', name: 'Fade', targets: [{ kind: 'gainDb', id: 'dr', min: -30, max: -6 }, { kind: 'vcaGain', id: 'r', min: -10, max: 0 }] }))
  const before = s
  const edit = editMacroTargetCommand(s, 'm1', 0, { min: -20 })
  assert.equal(edit?.op, 'setMacros', 'one command = one undo step')
  assert.equal((edit as { label?: string }).label, 'Change macro range')
  s = must(s, edit)
  assert.deepEqual(readMacros(s)[0].targets[0], { kind: 'gainDb', id: 'dr', min: -20, max: -6 })
  assert.deepEqual(readMacros(before)[0].targets[0], { kind: 'gainDb', id: 'dr', min: -30, max: -6 }, 'undo restores the previous section')
  // the edit alone does not move the mix
  assert.equal(s.tracks.find((t) => t.id === 'dr')?.gainDb, -6)
  // the macro now sweeps the new range
  s = must(s, moveMacroCommand(s, 'm1', 0))
  assert.equal(s.tracks.find((t) => t.id === 'dr')?.gainDb, -20)
  s = must(s, moveMacroCommand(s, 'm1', 0.5))
  assert.equal(s.tracks.find((t) => t.id === 'dr')?.gainDb, -13)
  assert.equal(readVcas(s)[0].gainDb, -5)
  // values clamp to the kind's range; min above max turns the value down
  s = must(s, editMacroTargetCommand(s, 'm1', 0, { max: 99 }))
  assert.equal(readMacros(s)[0].targets[0].max, macroKindRange('gainDb').max)
  const inv = editMacroTargetCommand(s, 'm1', 1, { min: 0, max: -10 })
  assert.ok(inv)
  assert.equal(macroTargetValue(readMacros(must(s, inv))[0].targets[1], 1), -10)
  // level -> pan starts from the full pan sweep; a VCA target cannot become a pan
  s = must(s, editMacroTargetCommand(s, 'm1', 0, { kind: 'pan' }))
  assert.deepEqual(readMacros(s)[0].targets[0], { kind: 'pan', id: 'dr', min: -1, max: 1 })
  s = must(s, editMacroTargetCommand(s, 'm1', 0, { max: 5 }))
  assert.equal(readMacros(s)[0].targets[0].max, 1)
  assert.equal(editMacroTargetCommand(s, 'm1', 1, { kind: 'pan' }), null)
  assert.equal(editMacroTargetCommand(s, 'm1', 1, { kind: 'gainDb' }), null)
  assert.equal(editMacroTargetCommand(s, 'm1', 7, { min: 0 }), null)
  assert.equal(editMacroTargetCommand(s, 'nope', 0, { min: 0 }), null)
  // NaN input keeps the stored value
  const keep = must(s, editMacroTargetCommand(s, 'm1', 0, { min: Number.NaN }))
  assert.equal(readMacros(keep)[0].targets[0].min, -1)
})
