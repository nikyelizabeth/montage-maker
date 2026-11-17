import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, readMusic, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { addVcaCommand, applyVcas, readVcas, setVcaCommand } from '../src/shared/music/vca'
import { addMacroCommand, editMacroCommand, macroListProblem, macroTargetValue, moveMacroCommand, pruneMacrosCommand, readMacros, removeMacroCommand } from '../src/shared/music/macros'

const must = (s: MusicSection | undefined, c: MusicCommand | null): MusicSection => {
  assert.ok(c)
  const r = applyMusicCommand(s, c)
  assert.equal(r.ok, true, r.ok ? '' : r.reason)
  return (r as { section: MusicSection }).section
}
const tr = (s: MusicSection, id: string) => s.tracks.find((t) => t.id === id)!

/** Fixture: Kick/Snare/Bass/Pad; VCA "Band" (parent) > VCA "Drums" (child, Kick+Snare) and Bass; Pad alone. */
function fixture(): MusicSection {
  let s = must(undefined, { op: 'addTrack', id: 'kick', name: 'Kick' })
  for (const [id, name] of [['snare', 'Snare'], ['bass', 'Bass'], ['pad', 'Pad']]) s = must(s, { op: 'addTrack', id, name })
  s = must(s, { op: 'setTrack', id: 'snare', gainDb: -4 })
  s = must(s, addVcaCommand(s, { id: 'band', name: 'Band', members: ['bass'] }))
  s = must(s, addVcaCommand(s, { id: 'drums', name: 'Drums', members: ['kick', 'snare'], parent: 'band' }))
  return s
}

test('fixture: nested groups + attributes play as expected, and survive save/load unchanged', () => {
  let s = fixture()
  s = must(s, setVcaCommand(s, 'band', { gainDb: -2 }))
  s = must(s, setVcaCommand(s, 'drums', { gainDb: 3, mute: true, attrs: { mute: false } }))
  const p = applyVcas(s)
  assert.equal(tr(p, 'kick').gainDb, 1)
  assert.equal(tr(p, 'snare').gainDb, -3)
  assert.equal(tr(p, 'bass').gainDb, -2)
  assert.equal(tr(p, 'pad').gainDb, 0)
  assert.equal(tr(p, 'kick').mute, false, 'mute attribute off: the Drums mute is not passed on')
  // the parent's mute still reaches the child VCA's members
  const pm = applyVcas(must(s, setVcaCommand(s, 'band', { mute: true })))
  assert.deepEqual(['kick', 'snare', 'bass', 'pad'].map((id) => tr(pm, id).mute), [true, true, true, false])
  // save/load: the music section is plain JSON; vcas and macros come back as they were
  s = must(s, addMacroCommand(s, { id: 'm1', name: 'Build', targets: [{ kind: 'gainDb', id: 'pad', min: -20, max: 0 }] }))
  const back = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(back.status, 'ok')
  const b = (back as { section: MusicSection }).section
  assert.deepEqual(readVcas(b), readVcas(s))
  assert.deepEqual(readMacros(b), readMacros(s))
})

test('a macro move sets every target linearly in one undo step', () => {
  let s = fixture()
  s = must(s, addMacroCommand(s, {
    id: 'lift', name: 'Lift', targets: [
      { kind: 'gainDb', id: 'pad', min: -24, max: 0 },
      { kind: 'pan', id: 'pad', min: -1, max: 1 },
      { kind: 'vcaGain', id: 'drums', min: -6, max: 6 }
    ]
  }))
  const before = s
  const mv = moveMacroCommand(s, 'lift', 0.75)!
  assert.equal(mv.op, 'batch', 'one command = one undo step')
  assert.equal((mv as { label: string }).label, 'Move Lift')
  s = must(s, mv)
  assert.equal(readMacros(s)[0].value, 0.75)
  assert.equal(tr(s, 'pad').gainDb, -6)
  assert.equal(tr(s, 'pad').pan, 0.5)
  assert.equal(readVcas(s).find((v) => v.id === 'drums')!.gainDb, 3)
  assert.equal(tr(applyVcas(s), 'snare').gainDb, -1, 'the VCA target moves the drums relative to their faders')
  // undo = the section before the step: nothing else changed
  assert.equal(tr(before, 'pad').gainDb, 0)
  assert.equal(readMacros(before)[0].value, 0)
  // ends of the range
  assert.equal(macroTargetValue({ kind: 'gainDb', id: 'x', min: -24, max: 0 }, 0), -24)
  assert.equal(macroTargetValue({ kind: 'gainDb', id: 'x', min: -24, max: 0 }, 2), 0, 'values outside 0..1 are clamped')
  // inverted range works (min > max)
  assert.equal(macroTargetValue({ kind: 'pan', id: 'x', min: 1, max: -1 }, 0.25), 0.5)
})

test('a locked target refuses the whole move; a deleted target is skipped and can be tidied', () => {
  let s = fixture()
  s = must(s, addMacroCommand(s, { id: 'm', name: 'M', targets: [{ kind: 'gainDb', id: 'pad', min: -10, max: 0 }, { kind: 'gainDb', id: 'bass', min: -10, max: 0 }] }))
  const locked = must(s, { op: 'setTrack', id: 'bass', locked: true })
  const r = applyMusicCommand(locked, moveMacroCommand(locked, 'm', 0.5)!)
  assert.equal(r.ok, false, 'never half-applied')
  s = must(s, { op: 'removeTrack', id: 'pad' })
  s = must(s, moveMacroCommand(s, 'm', 0.5))
  assert.equal(tr(s, 'bass').gainDb, -5)
  const tidy = pruneMacrosCommand(s)!
  s = must(s, tidy)
  assert.deepEqual(readMacros(s)[0].targets.map((t) => t.id), ['bass'])
  assert.equal(pruneMacrosCommand(s), null)
})

test('macro validation, edit and remove', () => {
  assert.equal(macroListProblem('x'), 'macros must be a list')
  assert.match(macroListProblem([{ id: 'a', name: 'A', value: 2, targets: [] }])!, /0\.\.1/)
  assert.match(macroListProblem([{ id: 'a', name: 'A', value: 0, targets: [{ kind: 'pan', id: 't', min: -2, max: 1 }] }])!, /out of bounds/)
  assert.match(macroListProblem([{ id: 'a', name: 'A', value: 0, targets: [{ kind: 'pan', id: 't', min: 0, max: 1 }, { kind: 'pan', id: 't', min: 0, max: 1 }] }])!, /set twice/)
  assert.match(macroListProblem([{ id: 'a', name: 'A', value: 0, targets: [{ kind: 'mute', id: 't', min: 0, max: 1 }] }])!, /target is invalid/)
  let s = fixture()
  s = must(s, addMacroCommand(s, { id: 'm', name: 'M' }))
  s = must(s, editMacroCommand(s, 'm', { name: 'Swell' }))
  assert.equal(readMacros(s)[0].name, 'Swell')
  s = must(s, removeMacroCommand(s, 'm'))
  assert.equal('macros' in s, false)
  assert.equal(moveMacroCommand(s, 'm', 0.5), null)
})
