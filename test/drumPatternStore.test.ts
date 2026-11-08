import test from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, commandLabel, readMusic, type MusicCommand } from '../src/shared/music/model'

function run(raw: unknown, cmd: MusicCommand): Record<string, unknown> {
  const r = applyMusicCommand(raw, cmd)
  if (!r.ok) assert.fail(`refused: ${r.reason}`)
  return r.section as unknown as Record<string, unknown>
}

test('drum commands store patterns on the music section, undoable by label', () => {
  let s = run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 8, stepTicks: 120 })
  s = run(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick', pitch: 36 } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: { on: true } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: { ratchet: 3 } })
  const pattern = (s.drumPatterns as Array<{ rows: Array<{ steps: Array<Record<string, unknown>> }> }>)[0]!
  assert.deepEqual(pattern.rows[0]!.steps[0], { on: true, velocity: 100, probability: 100, ratchet: 3 })
  assert.equal(commandLabel({ op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: { on: false } }), 'Toggle drum step')
  assert.equal(commandLabel({ op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: { ratchet: 2 } }), 'Set drum step ratchet')
  assert.equal(commandLabel({ op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: { probability: 50 } }), 'Set drum step probability')
  assert.equal(commandLabel({ op: 'addDrumRow', patternId: 'beat-1', row: { id: 'x', name: 'X', pitch: 40 } }), 'Add drum row')
})

test('save, reopen and edit keep unknown fields on the pattern, row and step', () => {
  let s = run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 4, stepTicks: 120 })
  s = run(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'snare', name: 'Snare', pitch: 38 } })
  // Simulate a future build's fields written into the saved JSON.
  const saved = JSON.parse(JSON.stringify(s)) as Record<string, any>
  saved.drumPatterns[0].futurePattern = { keep: 1 }
  saved.drumPatterns[0].rows[0].futureRow = 'row'
  saved.drumPatterns[0].rows[0].steps[1].futureStep = [1, 2]
  const reopened = readMusic(saved)
  assert.equal(reopened.status, 'ok')
  const edited = run(saved, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'snare', index: 2, patch: { on: true, velocity: 90 } }) as Record<string, any>
  assert.deepEqual(edited.drumPatterns[0].futurePattern, { keep: 1 })
  assert.equal(edited.drumPatterns[0].rows[0].futureRow, 'row')
  assert.deepEqual(edited.drumPatterns[0].rows[0].steps[1].futureStep, [1, 2])
  assert.deepEqual(edited.drumPatterns[0].rows[0].steps[2], { on: true, velocity: 90, probability: 100, ratchet: 1 })
})

test('bad ratchet, probability and velocity are refused with a plain reason and nothing changes', () => {
  const base = run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 4, stepTicks: 120 })
  const withRow = run(base, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick', pitch: 36 } })
  const refuse = (patch: Record<string, unknown>, message: RegExp) => {
    const r = applyMusicCommand(withRow, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: patch as never })
    assert.equal(r.ok, false)
    if (!r.ok) assert.match(r.reason, message)
  }
  refuse({ ratchet: 5 }, /ratchet invalid/)
  refuse({ ratchet: 0 }, /ratchet invalid/)
  refuse({ probability: 101 }, /probability invalid/)
  refuse({ probability: 2.5 }, /probability invalid/)
  refuse({ velocity: 0 }, /velocity invalid/)
  refuse({ on: 'yes' }, /on flag invalid/)
  const unchanged = run(withRow, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: {} })
  assert.deepEqual(unchanged.drumPatterns, withRow.drumPatterns)
})

test('duplicate pattern and row ids, a missing pattern and an unknown row are refused', () => {
  const base = run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 4, stepTicks: 120 })
  const again = applyMusicCommand(base, { op: 'addDrumPattern', id: 'beat-1', length: 4, stepTicks: 120 })
  assert.equal(again.ok, false)
  const row = applyMusicCommand(base, { op: 'addDrumRow', patternId: 'nope', row: { id: 'k', name: 'K', pitch: 36 } })
  assert.equal(row.ok, false)
  const withRow = run(base, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick', pitch: 36 } })
  const dup = applyMusicCommand(withRow, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick 2', pitch: 37 } })
  assert.equal(dup.ok, false)
  const noRow = applyMusicCommand(withRow, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'hat', index: 0, patch: { on: true } })
  assert.equal(noRow.ok, false)
  const badIndex = applyMusicCommand(withRow, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 4, patch: { on: true } })
  assert.equal(badIndex.ok, false)
})

test('a stored drum pattern that breaks the rules makes the section fail validation (kept, not repaired)', () => {
  const s = JSON.parse(JSON.stringify(run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 4, stepTicks: 120 }))) as Record<string, any>
  s.drumPatterns.push({ ...s.drumPatterns[0], id: 'beat-1' })
  const r = applyMusicCommand(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick', pitch: 36 } })
  assert.equal(r.ok, false)
})
