import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deriveRequires, newerFileReason, normalizeProject, KNOWN_FEATURES } from '../src/shared/montage/migrate'
import { addAngle, addGroup, addSwitch, angleState, cleanMulticam, removeAngle, removeGroup, setAngleOffset, setReferenceAudio, MULTICAM_FEATURE } from '../src/shared/oplayer/multicam'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'
import type { MulticamGroup } from '../src/shared/montage/model'

function build(n: number): MulticamGroup[] {
  let groups: MulticamGroup[] | undefined
  const g = addGroup(groups, 'Gig')!
  groups = g.groups
  for (let i = 0; i < n; i++) groups = addAngle(groups, g.id, `src${i}`, { offset: i * 0.5 - 1 })!.groups
  groups = addSwitch(groups, g.id, 2, 'a1')?.groups ?? groups
  return groups!
}

function project(multicam: unknown, version = 4): Parameters<typeof normalizeProject>[0] {
  const p = normalizeProject({ version: 4, media: [], audio: [], render: { ...DEFAULT_RENDER_SETTINGS } })
  return { ...p, version, arrangement: { ...p.arrangement, multicam } as never } as never
}

for (const n of [1, 2, 9, 32]) {
  test(`multicam ${n} angles: serialize, normalize and undo are lossless`, () => {
    const groups = build(n)
    const json = JSON.stringify(groups)
    assert.deepEqual(JSON.parse(json), groups)
    assert.deepEqual(cleanMulticam(JSON.parse(json)), groups)
    const p = normalizeProject(project(JSON.parse(json)))
    assert.deepEqual(p.arrangement.multicam, groups)
    assert.deepEqual(normalizeProject(JSON.parse(JSON.stringify(p))).arrangement.multicam, groups)
    assert.deepEqual(deriveRequires(p).filter((f) => f === MULTICAM_FEATURE), [MULTICAM_FEATURE])
    // "undo" = the previous snapshot; ops never mutate it.
    const before = JSON.stringify(groups)
    const after = removeAngle(groups, groups[0].id, 'a1')
    assert.equal(JSON.stringify(groups), before)
    assert.equal(after?.[0].angles.length, n - 1)
    assert.equal(after?.[0].switches.length, 0)
  })
}

test('no multicam: no field, no requires', () => {
  const p = normalizeProject(project(undefined))
  assert.equal('multicam' in p.arrangement, false)
  assert.equal(deriveRequires(p).includes(MULTICAM_FEATURE), false)
})

test('unknown fields are kept; junk, duplicates and dangling references are repaired', () => {
  const out = cleanMulticam([
    { id: 'mc1', name: ' ', future: { x: 1 }, referenceAudioAngleId: 'nope', angles: [{ id: 'a1', sourceId: 's', offset: 1e9, extra: 'k' }, { id: 'a1', sourceId: 't' }, { id: 'a2' }, 7], switches: [{ id: 's1', at: 3, angleId: 'a1', hint: 1 }, { id: 's2', at: 1, angleId: 'gone' }, { id: 's3', at: -5, angleId: 'a1' }] },
    { id: 'mc1', angles: [] },
    null
  ])!
  assert.equal(out.length, 1)
  assert.deepEqual(out[0].future, { x: 1 })
  assert.equal(out[0].name, 'mc1')
  assert.equal('referenceAudioAngleId' in out[0], false)
  assert.equal(out[0].angles.length, 1)
  assert.equal(out[0].angles[0].offset, 86_400)
  assert.equal(out[0].angles[0].extra, 'k')
  assert.deepEqual(out[0].switches.map((s) => [s.id, s.at]), [['s3', 0], ['s1', 3]])
  assert.equal(out[0].switches[1].hint, 1)
  assert.equal(cleanMulticam([]), undefined)
  assert.equal(cleanMulticam('x'), undefined)
})

test('absent / offline sources get an explicit state, never a substitute', () => {
  const a = { sourceId: 'x' }
  assert.equal(angleState(a, new Set(['x'])), 'ready')
  assert.equal(angleState(a, new Set(['y'])), 'absent')
  assert.equal(angleState(a, new Set(['x']), new Set()), 'offline')
  const g = build(2)
  const stored = normalizeProject(project(g)).arrangement.multicam!
  assert.equal(stored[0].angles[0].sourceId, 'src0') // source id untouched although no media item exists
})

test('ops: reference audio, offsets, switches and stable ids', () => {
  let g = build(3)
  assert.equal(g[0].referenceAudioAngleId, 'a1')
  g = setReferenceAudio(g, 'mc1', 'a3')!
  assert.equal(g[0].referenceAudioAngleId, 'a3')
  assert.equal(setReferenceAudio(g, 'mc1', 'zzz')![0].referenceAudioAngleId, 'a3')
  g = setReferenceAudio(g, 'mc1', null)!
  assert.equal('referenceAudioAngleId' in g[0], false)
  g = setAngleOffset(g, 'mc1', 'a2', -2.5)!
  assert.equal(g[0].angles[1].offset, -2.5)
  assert.equal(setAngleOffset(g, 'mc1', 'a2', NaN), g)
  assert.equal(addSwitch(g, 'mc1', 1, 'zzz'), null)
  g = addSwitch(g, 'mc1', 0.5, 'a3', 'video')!.groups
  assert.deepEqual(g[0].switches.map((s) => s.at), [0.5, 2])
  g = removeAngle(g, 'mc1', 'a2')!
  assert.equal(addAngle(g, 'mc1', 'new')!.angleId, 'a2') // free id reused only after removal
  assert.equal(removeGroup(g, 'mc1'), undefined)
})

test('requires-features: a build that knows multicam saves; an older one refuses', () => {
  assert.ok(KNOWN_FEATURES.includes(MULTICAM_FEATURE))
  assert.equal(newerFileReason({ version: 4, requires: [MULTICAM_FEATURE] }), null)
  assert.match(newerFileReason({ version: 4, requires: [MULTICAM_FEATURE, 'future-thing'] })!, /future-thing/)
  assert.match(newerFileReason({ version: 5 })!, /newer/)
})
