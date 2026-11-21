// 4944b board storage: sealed thumbnails/index/protected boards, atomic versioned saves, previous version kept.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { addCard, boardIndex, emptyBoard } from '../src/shared/documents/board'
import { loadBoardFile, loadBoardIndex, loadThumbnail, saveBoardFile, saveBoardIndex, saveThumbnail } from '../src/main/boardStorage'

const key = randomBytes(32)
const sealedCrypto = { encrypted: () => true, key: () => key }
const plainCrypto = { encrypted: () => false, key: () => null }
const tmp = (): string => mkdtempSync(path.join(os.tmpdir(), 'mm-board-'))
const allFiles = (d: string): string[] => (existsSync(d) ? readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)) : [])

function withCard(id = 'b1', prot = false) {
  const r = addCard(emptyBoard(id, 'p1', prot), { id: 'c1', kind: 'note', title: 'Secret Title', x: 0, y: 0, w: 10, h: 10 })
  assert.ok('board' in r)
  return r.board
}

test('no plaintext board, thumbnail or index bytes on disk in an encrypted profile', async () => {
  const dir = tmp()
  try {
    const thumbBytes = Buffer.from('PLAINTHUMBNAILBYTES-PNG')
    const t = await saveThumbnail(dir, sealedCrypto, thumbBytes)
    assert.ok('ref' in t)
    const b = withCard('b1', true)
    const s = await saveBoardFile(dir, sealedCrypto, { ...b, cards: [{ ...b.cards[0], thumbnail: t.ref }] })
    assert.ok('board' in s)
    assert.deepEqual(await saveBoardIndex(dir, sealedCrypto, boardIndex(s.board)), { ok: true })
    for (const f of allFiles(dir)) {
      const data = readFileSync(f)
      assert.ok(!data.includes('Secret Title'), f)
      assert.ok(!data.includes('PLAINTHUMBNAILBYTES'), f)
      assert.ok(!data.includes('"cards"'), f)
    }
    assert.deepEqual(await loadThumbnail(dir, sealedCrypto, t.ref), thumbBytes)
    assert.equal((await loadBoardIndex(dir, sealedCrypto))[0].text, 'secret title')
    assert.equal(s.board.version, 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('without a key: protected board, thumbnail and index are refused and nothing is written', async () => {
  const dir = tmp()
  try {
    assert.deepEqual(await saveBoardFile(dir, plainCrypto, withCard('b1', true)), { refused: 'protected-needs-encryption' })
    assert.ok('refused' in (await saveThumbnail(dir, plainCrypto, Buffer.from('x'))))
    assert.ok('refused' in (await saveBoardIndex(dir, plainCrypto, [])))
    const locked = { encrypted: () => true, key: () => null }
    assert.deepEqual(await saveBoardFile(dir, locked, withCard()), { refused: 'locked' })
    assert.deepEqual(await loadBoardFile(dir, locked, 'b1', 'p1'), { refused: 'locked' })
    assert.deepEqual(allFiles(dir), [])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('saves are versioned, keep the previous version, and a crash mid-save leaves it loadable', async () => {
  const dir = tmp()
  try {
    const v2 = await saveBoardFile(dir, sealedCrypto, withCard())
    assert.ok('board' in v2)
    const edited = { ...v2.board, cards: v2.board.cards.map((c) => ({ ...c, title: 'Edited' })) }
    const v3 = await saveBoardFile(dir, sealedCrypto, edited)
    assert.ok('board' in v3 && v3.board.version === 3)
    const cur = path.join(dir, 'boards', 'b1.board.enc')
    const prev = path.join(dir, 'boards', 'b1.board.prev.enc')
    assert.ok(existsSync(cur) && existsSync(prev))
    const ok = await loadBoardFile(dir, sealedCrypto, 'b1', 'p1')
    assert.ok('board' in ok && ok.from === 'current' && ok.board.cards[0].title === 'Edited')
    // Crash: the current file is half written and a stray temp file is left behind.
    writeFileSync(cur, readFileSync(cur).subarray(0, 20))
    writeFileSync(`${cur}.999.tmp`, 'garbage')
    const rec = await loadBoardFile(dir, sealedCrypto, 'b1', 'p1')
    assert.ok('board' in rec && rec.from === 'previous' && rec.board.version === 2 && rec.board.cards[0].title === 'Secret Title')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('unprotected board in an unencrypted profile round-trips; foreign profile and newer format are refused untouched', async () => {
  const dir = tmp()
  try {
    assert.ok('board' in (await saveBoardFile(dir, plainCrypto, withCard())))
    const l = await loadBoardFile(dir, plainCrypto, 'b1', 'p1')
    assert.ok('board' in l && l.board.id === 'b1')
    assert.deepEqual(await loadBoardFile(dir, plainCrypto, 'b1', 'other'), { refused: 'profile-denied' })
    const file = path.join(dir, 'boards', 'b1.board.json')
    const newer = JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), formatVersion: 99 })
    writeFileSync(file, newer)
    assert.deepEqual(await loadBoardFile(dir, plainCrypto, 'b1', 'p1'), { refused: 'newer-format' })
    assert.deepEqual(await saveBoardFile(dir, plainCrypto, withCard()), { refused: 'newer-format' })
    assert.equal(readFileSync(file, 'utf8'), newer)
    assert.deepEqual(await loadBoardFile(dir, plainCrypto, 'nope', 'p1'), { refused: 'missing' })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('ids and refs are names, never paths', async () => {
  const dir = tmp()
  try {
    assert.deepEqual(await saveBoardFile(dir, plainCrypto, withCard('../evil')), { refused: 'invalid-id' })
    assert.deepEqual(await loadBoardFile(dir, plainCrypto, '..\\x', 'p1'), { refused: 'invalid-id' })
    assert.equal(await loadThumbnail(dir, sealedCrypto, { sealed: true, ref: '../../x' }), null)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
