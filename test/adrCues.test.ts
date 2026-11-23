import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addCue, attachTake, cueWindow, estimateAlignment, parseAdr, removeCue, setAlignment, sortedCues, updateCue, AdrError } from '../src/shared/music/adrCues'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicSection } from '../src/shared/music/model'

const cue = (id: string, inS = 1000, outS = 5000) => ({ id, character: 'ANNA', line: 'Hello there.', inSample: inS, outSample: outS })

test('cue validation: finite, ordered, bounded text', () => {
  assert.throws(() => parseAdr({ cues: [cue('a', 5, 5)] }), AdrError)
  assert.throws(() => parseAdr({ cues: [{ ...cue('a'), inSample: Number.NaN }] }), AdrError)
  assert.throws(() => parseAdr({ cues: [{ ...cue('a'), inSample: -1 }] }), AdrError)
  assert.throws(() => parseAdr({ cues: [{ ...cue('a'), character: '' }] }), AdrError)
  assert.throws(() => parseAdr({ cues: [{ ...cue('a'), line: 'x\u0000y' }] }), AdrError)
  assert.throws(() => parseAdr({ cues: [cue('a'), cue('a')] }), AdrError)
  assert.throws(() => parseAdr({ cues: [cue('bad id')] }), AdrError)
  assert.equal(parseAdr({ cues: [{ ...cue('a'), line: '' }] }).cues[0].line, '')
})

test('add, edit, remove keep the input unchanged', () => {
  const s0 = addCue(undefined, cue('a'))
  const frozen = JSON.stringify(s0)
  const s1 = updateCue(s0, 'a', { line: 'Changed', status: 'approved' })
  assert.equal(JSON.stringify(s0), frozen)
  assert.equal(s1.cues[0].line, 'Changed')
  assert.throws(() => updateCue(s1, 'zz', { line: 'x' }), AdrError)
  assert.equal(removeCue(s1, 'a').cues.length, 0)
  assert.throws(() => updateCue(s1, 'a', { outSample: 0 }), AdrError)
})

test('takes bind to one cue only; alignment needs a held take and can be cleared', () => {
  let s = addCue(addCue(undefined, cue('a')), cue('b', 6000, 9000))
  s = attachTake(s, 'a', 't1')
  assert.equal(s.cues[0].status, 'recorded')
  assert.throws(() => attachTake(s, 'b', 't1'), AdrError)
  assert.throws(() => setAlignment(s, 'a', { takeId: 'other', offsetSamples: 64, score: 0.9 }), AdrError)
  s = setAlignment(s, 'a', { takeId: 't1', offsetSamples: -128, score: 0.8 })
  assert.equal(s.cues[0].alignment?.offsetSamples, -128)
  s = setAlignment(s, 'a', null)
  assert.equal('alignment' in s.cues[0], false)
})

test('sorted by picture position; cue window clamps the pre-roll at 0', () => {
  const s = parseAdr({ cues: [cue('b', 9000, 9500), cue('a', 100, 200)] })
  assert.deepEqual(sortedCues(s).map((c) => c.id), ['a', 'b'])
  assert.deepEqual(cueWindow({ inSample: 100, outSample: 200 }, 500), { loopStart: 0, punchIn: 100, punchOut: 200 })
  assert.deepEqual(cueWindow({ inSample: 4000, outSample: 5000 }, 1000), { loopStart: 3000, punchIn: 4000, punchOut: 5000 })
  assert.throws(() => cueWindow({ inSample: 1, outSample: 2 }, -1), AdrError)
})

test('estimateAlignment finds the offset of a delayed take and never changes inputs', () => {
  const n = 64 * 400
  const orig = new Float32Array(n)
  for (let i = 0; i < n; i++) orig[i] = Math.abs(Math.sin(i / 900)) * (i % 7000 < 3500 ? 1 : 0.05) * Math.sin(i / 3)
  const delay = 64 * 20
  const take = new Float32Array(n)
  take.set(orig.subarray(0, n - delay), delay) // the take is `delay` samples late, so it must move earlier by `delay`
  const origCopy = orig.slice()
  const r = estimateAlignment(orig, take, 64 * 60)!
  assert.equal(r.offsetSamples, -delay)
  assert.ok(r.score > 0.9)
  assert.deepEqual(orig, origCopy)
  assert.equal(estimateAlignment(new Float32Array(n), take, 640), null)
  assert.equal(estimateAlignment(new Float32Array(10), take, 640), null)
})

test('setAdr command: additive, undoable data, empty removes the key, old projects byte-stable', () => {
  const base = emptyMusicSection()
  const before = JSON.stringify(base)
  const r = applyMusicCommand(base, { op: 'setAdr', adr: { cues: [cue('a')] } })
  assert.ok(r.ok)
  if (!r.ok) return
  assert.equal(r.section.adr?.cues.length, 1)
  const again = readMusic(JSON.parse(JSON.stringify(r.section)))
  assert.equal(again.status, 'ok')
  const cleared = applyMusicCommand(r.section, { op: 'setAdr', adr: { cues: [] } })
  assert.ok(cleared.ok && !('adr' in cleared.section))
  assert.equal(JSON.stringify((cleared as { section: MusicSection }).section), before)
  const noop = applyMusicCommand(base, { op: 'setAdr', adr: null })
  assert.ok(noop.ok)
  assert.equal(JSON.stringify((noop as { section: MusicSection }).section), before)
  const bad = applyMusicCommand(base, { op: 'setAdr', adr: { cues: [{ ...cue('a'), takeIds: ['ghost'] }] } })
  assert.equal(bad.ok, false)
  const corrupt = applyMusicCommand(base, { op: 'setAdr', adr: { cues: [cue('a', 9, 3)] } })
  assert.equal(corrupt.ok, false)
})
