import test from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, commandLabel, readMusic, type MusicCommand } from '../src/shared/music/model'
import { drumPatternEvents, validateDrumPattern } from '../src/shared/music/drumPattern'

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

test('conversion: a MIDI clip on a drum track has the same notes and ticks as drumPatternEvents for the seed', () => {
  let s = run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 8, stepTicks: 120 })
  s = run(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick', pitch: 36 } })
  s = run(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'snare', name: 'Snare', pitch: 38 } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: { on: true, ratchet: 2 } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 2, patch: { on: true, probability: 50 } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 4, patch: { on: true } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'snare', index: 4, patch: { on: true, velocity: 90 } })
  s = run(s, { op: 'addDrumTrack', id: 'drums', name: 'Drums' })
  s.drumSeed = 'fixed'
  const pattern = validateDrumPattern(s.drumPatterns && (s.drumPatterns as unknown[])[0])
  const expected = drumPatternEvents(pattern, { seed: 'fixed|beat-1', cycle: 0 })
  const converted = run(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'clip-1', startTick: 960 })
  const clip = (converted.midi as { clips: Array<{ id: string; startTick: number; lengthTicks: number; notes: Array<{ tick: number; pitch: number; velocity: number }> }> }).clips[0]!
  assert.equal(clip.startTick, 960)
  assert.equal(clip.lengthTicks, 8 * 120)
  assert.equal(clip.notes.length, expected.length)
  assert.deepEqual(clip.notes.map((n) => [clip.startTick + n.tick, n.pitch, n.velocity]), expected.map((e) => [960 + e.tick, e.pitch, e.velocity]))
  // Same seed, same cycle: converting again (another clip id) gives the same notes.
  const again = run(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'clip-2', startTick: 0 })
  const second = (again.midi as { clips: Array<{ notes: unknown[] }> }).clips[0]!
  assert.deepEqual(second.notes, clip.notes)
})

test('conversion refuses a non-drum track, an existing clip id, an empty pattern and a missing pattern', () => {
  let s = run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 4, stepTicks: 120 })
  s = run(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick', pitch: 36 } })
  s = run(s, { op: 'addDrumTrack', id: 'drums', name: 'Drums' })
  s = run(s, { op: 'addMidiTrack', id: 'keys', name: 'Keys' })
  const empty = applyMusicCommand(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'c', startTick: 0 })
  assert.equal(empty.ok, false)
  if (!empty.ok) assert.match(empty.reason, /no hits/)
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: { on: true } })
  const wrongTrack = applyMusicCommand(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'keys', clipId: 'c', startTick: 0 })
  assert.equal(wrongTrack.ok, false)
  if (!wrongTrack.ok) assert.match(wrongTrack.reason, /drum track/)
  assert.equal(applyMusicCommand(s, { op: 'drumPatternToMidiClip', patternId: 'nope', trackId: 'drums', clipId: 'c', startTick: 0 }).ok, false)
  const first = run(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'c', startTick: 0 })
  const dup = applyMusicCommand(first, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'c', startTick: 480 })
  assert.equal(dup.ok, false)
  if (!dup.ok) assert.match(dup.reason, /exists/)
  assert.equal(commandLabel({ op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'c', startTick: 0 }), 'Convert drum pattern to MIDI clip')
})

test('DAW-D14 repeat: one clip holds N consecutive cycles, equal to the cycles in order; the pattern is not changed; tempo does not move ticks', () => {
  let s = run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 4, stepTicks: 120 })
  s = run(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick', pitch: 36 } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: { on: true, probability: 50 } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 3, patch: { on: true } })
  s = run(s, { op: 'addDrumTrack', id: 'drums', name: 'Drums' })
  s.drumSeed = 'fixed'
  const before = JSON.stringify(s.drumPatterns)
  const pattern = validateDrumPattern((s.drumPatterns as unknown[])[0])
  const expected: Array<[number, number, number]> = []
  // Cycle c of the pattern starts at c * 480 ticks; the clip starts at cycle 0, so the event ticks are already clip-relative.
  for (let c = 0; c < 3; c++) for (const e of drumPatternEvents(pattern, { seed: 'fixed|beat-1', cycle: c })) expected.push([e.tick, e.pitch, e.velocity])
  const converted = run(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'c3', startTick: 0, repeat: 3 })
  const clip = (converted.midi as { clips: Array<{ lengthTicks: number; notes: Array<{ tick: number; pitch: number; velocity: number }> }> }).clips[0]!
  assert.equal(clip.lengthTicks, 3 * 480)
  assert.deepEqual(clip.notes.map((n) => [n.tick, n.pitch, n.velocity]), expected)
  assert.equal(JSON.stringify(converted.drumPatterns), before, 'the source pattern is never changed by converting it')
  const tempo = run(converted, { op: 'setTempo', tick: 0, bpm: 140 })
  assert.deepEqual((tempo.midi as { clips: unknown[] }).clips, (converted.midi as { clips: unknown[] }).clips, 'a tempo change leaves the clip in ticks untouched')
  for (const bad of [0, 17, 1.5]) {
    const r = applyMusicCommand(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'c', startTick: 0, repeat: bad })
    assert.equal(r.ok, false, `repeat ${bad} is refused`)
  }
})

function drumSetup(): Record<string, unknown> {
  let s = run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 4, stepTicks: 120 })
  s = run(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick', pitch: 36 } })
  s = run(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'snare', name: 'Snare', pitch: 38 } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'kick', index: 0, patch: { on: true, velocity: 110 } })
  s = run(s, { op: 'setDrumStep', patternId: 'beat-1', rowId: 'snare', index: 2, patch: { on: true, velocity: 80 } })
  return run(s, { op: 'addDrumTrack', id: 'drums', name: 'Drums' })
}
type Step = { on: boolean; velocity: number }
const stepsOf = (s: Record<string, unknown>) => (s.drumPatterns as Array<{ rows: Array<{ steps: Step[] }> }>)[0]!.rows.map((r) => r.steps.map((x) => [x.on, x.velocity]))

test('DAW-D14b clip back to pattern: on/velocity steps are recovered; the clip is unchanged', () => {
  const s = drumSetup()
  const withClip = run(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'c1', startTick: 0 })
  // Clear the steps on a second pattern, then read the clip into it.
  let t = run(withClip, { op: 'addDrumPattern', id: 'beat-2', length: 4, stepTicks: 120 })
  t = run(t, { op: 'addDrumRow', patternId: 'beat-2', row: { id: 'k', name: 'K', pitch: 36 } })
  t = run(t, { op: 'addDrumRow', patternId: 'beat-2', row: { id: 's', name: 'S', pitch: 38 } })
  const back = run(t, { op: 'midiClipToDrumPattern', patternId: 'beat-2', clipId: 'c1' }) as { drumPatterns: Array<{ rows: Array<{ steps: Step[] }> }>; midi: unknown }
  assert.deepEqual(back.drumPatterns[1]!.rows.map((r) => r.steps.map((x) => [x.on, x.velocity])), stepsOf(s))
  assert.equal(JSON.stringify(back.midi), JSON.stringify(t.midi))
  assert.equal(commandLabel({ op: 'midiClipToDrumPattern', patternId: 'beat-2', clipId: 'c1' }), 'Read MIDI clip into drum pattern')
})

test('DAW-D14b clip back to pattern refuses unknown pitch, off-grid notes and length mismatch; nothing changes', () => {
  const s = run(drumSetup(), { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'c1', startTick: 0 })
  const bad = (mut: (c: Record<string, any>) => void, re: RegExp) => {
    const copy = JSON.parse(JSON.stringify(s)) as Record<string, any>
    mut(copy.midi.clips[0])
    const r = applyMusicCommand(copy, { op: 'midiClipToDrumPattern', patternId: 'beat-1', clipId: 'c1' })
    assert.equal(r.ok, false)
    if (!r.ok) assert.match(r.reason, re)
  }
  bad((c) => { c.notes[0].pitch = 60 }, /no row/)
  bad((c) => { c.notes[0].tick = 30 }, /step grid/)
  bad((c) => { c.lengthTicks = 960 }, /cycle is 480/)
  assert.equal(applyMusicCommand(s, { op: 'midiClipToDrumPattern', patternId: 'beat-1', clipId: 'nope' }).ok, false)
})

test('DAW-D14b consolidate: contiguous clips of one pattern become one clip; a gap or other pattern stays; label', () => {
  let s = drumSetup()
  s = run(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'a', startTick: 0, cycle: 0 })
  s = run(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'b', startTick: 480, cycle: 1 })
  const one = run(s, { op: 'consolidateDrumClips', trackId: 'drums' }) as { midi: { clips: Array<{ id: string; lengthTicks: number; drumRepeat: number; notes: Array<{ tick: number; pitch: number }> }> } }
  assert.equal(one.midi.clips.length, 1)
  const c = one.midi.clips[0]!
  assert.equal(c.lengthTicks, 960)
  assert.equal(c.drumRepeat, 2)
  const direct = run(drumSetup(), { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'x', startTick: 0, repeat: 2 }) as { midi: { clips: Array<{ notes: Array<{ tick: number; pitch: number }> }> } }
  assert.deepEqual(c.notes.map((n) => [n.tick, n.pitch]), direct.midi.clips[0]!.notes.map((n) => [n.tick, n.pitch]))
  assert.equal(commandLabel({ op: 'consolidateDrumClips', trackId: 'drums' }), 'Consolidate drum clips')
  // Gap: second clip starts later, stays two.
  let gap = drumSetup()
  gap = run(gap, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'a', startTick: 0, cycle: 0 })
  gap = run(gap, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'b', startTick: 960, cycle: 1 })
  assert.equal(applyMusicCommand(gap, { op: 'consolidateDrumClips', trackId: 'drums' }).ok, false)
  // Different pattern: stays two.
  let other = run(drumSetup(), { op: 'addDrumPattern', id: 'beat-2', length: 4, stepTicks: 120 })
  other = run(other, { op: 'addDrumRow', patternId: 'beat-2', row: { id: 'k', name: 'K', pitch: 36 } })
  other = run(other, { op: 'setDrumStep', patternId: 'beat-2', rowId: 'k', index: 1, patch: { on: true } })
  other = run(other, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'a', startTick: 0 })
  other = run(other, { op: 'drumPatternToMidiClip', patternId: 'beat-2', trackId: 'drums', clipId: 'b', startTick: 480 })
  assert.equal(applyMusicCommand(other, { op: 'consolidateDrumClips', trackId: 'drums' }).ok, false)
})

test('DAW-D14c moveMidiClip: start moves, notes and drum link kept, pattern untouched, refusals, label', () => {
  let s = drumSetup()
  s = run(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'a', startTick: 0, cycle: 1, repeat: 2 })
  const before = (s.midi as { clips: Array<Record<string, unknown>> }).clips[0]!
  const moved = run(s, { op: 'moveMidiClip', id: 'a', startTick: 1920 }) as { midi: { clips: Array<Record<string, unknown>> }; drumPatterns: unknown }
  const after = moved.midi.clips[0]!
  assert.equal(after.startTick, 1920)
  assert.deepEqual({ ...after, startTick: 0 }, before)
  assert.equal(after.drumPatternId, 'beat-1')
  assert.equal(after.drumCycle, 1)
  assert.equal(after.drumRepeat, 2)
  assert.equal(JSON.stringify(moved.drumPatterns), JSON.stringify(s.drumPatterns))
  assert.equal(commandLabel({ op: 'moveMidiClip', id: 'a', startTick: 1 }), 'Move MIDI clip')
  const t = run(s, { op: 'addMidiTrack', id: 'keys', name: 'Keys' })
  assert.equal(applyMusicCommand(t, { op: 'moveMidiClip', id: 'a', startTick: 0, trackId: 'keys' }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'moveMidiClip', id: 'a', startTick: 2 ** 40 }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'moveMidiClip', id: 'a', startTick: -1 }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'moveMidiClip', id: 'nope', startTick: 0 }).ok, false)
})

test('DAW-D14d duplicateMidiClip: copy equals source except id/start/track, source and pattern untouched, refusals, label', () => {
  let s = drumSetup()
  s = run(s, { op: 'drumPatternToMidiClip', patternId: 'beat-1', trackId: 'drums', clipId: 'a', startTick: 0, cycle: 1, repeat: 2 })
  s = run(s, { op: 'addDrumTrack', id: 'drums2', name: 'Drums 2' })
  const clips = (r: unknown) => (r as { midi: { clips: Array<Record<string, unknown>> } }).midi.clips
  const d = run(s, { op: 'duplicateMidiClip', id: 'a', newId: 'b', startTick: 1920, trackId: 'drums2' })
  assert.equal(clips(d).length, 2)
  assert.deepEqual(clips(d).find((c) => c.id === 'a'), clips(s)[0])
  const copy = clips(d).find((c) => c.id === 'b')!
  assert.deepEqual({ ...copy, id: 'a', startTick: 0, trackId: 'drums' }, clips(s)[0])
  assert.equal(copy.startTick, 1920)
  assert.equal(copy.trackId, 'drums2')
  assert.equal(JSON.stringify((d as { drumPatterns: unknown }).drumPatterns), JSON.stringify(s.drumPatterns))
  assert.equal(commandLabel({ op: 'duplicateMidiClip', id: 'a', newId: 'b', startTick: 1 }), 'Duplicate MIDI clip')
  assert.equal(applyMusicCommand(s, { op: 'duplicateMidiClip', id: 'a', newId: 'a', startTick: 0 }).ok, false)
  const t = run(s, { op: 'addMidiTrack', id: 'keys', name: 'Keys' })
  assert.equal(applyMusicCommand(t, { op: 'duplicateMidiClip', id: 'a', newId: 'b', startTick: 0, trackId: 'keys' }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'duplicateMidiClip', id: 'a', newId: 'b', startTick: 2 ** 40 }).ok, false)
})

test('a stored drum pattern that breaks the rules makes the section fail validation (kept, not repaired)', () => {
  const s = JSON.parse(JSON.stringify(run(undefined, { op: 'addDrumPattern', id: 'beat-1', length: 4, stepTicks: 120 }))) as Record<string, any>
  s.drumPatterns.push({ ...s.drumPatterns[0], id: 'beat-1' })
  const r = applyMusicCommand(s, { op: 'addDrumRow', patternId: 'beat-1', row: { id: 'kick', name: 'Kick', pitch: 36 } })
  assert.equal(r.ok, false)
})
