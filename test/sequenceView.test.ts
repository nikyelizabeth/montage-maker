import assert from 'node:assert/strict'
import test from 'node:test'
import { applyPatches, enablePatches, produceWithPatches } from 'immer'
import { editView, rewritePatchPaths } from '../src/renderer/src/store/sequenceView'
import type { Project } from '../src/shared/types'

enablePatches()

const arr = (n: string) => ({ scenes: [], duration: 0, mediaDuration: 0, audioDuration: 0, unusedCount: 0, generatedFrom: n, edited: true })
const project = (): Project =>
  ({ version: 4, media: [], audio: [], panels: [], seed: 1, arrangement: arr('main'), sequences: [{ id: 'seq2', name: 'B', arrangement: arr('b') }, { id: 'seq3', name: 'C', arrangement: arr('c') }] }) as unknown as Project

test('editView is identity for MAIN and unknown ids, memoised otherwise', () => {
  const p = project()
  assert.equal(editView(p, 'main'), p)
  assert.equal(editView(p, 'nope'), p)
  const v = editView(p, 'seq2')
  assert.equal(v.arrangement.generatedFrom, 'b')
  assert.equal(editView(p, 'seq2'), v)
  assert.equal(p.arrangement.generatedFrom, 'main')
})

test('patches made on the view land in the active sequence only and undo cleanly', () => {
  const p = project()
  const [, patches, inverse] = produceWithPatches(editView(p, 'seq3'), (d) => {
    d.arrangement.generatedFrom = 'edited'
  })
  const next = applyPatches(p, rewritePatchPaths(patches, p, 'seq3'))
  assert.equal(next.sequences![1].arrangement.generatedFrom, 'edited')
  assert.equal(next.sequences![0].arrangement.generatedFrom, 'b')
  assert.equal(next.arrangement.generatedFrom, 'main')
  const back = applyPatches(next, rewritePatchPaths(inverse, next, 'seq3'))
  assert.deepEqual(back, p)
})

test('MAIN patches are untouched; non-arrangement paths pass through; unknown sequence throws', () => {
  const p = project()
  const [, patches] = produceWithPatches(p, (d) => {
    d.arrangement.generatedFrom = 'x'
  })
  assert.equal(rewritePatchPaths(patches, p, 'main'), patches)
  const other = [{ op: 'replace' as const, path: ['seed'], value: 2 }]
  assert.deepEqual(rewritePatchPaths(other, p, 'seq2'), other)
  assert.throws(() => rewritePatchPaths(patches, p, 'gone'))
})
