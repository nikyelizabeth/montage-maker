import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addBoardLink, addCard, boardIndex, emptyBoard, loadBoard, moveCard, removeCard, reorderCards, saveVersion, validateBoard,
  type Board, type BoardCard
} from '../src/shared/documents/board'

const card = (id: string, over: Partial<BoardCard> = {}): BoardCard => ({ id, kind: 'asset', assetId: `a-${id}`, title: id, x: 0, y: 0, w: 10, h: 10, ...over })
const ok = (r: { board: Board } | { refused: string }): Board => {
  assert.ok('board' in r, JSON.stringify(r))
  return r.board
}
const ctx = { profileId: 'p1', unlocked: true }

function sample(): Board {
  let b = emptyBoard('b1', 'p1')
  for (const id of ['c1', 'c2', 'c3']) b = ok(addCard(b, card(id)))
  return ok(addBoardLink(b, { id: 'l1', from: 'c1', to: 'c2' }))
}

test('card ids and asset ids are stable across move, reorder and reload', () => {
  let b = sample()
  b = ok(moveCard(b, 'c2', { x: 50, y: 60 }))
  b = ok(reorderCards(b, ['c3', 'c1', 'c2']))
  const loaded = loadBoard(JSON.parse(JSON.stringify(b)), ctx)
  assert.ok('board' in loaded)
  assert.deepEqual(loaded.board.order, ['c3', 'c1', 'c2'])
  assert.deepEqual(loaded.board.cards.map((c) => [c.id, c.assetId]), [['c1', 'a-c1'], ['c2', 'a-c2'], ['c3', 'a-c3']])
  assert.equal(loaded.board.cards[1].x, 50)
  assert.deepEqual(loaded.issues, [])
})

test('reorder must be a permutation; invalid input is refused', () => {
  const b = sample()
  assert.deepEqual(reorderCards(b, ['c1', 'c2']), { refused: 'not-a-permutation' })
  assert.deepEqual(reorderCards(b, ['c1', 'c1', 'c2']), { refused: 'not-a-permutation' })
  assert.deepEqual(moveCard(b, 'zz', { x: 1, y: 1 }), { refused: 'missing-card' })
  assert.deepEqual(moveCard(b, 'c1', { x: NaN, y: 1 }), { refused: 'invalid-position' })
})

test('saves are versioned and do not mutate the input', () => {
  const b = sample()
  const v2 = saveVersion(b)
  assert.equal(b.version, 1)
  assert.equal(v2.version, 2)
})

test('newer format is refused, unknown fields are retained', () => {
  const raw = { ...sample(), future: { a: 1 } }
  raw.cards = raw.cards.map((c) => ({ ...c, futureCardField: 'x' }))
  const r = loadBoard(raw, ctx)
  assert.ok('board' in r)
  assert.deepEqual(r.board.future, { a: 1 })
  assert.equal(r.board.cards[0].futureCardField, 'x')
  assert.deepEqual(loadBoard({ ...raw, formatVersion: 2 }, ctx), { refused: 'newer-format' })
  assert.deepEqual(loadBoard('junk', ctx), { refused: 'invalid' })
})

test('broken links are reported, not dropped; removing a card removes its links', () => {
  const raw = { ...sample(), links: [{ id: 'l9', from: 'c1', to: 'gone' }] }
  const r = loadBoard(raw, ctx)
  assert.ok('board' in r)
  assert.equal(r.board.links.length, 1)
  assert.deepEqual(r.issues.map((i) => i.code), ['broken-link'])
  const b = ok(removeCard(sample(), 'c2'))
  assert.equal(b.links.length, 0)
  assert.deepEqual(validateBoard(b), [])
  assert.deepEqual(addBoardLink(b, { id: 'x', from: 'c1', to: 'c2' }), { refused: 'broken-link' })
})

test('link rules: no self, duplicate id or duplicate edge', () => {
  const b = sample()
  assert.deepEqual(addBoardLink(b, { id: 'l2', from: 'c1', to: 'c1' }), { refused: 'self-link' })
  assert.deepEqual(addBoardLink(b, { id: 'l1', from: 'c2', to: 'c3' }), { refused: 'duplicate-link' })
  assert.deepEqual(addBoardLink(b, { id: 'l3', from: 'c1', to: 'c2' }), { refused: 'duplicate-edge' })
})

test('locked or foreign profile is denied', () => {
  const p = { ...sample(), protected: true }
  assert.deepEqual(loadBoard(p, { profileId: 'p1', unlocked: false }), { refused: 'locked' })
  assert.deepEqual(loadBoard(p, { profileId: 'p2', unlocked: true }), { refused: 'profile-denied' })
  assert.ok('board' in loadBoard(p, ctx))
})

test('thumbnails are sealed references only; plaintext is refused and flagged', () => {
  const b = sample()
  const sealed = ok(addCard(b, card('c4', { thumbnail: { sealed: true, ref: 'enc/th-1' } })))
  assert.deepEqual(validateBoard(sealed), [])
  const bad = { refused: 'plaintext-thumbnail' }
  assert.deepEqual(addCard(b, card('c5', { thumbnail: 'C:/tmp/x.png' as never })), bad)
  assert.deepEqual(addCard(b, card('c5', { thumbnail: { sealed: false, ref: 'x' } as never })), bad)
  const stored = { ...sealed, cards: sealed.cards.map((c) => (c.id === 'c4' ? { ...c, thumbnail: { path: 'x.png' } } : c)) }
  const r = loadBoard(stored, ctx)
  assert.ok('board' in r)
  assert.deepEqual(r.issues.map((i) => i.code), ['plaintext-thumbnail'])
})

test('index is profile-local, ordered, and carries no thumbnail data', () => {
  const b = ok(addCard(sample(), card('c4', { title: 'Hello', thumbnail: { sealed: true, ref: 'r' } })))
  const idx = boardIndex(b)
  assert.equal(idx.length, 4)
  assert.ok(idx.every((e) => e.profileId === 'p1' && e.boardId === 'b1'))
  assert.equal(idx[3].text, 'hello')
  assert.ok(!JSON.stringify(idx).includes('"r"'))
})

test('asset cards require an asset id', () => {
  assert.deepEqual(addCard(emptyBoard('b', 'p1'), card('n', { assetId: undefined })), { refused: 'missing-asset-id' })
  assert.ok('board' in addCard(emptyBoard('b', 'p1'), card('n', { kind: 'note', assetId: undefined })))
})
