import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  PROTECTED_NAME,
  applyOp,
  contentDomain,
  emptyIndex,
  isProtectedPath,
  protectedDisplayName,
  protectedId,
  protectedPath,
  type Folder
} from '../src/shared/library'
import { baseName } from '../src/shared/split'
import { encryptVerified, hashEncrypted } from '../src/main/library/copy'
import { emptyJournal, readJournal, recoverJournal, writeJournal } from '../src/main/library/journal'

const KEY = randomBytes(32)
const DOMAIN = randomBytes(16).toString('hex')
const keyFor = (d: Buffer): Buffer | null => (d.toString('hex') === DOMAIN ? KEY : null)

async function tmp(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), 'mm-protect-'))
}

test('encryptVerified writes an encrypted copy whose plaintext hash matches the original', async () => {
  const dir = await tmp()
  try {
    const marker = Buffer.from('PLAINTEXT-MARKER-0123456789')
    const plain = Buffer.concat([marker, randomBytes(3 * 1024 * 1024 + 123), marker])
    const src = path.join(dir, 'source.bin')
    const dst = path.join(dir, 'objects', 'ab', 'object')
    await writeFile(src, plain)
    let bytes = 0
    const r = await encryptVerified(src, dst, KEY, DOMAIN, keyFor, { onBytes: (n) => (bytes += n) })
    const want = createHash('sha256').update(plain).digest('hex')
    assert.equal(r.sha256, want)
    assert.equal(r.size, plain.length)
    assert.equal(bytes, plain.length)
    const enc = await readFile(dst)
    assert.equal(enc.includes(marker), false, 'no plaintext in the encrypted copy')
    assert.equal(await hashEncrypted(dst, keyFor), want)
    // The source is untouched.
    assert.deepEqual(await readFile(src), plain)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('hashEncrypted refuses a tampered copy and a wrong key', async () => {
  const dir = await tmp()
  try {
    const src = path.join(dir, 's')
    const dst = path.join(dir, 'd')
    await writeFile(src, randomBytes(200_000))
    await encryptVerified(src, dst, KEY, DOMAIN, keyFor)
    const buf = await readFile(dst)
    buf[buf.length - 40] ^= 1
    await writeFile(dst, buf)
    await assert.rejects(hashEncrypted(dst, keyFor))
    buf[buf.length - 40] ^= 1
    await writeFile(dst, buf)
    await assert.rejects(hashEncrypted(dst, () => randomBytes(32)))
    assert.ok(await hashEncrypted(dst, keyFor))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a failed encrypted copy leaves no partial file behind', async () => {
  const dir = await tmp()
  try {
    const src = path.join(dir, 's')
    const dst = path.join(dir, 'd')
    await writeFile(src, randomBytes(5 * 1024 * 1024))
    const ac = new AbortController()
    ac.abort()
    await assert.rejects(encryptVerified(src, dst, KEY, DOMAIN, keyFor, { signal: ac.signal }))
    const { readdir } = await import('node:fs/promises')
    assert.deepEqual((await readdir(dir)).sort(), ['s'])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('protected references carry only the asset id and extension', () => {
  const id = randomUUID()
  const p = protectedPath({ id, originalName: 'Holiday Beach 2019.MP4' })
  assert.equal(p, `mmlib:${id}.mp4`)
  assert.ok(isProtectedPath(p))
  assert.equal(protectedId(p), id)
  assert.equal(protectedDisplayName(p), `${PROTECTED_NAME}.mp4`)
  assert.equal(p.includes('Holiday'), false)
  assert.equal(protectedId('C:\\media\\clip.mp4'), null)
  assert.equal(protectedId('mmlib:not-an-id.mp4'), null)
  assert.equal(isProtectedPath(null), false)
  assert.equal(baseName(p), PROTECTED_NAME)
  assert.equal(baseName('C:\\media\\clip.mp4'), 'clip')
})

function protectedSetup(): { plain: ReturnType<typeof emptyIndex>; inner: ReturnType<typeof emptyIndex>; id: string } {
  const plain = emptyIndex(null)
  const inner = emptyIndex(DOMAIN)
  const id = randomUUID()
  const createdAt = new Date().toISOString()
  const real: Folder = { id, name: 'Family', parent: null, protection: 'shared', domain: DOMAIN, createdAt }
  inner.folders.push(real)
  plain.folders.push({ ...real, name: 'Protected folder' })
  return { plain, inner, id }
}

test('renaming a protected folder changes only its encrypted entry; the outside label stays neutral', () => {
  const { plain, inner, id } = protectedSetup()
  const r = applyOp([plain, inner], { op: 'renameFolder', id, name: 'Family 2020' }, randomUUID)
  assert.equal(r.error, undefined)
  assert.deepEqual(r.changed, [DOMAIN])
  assert.equal(inner.folders[0].name, 'Family 2020')
  assert.equal(plain.folders[0].name, 'Protected folder')
  // Locked (only the plain index open): there is nothing to rename.
  assert.ok(applyOp([plain], { op: 'renameFolder', id, name: 'x' }, randomUUID).error)
})

test('a protected folder holds its contents in its own area; locked means unknown', () => {
  const { plain, inner, id } = protectedSetup()
  assert.equal(contentDomain(id, [plain, inner]), DOMAIN)
  assert.equal(contentDomain(id, [plain]), undefined)
  assert.equal(contentDomain(null, [plain]), null)
  const r = applyOp([plain, inner], { op: 'createFolder', name: 'Inside', parent: id }, randomUUID)
  assert.equal(r.error, undefined)
  assert.equal(inner.folders.find((f) => f.name === 'Inside')?.domain, DOMAIN)
  assert.equal(plain.folders.some((f) => f.name === 'Inside'), false)
})

test('journal recovery: unlisted copies are orphans and their sources are offered again', () => {
  const j = {
    pending: [
      { object: 'aaa', source: 'C:\\in\\one.mp4', folderId: 'f1' },
      { object: 'bbb', source: 'C:\\in\\two.mp4', folderId: 'f1' }
    ],
    interrupted: [{ source: 'C:\\in\\TWO.mp4', folderId: 'f1' }]
  }
  const r = recoverJournal(j, new Set(['aaa']))
  assert.deepEqual(r.orphans, ['bbb'])
  assert.deepEqual(r.journal.pending, [])
  assert.deepEqual(r.journal.interrupted, [{ source: 'C:\\in\\TWO.mp4', folderId: 'f1' }])
  assert.deepEqual(recoverJournal(emptyJournal(), new Set()).orphans, [])
})

test('the import journal is stored encrypted and reads back', async () => {
  const dir = await tmp()
  try {
    const j = { pending: [{ object: 'abc', source: 'C:\\Private Name\\clip.mp4', folderId: null }], interrupted: [] }
    await writeJournal(dir, DOMAIN, KEY, j)
    const raw = await readFile(path.join(dir, `journal-${DOMAIN}.bin`))
    assert.equal(raw.includes(Buffer.from('Private Name')), false)
    assert.deepEqual(await readJournal(dir, DOMAIN, KEY), j)
    assert.deepEqual(await readJournal(dir, DOMAIN, randomBytes(32)), emptyJournal())
    assert.deepEqual(await readJournal(dir, 'f'.repeat(32), KEY), emptyJournal())
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
