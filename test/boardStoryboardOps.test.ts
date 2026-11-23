import assert from 'node:assert/strict'
import { test } from 'node:test'
import { boardLayout, emptyBoard, emptyStoryboard, loadBoard } from '../src/shared/documents/board'
import { applyDocumentOp, type DocumentOp } from '../src/shared/documents/ops'
import { emptyProjectDocuments, validateProjectDocuments, type ProjectDocumentsBlock } from '../src/shared/documents/projectDocuments'

const legacy = { id: 'proj', name: 'Demo', profileId: 'p1' }

function run(block: ProjectDocumentsBlock, op: DocumentOp): { block: ProjectDocumentsBlock; undo?: DocumentOp | null } {
  const r = applyDocumentOp(block, op)
  assert.ok(!('refused' in r), JSON.stringify(r))
  return { block: r.block, undo: r.undo }
}

function shot(id: string, title: string): DocumentOp {
  return { type: 'documents.mindMap.addCard', id: 's1', card: { id, kind: 'shot', title, x: 0, y: 0, w: 160, h: 90 } }
}

function storyboard(): ProjectDocumentsBlock {
  const board = emptyStoryboard('s1', 'p1', true)
  return run(emptyProjectDocuments(legacy), { type: 'documents.createMindMap', id: 's1', name: 'Board', profileId: 'p1', protected: true, board }).block
}

test('storyboard layout is an optional extra field; plain boards read as brainstorm', () => {
  assert.equal(boardLayout(emptyBoard('a', 'p1')), 'brainstorm')
  assert.equal(boardLayout(emptyStoryboard('a', 'p1')), 'storyboard')
  const loaded = loadBoard(JSON.parse(JSON.stringify(emptyStoryboard('a', 'p1'))), { profileId: 'p1', unlocked: true })
  assert.ok(!('refused' in loaded))
  assert.equal(boardLayout(loaded.board), 'storyboard')
})

test('create storyboard keeps layout, id and protected flag; reopen validates', () => {
  const block = storyboard()
  assert.equal(block.set.documents[0].kind, 'mind-map')
  assert.equal(boardLayout(block.boards!.s1), 'storyboard')
  assert.equal(block.boards!.s1.protected, true)
  assert.deepEqual(validateProjectDocuments(block), [])
})

test('reorder is a permutation, undoable, and never changes card ids', () => {
  let block = storyboard()
  for (const id of ['a', 'b', 'c']) block = run(block, shot(id, id.toUpperCase())).block
  const r = run(block, { type: 'documents.mindMap.reorder', id: 's1', order: ['c', 'a', 'b'] })
  assert.deepEqual(r.block.boards!.s1.order, ['c', 'a', 'b'])
  assert.deepEqual(r.block.boards!.s1.cards.map((c) => c.id), ['a', 'b', 'c'])
  const back = run(r.block, r.undo!)
  assert.deepEqual(back.block.boards!.s1.order, ['a', 'b', 'c'])
  assert.ok('refused' in applyDocumentOp(block, { type: 'documents.mindMap.reorder', id: 's1', order: ['a', 'b'] }))
  assert.ok('refused' in applyDocumentOp(block, { type: 'documents.mindMap.reorder', id: 's1', order: ['a', 'a', 'b'] }))
})

test('retitle changes only the title and undoes', () => {
  let block = storyboard()
  block = run(block, shot('a', 'Old')).block
  const r = run(block, { type: 'documents.mindMap.retitleCard', id: 's1', cardId: 'a', title: 'New' })
  assert.equal(r.block.boards!.s1.cards[0].title, 'New')
  assert.equal(r.block.boards!.s1.cards[0].x, 0)
  assert.equal(run(r.block, r.undo!).block.boards!.s1.cards[0].title, 'Old')
  assert.ok('refused' in applyDocumentOp(block, { type: 'documents.mindMap.retitleCard', id: 's1', cardId: 'zz', title: 'x' }))
})

test('link / unlink consecutive shots and remove drops links', () => {
  let block = storyboard()
  for (const id of ['a', 'b']) block = run(block, shot(id, id)).block
  block = run(block, { type: 'documents.mindMap.addLink', id: 's1', link: { id: 'e1', from: 'a', to: 'b' } }).block
  assert.equal(block.boards!.s1.links.length, 1)
  block = run(block, { type: 'documents.mindMap.removeCard', id: 's1', cardId: 'a' }).block
  assert.equal(block.boards!.s1.links.length, 0)
  assert.deepEqual(validateProjectDocuments(block), [])
})
