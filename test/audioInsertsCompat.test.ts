// ARCH-builtin-fx-format-v2-g4: forward-compatible insert reader. Old-file fixtures load and save byte-identical; a chain made by a
// newer build (unknown type, appended parameters) loads, saves unchanged, plays bypassed and blocks the mix render; out-of-range
// values on KNOWN parameters are still refused (never clamped). Format note: planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  INSERT_PARAMS, MAX_FOREIGN_INSERT_PARAMS, chainProblem, changeInsert, copyChain, insertProblem, insertRequest, insertUnavailable, moveInsert, newInsert,
  removeInsert, type MusicInsert
} from '../src/shared/audioInserts'
import { validateGraphDescription } from '../src/shared/audioGraph'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { validateRequest } from '../src/shared/audioProtocol'
import { musicRenderRefusal } from '../src/shared/music/availability'
import { applyMusicCommand, readMusic, type MusicSection } from '../src/shared/music/model'
import { starterMusicSection } from '../src/shared/music/starter'

interface ChainFixture { tracks: MusicInsert[][]; master: MusicInsert[] }
const fixture = (name: string): ChainFixture => JSON.parse(fs.readFileSync(`test/fixtures/inserts/${name}`, 'utf8')) as ChainFixture

/** A starter section carrying the fixture's chains, as it would be stored in a project file. */
function sectionWith(f: ChainFixture): MusicSection {
  const s = starterMusicSection()
  f.tracks.forEach((c, i) => { s.tracks[i]!.inserts = c })
  s.master.inserts = f.master
  return s
}

/** Load the stored section and save it again (the project writer serialises the section as JSON). */
function loadSave(stored: MusicSection): { text: string; section: MusicSection } {
  const r = readMusic(JSON.parse(JSON.stringify(stored)))
  assert.equal(r.status, 'ok', r.status === 'corrupt' ? r.reason : r.status)
  if (r.status !== 'ok') throw new Error('not ok')
  return { text: JSON.stringify(r.section), section: r.section }
}

const chainsText = (s: MusicSection): string => JSON.stringify({ tracks: s.tracks.map((t) => t.inserts ?? null), master: s.master.inserts ?? null })

for (const name of ['chains-1.6.10.json', 'chains-newer.json']) {
  test(`${name}: loads and saves the chains byte-identical`, () => {
    const stored = sectionWith(fixture(name))
    const { text, section } = loadSave(stored)
    assert.equal(chainsText(section), chainsText(stored))
    // a second load/save cycle changes nothing either
    assert.equal(loadSave(section).text, text)
    // an unrelated edit (master gain) keeps every chain exactly as saved
    const g = applyMusicCommand(section, { op: 'setMaster', gainDb: -3 })
    assert.ok(g.ok, g.ok ? '' : g.reason)
    if (g.ok) assert.equal(chainsText(g.section), chainsText(stored))
  })
}

test('old 1.6.10 chains: nothing is unavailable, graph and render as before', () => {
  const s = sectionWith(fixture('chains-1.6.10.json'))
  assert.equal(s.tracks.flatMap((t) => t.inserts ?? []).some(insertUnavailable), false)
  assert.equal(musicRenderRefusal(s), null)
  const g = sectionToGraph(s, () => 1)
  assert.ok(g.ok)
  if (g.ok) assert.ok(g.value.tracks.flatMap((t) => t.inserts ?? []).every((x) => x.kind > 0))
})

test('newer chains: unavailable inserts are bypassed in the graph, the render refuses, saved data is untouched', () => {
  const s = sectionWith(fixture('chains-newer.json'))
  const [eq, sat, reverb] = s.tracks[0]!.inserts!
  assert.equal(insertUnavailable(eq!), false)
  assert.equal(insertUnavailable(sat!), true, 'unknown type')
  assert.equal(insertUnavailable(reverb!), true, 'known type with appended parameters')
  assert.equal(insertUnavailable(s.master.inserts![0]!), true)
  const before = JSON.stringify(s)
  const g = sectionToGraph(s, () => 1)
  assert.ok(g.ok, g.ok ? '' : g.error)
  if (!g.ok) return
  assert.ok(validateGraphDescription(g.value).ok)
  const chain = g.value.tracks.find((t) => t.id === s.tracks[0]!.id)!.inserts!
  assert.equal(chain[0]!.kind, 1, 'the known EQ still plays')
  assert.deepEqual(chain[1], { kind: 0, bypass: true, mix: 1, params: [] })
  assert.deepEqual(chain[2], { kind: 0, bypass: true, mix: 1, params: [] })
  assert.deepEqual(g.value.masterInserts?.[0], { kind: 0, bypass: true, mix: 1, params: [] })
  assert.match(musicRenderRefusal(s)!, /made with a newer version/)
  assert.equal(JSON.stringify(s), before, 'graph and refusal never change the saved section')
  // the live setInsert request for an unavailable position is a valid empty, bypassed position
  const req = insertRequest('t', 1, sat!)
  assert.equal(req.kind, 0)
  assert.ok(validateRequest({ ...req, id: 0 }).ok)
})

test('unavailable inserts can be moved, removed and copied, never changed', () => {
  const chain = fixture('chains-newer.json').tracks[0]!
  assert.equal(chainProblem(chain), null)
  const sat = chain[1]!
  assert.ok(!changeInsert(chain, sat.id, { bypass: true }).ok)
  assert.ok(!changeInsert(chain, 'n-reverb', { params: { 0: 0.4 } }).ok)
  assert.ok(!changeInsert(chain, 'n-reverb', { mix: 0.5 }).ok)
  const m = moveInsert(chain, sat.id, 0)
  assert.ok(m.ok)
  if (m.ok) assert.deepEqual(m.chain[0], sat, 'moved verbatim')
  const r = removeInsert(chain, sat.id)
  assert.ok(r.ok && r.chain.length === 2)
  const c = copyChain(chain, (i) => `c${i}`)
  assert.deepEqual({ ...c[1], id: sat.id }, sat, 'copied verbatim apart from the id')
  // the setInserts command (one undo step) keeps them as they are
  const s = starterMusicSection()
  const set = applyMusicCommand(s, { op: 'setInserts', target: s.tracks[0]!.id, inserts: chain })
  assert.ok(set.ok)
  if (set.ok) assert.equal(JSON.stringify(set.section.tracks[0]!.inserts), JSON.stringify(chain))
})

test('known parameters are still range-checked (never clamped); malformed newer inserts are refused', () => {
  const comp = newInsert('c1', 'compressor')
  assert.match(insertProblem({ ...comp, params: [5, 3, 10, 120, 6, 0] })!, /threshold out of range/)
  // appended parameters do not lift the range check of the known ones
  assert.match(insertProblem({ ...comp, params: [5, 3, 10, 120, 6, 0, 1] })!, /threshold out of range/)
  assert.equal(insertProblem({ ...comp, params: [-18, 3, 10, 120, 6, 0, 1, 2] }), null)
  assert.match(insertProblem({ ...comp, params: [-18, 3, 10] })!, /wrong number/, 'fewer parameters than the table')
  assert.match(insertProblem({ ...comp, params: [-18, 3, 10, 120, 6, 0, Number.NaN] })!, /out of range/)
  assert.match(insertProblem({ ...comp, params: [-18, 3, 10, 120, 6, 0, '1'] })!, /out of range/)
  const foreign = { id: 'f1', type: 'chorus', bypass: false, mix: 0.5, params: [1, 2] }
  assert.equal(insertProblem(foreign), null)
  assert.match(insertProblem({ ...foreign, mix: 2 })!, /dry\/wet/)
  assert.match(insertProblem({ ...foreign, bypass: 'no' })!, /bypass/)
  assert.match(insertProblem({ ...foreign, id: 'bad id!' })!, /insert id/)
  assert.match(insertProblem({ ...foreign, params: [Infinity] })!, /out of range/)
  assert.match(insertProblem({ ...foreign, params: Array(MAX_FOREIGN_INSERT_PARAMS + 1).fill(0) })!, /wrong number/)
  assert.equal(insertProblem({ ...foreign, params: Array(MAX_FOREIGN_INSERT_PARAMS).fill(0) }), null)
  for (const type of [7, '', '9lives', 'a b', 'x'.repeat(65), null]) assert.match(insertProblem({ ...foreign, type })!, /unknown insert type/, String(type))
  // a section with a malformed newer insert is still corrupt (kept unchanged, editing off), not repaired
  const s = starterMusicSection()
  s.tracks[0]!.inserts = [{ ...foreign, params: ['x'] } as unknown as MusicInsert]
  assert.equal(readMusic(JSON.parse(JSON.stringify(s))).status, 'corrupt')
  assert.equal(INSERT_PARAMS.reverb.length, 3, 'reverb table unchanged by this task')
})
