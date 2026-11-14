// FEATURE-convolution-reverb-user-ir: the user impulse-response reference stored next to a convolution reverb insert.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { chainFormatGrowsOnSave, changeInsert, copyChain, insertProblem, insertRequest, newInsert, type MusicInsert } from '../src/shared/audioInserts'
import { sectionRefs } from '../src/shared/audioPlayback'
import { CONV_IR_MAX_SECONDS, convIrFileAccepted, convIrOf, convIrRefusal, convIrState, sectionIrSources } from '../src/shared/music/convIr'
import { applyMusicCommand, readMusic, type MusicSection } from '../src/shared/music/model'
import type { MusicSource } from '../src/shared/music/sources'
import { starterMusicSection } from '../src/shared/music/starter'

interface ChainFixture { tracks: MusicInsert[][]; master: MusicInsert[] }
const fixture = (): ChainFixture => JSON.parse(fs.readFileSync('test/fixtures/inserts/chains-1.6.12-conv-user.json', 'utf8')) as ChainFixture
const src = (id: string, over: Partial<MusicSource> = {}): MusicSource => ({ id, ref: `C:\\irs\\${id}.wav`, name: `${id}.wav`, duration: 2.5, channels: 2, sampleRate: 44100, ...over })

function sectionWith(f: ChainFixture, sources: MusicSource[] = []): MusicSection {
  const s = starterMusicSection()
  f.tracks.forEach((c, i) => { s.tracks[i]!.inserts = c })
  s.master.inserts = f.master
  if (sources.length) s.sources = sources
  return s
}

test('the stored ir object round-trips byte-identical, unknown fields inside it included', () => {
  const stored = sectionWith(fixture(), [src('src-ir-hall'), src('src-ir-plate')])
  const r = readMusic(JSON.parse(JSON.stringify(stored)))
  assert.equal(r.status, 'ok')
  if (r.status !== 'ok') return
  assert.equal(JSON.stringify(r.section.tracks[0]!.inserts), JSON.stringify(stored.tracks[0]!.inserts))
  assert.equal(JSON.stringify(r.section.master.inserts), JSON.stringify(stored.master.inserts))
  assert.deepEqual(r.section.master.inserts![0]!['ir'], { source: 'src-ir-plate', laterField: 7 })
})

test('a reader that does not know ir (generic insert handling) keeps it: validation, edits, copies, engine request', () => {
  const ins = fixture().tracks[0]![0]!
  assert.equal(insertProblem(ins), null, 'ir never makes an insert invalid')
  const c = changeInsert([ins], ins.id, { mix: 0.5, params: { 1: 30 } })
  assert.ok(c.ok)
  if (c.ok) assert.deepEqual(c.chain[0]!['ir'], { source: 'src-ir-hall' })
  assert.deepEqual(copyChain([ins], () => 'x1')[0]!['ir'], { source: 'src-ir-hall' })
  // the eight-parameter layout is unchanged: the engine request carries only parameters
  assert.deepEqual(insertRequest('t', 0, ins).params, [1, 10, 100, 100, 0, 0, 0, 1])
  // backup-before-grow: a convolution reverb already grows the chain format (any ir rides on that)
  assert.equal(chainFormatGrowsOnSave({ tracks: [], master: {} }, { tracks: [{ inserts: [ins] }], master: {} }), true)
})

test('malformed ir: kept as saved, never corrupt, treated as no usable file (built-in plays, with a reason)', () => {
  const s = starterMusicSection()
  const bad = { ...newInsert('b1', 'convReverb'), params: [1, 0, 100, 100, 0, 0, 0, 1], ir: { source: 42 } } as MusicInsert
  s.tracks[0]!.inserts = [bad]
  const r = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(r.status, 'ok')
  if (r.status !== 'ok') return
  assert.deepEqual(r.section.tracks[0]!.inserts![0]!['ir'], { source: 42 })
  assert.equal(convIrOf(bad), null)
  const st = convIrState(bad, r.section)
  assert.equal(st.kind, 'fallback')
  for (const ir of [null, 'x', [1], { source: '' }, { source: 'y'.repeat(201) }]) assert.equal(convIrOf({ type: 'convReverb', ir }), null, JSON.stringify(ir))
  assert.equal(convIrOf({ type: 'reverb', ir: { source: 'a' } }), null, 'only the convolution reverb has an IR')
})

test('ir state: built-in, own file, and every fallback says why', () => {
  const f = fixture()
  const ins = f.tracks[0]![0]!
  assert.deepEqual(convIrState(f.master[0]!, { sources: [] }), { kind: 'builtin' }, 'source 0 = built-in even with a file kept')
  const ok = convIrState(ins, { sources: [src('src-ir-hall')] })
  assert.equal(ok.kind, 'user')
  const missing = convIrState(ins, { sources: [] })
  assert.ok(missing.kind === 'fallback' && /missing/.test(missing.reason))
  const none = convIrState({ ...ins, ir: undefined }, { sources: [] })
  assert.ok(none.kind === 'fallback' && /No impulse response/.test(none.reason))
  const long = convIrState(ins, { sources: [src('src-ir-hall', { duration: 13 })] })
  assert.ok(long.kind === 'fallback' && /at most 12 seconds/.test(long.reason) && /built-in space plays/.test(long.reason))
})

test('refusals: zero length, 3 channels, more than 4 channels, longer than 12 s; accepted layouts 1/2/4', () => {
  assert.match(convIrRefusal({ channels: 2, seconds: 0 })!, /no audio/)
  assert.match(convIrRefusal({ channels: 2, seconds: Number.NaN })!, /no audio/)
  assert.match(convIrRefusal({ channels: 3, seconds: 1 })!, /3 channels/)
  assert.match(convIrRefusal({ channels: 6, seconds: 1 })!, /6 channels/)
  assert.match(convIrRefusal({ channels: 2, seconds: CONV_IR_MAX_SECONDS + 0.01 })!, /at most 12 seconds/)
  for (const ch of [1, 2, 4]) assert.equal(convIrRefusal({ channels: ch, seconds: CONV_IR_MAX_SECONDS }), null)
  assert.ok(convIrFileAccepted('Hall.WAV') && convIrFileAccepted('a.aiff') && convIrFileAccepted('b.aif'))
  assert.ok(!convIrFileAccepted('c.mp3') && !convIrFileAccepted('wav'))
})

test('setInserts registers the IR source in the same undo step; refs name it by bare id (only when the file is chosen)', () => {
  const s = starterMusicSection()
  const ins = fixture().tracks[0]![0]!
  const r = applyMusicCommand(s, { op: 'setInserts', target: s.tracks[0]!.id, inserts: [ins], sources: [src('src-ir-hall'), src('src-ir-hall')] })
  assert.ok(r.ok, r.ok ? '' : r.reason)
  if (!r.ok) return
  assert.deepEqual(r.section.sources?.map((x) => x.id), ['src-ir-hall'])
  assert.deepEqual(sectionIrSources(r.section), ['src-ir-hall'])
  assert.equal(sectionRefs(r.section)['src-ir-hall'], 'C:\\irs\\src-ir-hall.wav')
  // the master reverb keeps a file but plays the built-in IR: its source is not loaded
  const m = applyMusicCommand(r.section, { op: 'setInserts', target: '@master', inserts: fixture().master, sources: [src('src-ir-plate')] })
  assert.ok(m.ok)
  if (m.ok) assert.deepEqual(sectionIrSources(m.section), ['src-ir-hall'])
})
