import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { applyPatches, produce, produceWithPatches } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import type { ClipInstance, Sequence } from '../src/shared/montage/model'
import { deriveRequires, normalizeProject } from '../src/shared/montage/migrate'
import { compoundProblem, flattenCompounds, MAX_COMPOUND_DEPTH } from '../src/shared/oplayer/compound'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type Project } from '../src/shared/types'

const ctx: OpsContext = { allowProtected: false, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }

const clip = (id: string, start: number, extra: Partial<ClipInstance> = {}): ClipInstance => ({ id, sourceId: `m-${id}`, start, duration: 2, hold: 0, filter: 'none', in: 0.5, ...extra })

function base(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30 }
  const r = { media: [], audio: [], render, panels: normalizePanels([], render.layout), seed: 1 }
  const p = { version: 4, ...r, arrangement: { ...generateArrangement(r as never), scenes: [], duration: 0 } } as Project
  p.arrangement.scenes = [
    {
      id: 'sc1',
      start: 0,
      duration: 8,
      layout: {} as never,
      panels: [
        {
          id: 'p1',
          index: 0,
          mirrorOf: null,
          flip: 'none' as never,
          offset: 0,
          length: 8,
          passLength: 8,
          itemCount: 4,
          clips: [clip('a', 0), clip('b', 2, { effects: { clip: { brightness: 0.2 } } as never }), clip('c', 4), clip('d', 6)]
        }
      ]
    }
  ]
  p.arrangement.duration = 8
  return p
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
const lane = (p: Project): ClipInstance[] => p.arrangement.scenes[0].panels[0].clips
const hash = (c: ClipInstance): string => {
  const { start: _s, ...rest } = c
  return createHash('sha256').update(JSON.stringify(rest)).digest('hex')
}
const group = { scene: 'sc1', panel: 'p1', clips: ['b', 'c'] }

test('group, trim, move, effects on the whole, ungroup: children come back identical; each step undoes exactly', () => {
  const p0 = base()
  const kids = lane(p0).slice(1, 3)
  const kidHashes = kids.map(hash)

  const b = batch('compound.group', group)
  const [p1, , inv] = produceWithPatches(p0, (d) => applyProjectBatch(d, b, ctx))
  assert.deepEqual(applyPatches(p1, inv), p0)
  assert.deepEqual(lane(p1).map((c) => c.id), ['a', 'p1.c1', 'd'])
  const host = lane(p1)[1]
  assert.equal(host.sequenceRef, 'seq2')
  assert.equal(host.duration, 4)
  assert.equal(host.start, 2)
  assert.equal(p1.sequences![0].compound, true)
  assert.deepEqual(p1.sequences![0].arrangement.scenes[0].panels[0].clips.map((c) => [c.id, c.start]), [['b', 0], ['c', 2]])
  assert.ok(deriveRequires(p1).includes('sequences'))
  assert.equal(compoundProblem(p1), null)

  // Move the whole block (before 'a'), trim it, give the whole an effect: it is an ordinary clip.
  let p2 = run(p1, 'clip.move', { refs: [{ scene: 'sc1', panel: 'p1', clip: 'p1.c1' }], scene: 'sc1', panel: 'p1', before: 'a' })
  assert.deepEqual(lane(p2).map((c) => c.id), ['p1.c1', 'a', 'd'])
  p2 = run(p2, 'clip.trim', { ref: { scene: 'sc1', panel: 'p1', clip: 'p1.c1' }, duration: 3 })
  assert.equal(lane(p2)[0].duration, 3)
  p2 = produce(p2, (d) => {
    lane(d)[0].effects = { clip: { brightness: 0.5 } } as never
  })
  // The children inside are untouched by whole-block edits.
  assert.deepEqual(p2.sequences![0].arrangement.scenes[0].panels[0].clips.map(hash), kidHashes)

  // Ungroup: original child content (hash of everything but start), in order, at the block's place.
  const ub = batch('compound.ungroup', { scene: 'sc1', panel: 'p1', clip: 'p1.c1' })
  const [p3, , inv3] = produceWithPatches(p2, (d) => applyProjectBatch(d, ub, ctx))
  assert.deepEqual(applyPatches(p3, inv3), p2)
  assert.deepEqual(lane(p3).map((c) => c.id), ['b', 'c', 'a', 'd'])
  assert.deepEqual(lane(p3).slice(0, 2).map(hash), kidHashes)
  assert.equal(p3.sequences, undefined)
  assert.equal(deriveRequires(p3).includes('sequences'), false)
})

test('ungroup straight after group restores the original lane exactly', () => {
  const p0 = base()
  const p = run(run(p0, 'compound.group', group), 'compound.ungroup', { scene: 'sc1', panel: 'p1', clip: 'p1.c1' })
  assert.deepEqual(lane(p), lane(p0))
  assert.equal(p.sequences, undefined)
})

test('refusals: one clip, gap, unknown clip, mirror/unknown lane, not a compound', () => {
  const p = base()
  assert.match(refused(p, 'compound.group', { ...group, clips: ['b'] }), /at least two/)
  assert.match(refused(p, 'compound.group', { ...group, clips: ['a', 'c'] }), /next to each other/)
  assert.match(refused(p, 'compound.group', { ...group, clips: ['b', 'zz'] }), /no longer there/)
  assert.match(refused(p, 'compound.group', { ...group, clips: ['b', 'b'] }), /twice/)
  assert.match(refused(p, 'compound.group', { ...group, panel: 'nope' }), /not there/)
  assert.match(refused(p, 'compound.ungroup', { scene: 'sc1', panel: 'p1', clip: 'a' }), /not a compound/)
})

test('a compound clip that was copied keeps the sequence alive until the last one is ungrouped', () => {
  let p = run(base(), 'compound.group', group)
  p = run(p, 'clip.duplicate', { refs: [{ scene: 'sc1', panel: 'p1', clip: 'p1.c1' }] })
  const ids = lane(p).map((c) => c.id)
  assert.equal(lane(p).filter((c) => c.sequenceRef === 'seq2').length, 2)
  const first = ids.find((id) => id.startsWith('p1.c'))!
  p = run(p, 'compound.ungroup', { scene: 'sc1', panel: 'p1', clip: first })
  assert.equal(p.sequences?.length, 1)
  const second = lane(p).find((c) => c.sequenceRef)!.id
  p = run(p, 'compound.ungroup', { scene: 'sc1', panel: 'p1', clip: second })
  assert.equal(p.sequences, undefined)
  const all = lane(p).map((c) => c.id)
  assert.equal(new Set(all).size, all.length, 'clip ids stay unique')
})

const seq = (id: string, ...refs: string[]): Sequence => ({
  id,
  name: id,
  arrangement: {
    scenes: [{ id: 's1', start: 0, duration: 1, layout: {} as never, panels: [{ id: 'p', index: 0, mirrorOf: null, flip: 'none' as never, offset: 0, length: 1, passLength: 1, itemCount: 0, clips: refs.map((r, i) => clip(`${id}-${i}`, i, { sourceId: null, sequenceRef: r })) }] }],
    duration: 1, mediaDuration: 1, audioDuration: 0, unusedCount: 0, generatedFrom: '', edited: true
  }
})
const withSeqs = (...s: Sequence[]): Project => ({ ...base(), sequences: s })

test('self, mutual, missing, malformed and too-deep references fail safely', () => {
  assert.equal(compoundProblem(withSeqs(seq('seq2', 'seq2')))?.kind, 'cycle')
  assert.equal(compoundProblem(withSeqs(seq('seq2', 'seq3'), seq('seq3', 'seq2')))?.kind, 'cycle')
  assert.equal(compoundProblem(withSeqs(seq('seq2', 'main')))?.kind, 'cycle')
  assert.equal(compoundProblem(withSeqs(seq('seq2', 'seq9')))?.kind, 'missing')
  const broken = seq('seq2')
  ;(broken.arrangement.scenes[0] as { panels: unknown }).panels = 'x'
  assert.equal(compoundProblem(withSeqs(broken))?.kind, 'malformed')
  const chain = (n: number): Sequence[] => Array.from({ length: n }, (_, i) => seq(`seq${i + 2}`, ...(i + 1 < n ? [`seq${i + 3}`] : [])))
  assert.equal(compoundProblem(withSeqs(...chain(5))), null)
  assert.equal(compoundProblem(withSeqs(...chain(MAX_COMPOUND_DEPTH + 6)))?.kind, 'depth')
  // Grouping on a project with such damage is refused rather than made worse.
  assert.match(refused(withSeqs(seq('seq9', 'seq9')), 'compound.group', group), /Fix the project first/)
})

test('compound projects survive save and reopen with unknown fields kept; plain projects are unchanged', () => {
  const p = run(base(), 'compound.group', group)
  const n = normalizeProject(JSON.parse(JSON.stringify(p)))
  assert.equal(n.sequences?.[0].compound, true)
  assert.equal(lane(n)[1].sequenceRef, 'seq2')
  assert.equal(compoundProblem(n), null)
  const plain = normalizeProject(JSON.parse(JSON.stringify(base())))
  assert.equal('sequences' in plain, false)
})

test('flattenCompounds: nested content plays at the host place, trimmed to its window; broken graphs stay untouched', () => {
  const p1 = run(base(), 'compound.group', group)
  const flat = flattenCompounds(p1).scenes[0].panels[0].clips
  assert.deepEqual(flat.map((c) => [c.id, c.start, c.duration, c.in]), [['a', 0, 2, 0.5], ['b', 2, 2, 0.5], ['c', 4, 2, 0.5], ['d', 6, 2, 0.5]])
  // Trim the host to 3 s: the second child is cut to 1 s.
  const p2 = run(p1, 'clip.trim', { ref: { scene: 'sc1', panel: 'p1', clip: 'p1.c1' }, duration: 3 })
  const t = flattenCompounds(p2).scenes[0].panels[0].clips.filter((c) => c.id === 'b' || c.id === 'c')
  assert.deepEqual(t.map((c) => [c.id, c.start, c.duration]), [['b', 2, 2], ['c', 4, 1]])
  assert.equal(lane(p2).some((c) => c.sequenceRef), true)
  const plain = base()
  assert.equal(flattenCompounds(plain), plain.arrangement)
  const bad = produce(p1, (d) => {
    lane(d)[1].sequenceRef = 'seq-gone'
  })
  assert.equal(flattenCompounds(bad), bad.arrangement)
})
