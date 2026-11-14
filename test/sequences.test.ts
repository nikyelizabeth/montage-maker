import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, produce, produceWithPatches } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { deriveRequires, newerFileReason, normalizeProject, withRequires } from '../src/shared/montage/migrate'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import { listSequences, sequenceReferrers } from '../src/shared/oplayer/sequences'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type Project } from '../src/shared/types'

const ctx: OpsContext = { allowProtected: false, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }

function base(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30 }
  const r = { media: [], audio: [], render, panels: normalizePanels([], render.layout), seed: 1 }
  return { version: 4, ...r, arrangement: { ...generateArrangement(r as never), scenes: [], duration: 0 } } as Project
}

const batch = (op: string, args: Record<string, unknown>): Batch => ({ v: 1, label: op, ops: [{ id: 'o1', op, args }] })

function run(p: Project, op: string, args: Record<string, unknown>): Project {
  const b = batch(op, args)
  const plan = planBatch(p, b, 'user', ctx, 0)
  assert.ok(plan.ok, JSON.stringify(plan.outcomes.filter((o) => !o.ok)))
  return produce(p, (d) => applyProjectBatch(d, b, ctx))
}

function refused(p: Project, op: string, args: Record<string, unknown>): string {
  const plan = planBatch(p, batch(op, args), 'user', ctx, 0)
  assert.equal(plan.ok, false)
  return plan.outcomes.find((o) => !o.ok)?.error ?? plan.errors.join(' ')
}

test('old project without sequences: one primary sequence, no new fields, no requires', () => {
  const p = base()
  assert.deepEqual(listSequences(p), [{ id: 'main', name: 'Sequence 1', main: true }])
  const n = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.equal('sequences' in n, false)
  assert.equal('mainSequenceName' in n, false)
  assert.equal(deriveRequires(n).includes('sequences'), false)
})

test('create / rename / duplicate / remove are validated ops and each undoes exactly', () => {
  let p = base()
  p = run(p, 'sequence.create', { name: 'Trailer' })
  assert.deepEqual(p.sequences?.map((s) => [s.id, s.name]), [['seq2', 'Trailer']])
  p = run(p, 'sequence.create', { name: 'Trailer' })
  assert.deepEqual(p.sequences?.map((s) => s.name), ['Trailer', 'Trailer 2'])
  p = run(p, 'sequence.rename', { id: 'seq2', name: 'Teaser' })
  p = run(p, 'sequence.rename', { id: 'main', name: 'Main cut' })
  assert.equal(p.mainSequenceName, 'Main cut')
  assert.deepEqual(listSequences(p).map((s) => s.name), ['Main cut', 'Teaser', 'Trailer 2'])
  p = run(p, 'sequence.duplicate', { id: 'main' })
  assert.equal(p.sequences?.at(-1)?.name, 'Main cut copy')
  assert.notEqual(p.sequences?.at(-1)?.arrangement, p.arrangement)

  const b = batch('sequence.remove', { id: 'seq2' })
  const [after, , inverse] = produceWithPatches(p, (d) => applyProjectBatch(d, b, ctx))
  assert.deepEqual(after.sequences?.map((s) => s.id), ['seq3', 'seq4'])
  assert.deepEqual(applyPatches(after, inverse), p)
})

test('contents are independent: editing one sequence leaves the others untouched', () => {
  let p = run(base(), 'sequence.create', { name: 'A' })
  p = produce(p, (d) => {
    d.sequences![0].arrangement.duration = 12
    d.sequences![0].arrangement.markers = [{ id: 'm1', time: 1, name: 'x', color: '#ff0000' } as never]
  })
  p = run(p, 'sequence.duplicate', { id: 'seq2' })
  p = produce(p, (d) => {
    d.sequences![1].arrangement.duration = 99
  })
  assert.equal(p.sequences![0].arrangement.duration, 12)
  assert.equal(p.arrangement.duration, 0)
  assert.equal(p.sequences![1].arrangement.markers?.[0].id, 'm1')
})

test('removing is refused for the primary, an unknown id, and a referenced sequence; relinking then allows it', () => {
  let p = run(base(), 'sequence.create', { name: 'Inner' })
  assert.match(refused(p, 'sequence.remove', { id: 'main' }), /primary/)
  assert.match(refused(p, 'sequence.remove', { id: 'nope' }), /not in the project/)
  p = produce(p, (d) => {
    d.arrangement.scenes = [{ id: 's1', start: 0, duration: 1, panels: [{ id: 'p1', index: 0, clips: [{ id: 'c1', sourceId: null, start: 0, duration: 1, sequenceRef: 'seq2' }] }] } as never]
  })
  assert.deepEqual(sequenceReferrers(p, 'seq2'), ['main:c1'])
  assert.match(refused(p, 'sequence.remove', { id: 'seq2' }), /used by 1 clip/)
  assert.equal(p.sequences?.length, 1)
  p = produce(p, (d) => {
    delete d.arrangement.scenes[0].panels[0].clips[0].sequenceRef
  })
  assert.equal(run(p, 'sequence.remove', { id: 'seq2' }).sequences, undefined)
})

test('save-close-reopen keeps independent contents and unknown fields (timecode, reel, hash)', () => {
  let p = run(base(), 'sequence.create', { name: 'Conform' })
  p = produce(p, (d) => {
    const s = d.sequences![0]
    s.startTimecode = '01:00:00:00'
    s.reel = 'A001'
    s.sourceHash = 'sha256:abc'
    s.arrangement.duration = 7
  })
  const saved = JSON.parse(JSON.stringify(withRequires(p)))
  assert.deepEqual(saved.requires, ['sequences'])
  const back = normalizeProject(saved)
  assert.deepEqual(back.sequences, p.sequences)
  assert.equal(back.sequences![0].arrangement.duration, 7)
  assert.deepEqual(JSON.parse(JSON.stringify(normalizeProject(JSON.parse(JSON.stringify(back))))), JSON.parse(JSON.stringify(back)))
})

test('older builds are told not to save over a file with sequences; this build reads it', () => {
  const p = run(base(), 'sequence.create', { name: 'X' })
  assert.equal(newerFileReason(JSON.parse(JSON.stringify(withRequires(p)))), null)
  assert.match(newerFileReason({ version: 4, requires: ['sequences', 'future-thing'] }) ?? '', /future-thing/)
})

test('interrupted/damaged data: junk entries are dropped, duplicate ids and the primary id never collide, unreadable entries are kept', () => {
  const p = base()
  const raw = JSON.parse(JSON.stringify(p)) as Record<string, unknown>
  raw.sequences = [null, 7, { id: 'seq2', name: 'Ok', arrangement: p.arrangement }, { id: 'seq2', name: 'Dup' }, { id: 'main', name: 'Clash' }, { id: 'seq5', arrangement: 'broken', extra: 1 }]
  const n = normalizeProject(raw as never)
  assert.deepEqual(n.sequences?.map((s) => s.id), ['seq2', 'seq5'])
  assert.equal(n.sequences?.[1].extra, 1)
  assert.equal(n.sequences?.[1].name, 'seq5')
  const q = produce(n, (d) => {
    d.sequences!.push({ id: 'seq9', name: 'z', arrangement: d.arrangement })
  })
  assert.match(refused(q, 'sequence.duplicate', { id: 'seq5' }), /not in the project/)
  assert.equal(run(q, 'sequence.create', { name: 'New' }).sequences?.at(-1)?.id, 'seq3')
})
