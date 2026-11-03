import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { SharedArea } from '../src/main/sharedArea'
import {
  generateShareKeyPair,
  makeBundle,
  newFolderKey,
  openBundle,
  openPrivateKey,
  publicOf,
  sealPrivateKey,
  unwrapFolderKey,
  wrapFolderKey
} from '../src/main/shareCrypto'
import { ShareError } from '../src/shared/sharing'

const A = 'a'.repeat(16)
const B = 'b'.repeat(16)
const C = 'c'.repeat(16)
const NOKEY = 'e'.repeat(16)
const visible = new Set([A, B, C, NOKEY])
const kp = { [A]: generateShareKeyPair(), [B]: generateShareKeyPair(), [C]: generateShareKeyPair() }
const data = (s: string): Buffer => Buffer.from(s)

async function setup(): Promise<{ s: SharedArea; root: string }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-sharelib-'))
  const s = new SharedArea(root, { isVisible: (id) => visible.has(id), timeoutMs: 3000 })
  for (const [id, k] of Object.entries(kp)) await s.registerKey(id, k.publicKey)
  return { s, root }
}

async function allBytes(dir: string): Promise<Buffer[]> {
  const out: Buffer[] = []
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...(await allBytes(p)))
    else out.push(await readFile(p))
  }
  return out
}

const denied = (code: string) => (e: unknown): boolean => e instanceof ShareError && e.code === code

test('wrap round trip, and a wrap is bound to item, owner, member and generation', () => {
  const key = newFolderKey()
  const ctx = { itemId: '1'.repeat(16), ownerId: A, memberId: B, gen: 1 }
  const w = wrapFolderKey(key, ctx, kp[B].publicKey)
  assert.ok(unwrapFolderKey(w, ctx, kp[B].privateKey)?.equals(key))
  assert.equal(unwrapFolderKey(w, ctx, kp[C].privateKey), null)
  for (const bad of [{ ...ctx, itemId: '2'.repeat(16) }, { ...ctx, ownerId: C }, { ...ctx, memberId: C }, { ...ctx, gen: 2 }]) {
    assert.equal(unwrapFolderKey(w, bad, kp[B].privateKey), null)
  }
  const t = Buffer.from(w)
  t[60] ^= 1
  assert.equal(unwrapFolderKey(t, ctx, kp[B].privateKey), null)
  assert.ok(publicOf(kp[B].privateKey).equals(kp[B].publicKey))
})

test('private key at rest is sealed under the lock key only', () => {
  const lock = newFolderKey()
  const sealed = sealPrivateKey(lock, kp[A].privateKey)
  assert.ok(!sealed.includes(kp[A].privateKey))
  assert.ok(openPrivateKey(lock, sealed)?.equals(kp[A].privateKey))
  assert.equal(openPrivateKey(newFolderKey(), sealed), null)
})

test('member opens files, view member cannot write, outsider sees nothing', async () => {
  const { s, root } = await setup()
  try {
    const it = await s.publishLibrary(A, 'Clips', kp[A].privateKey)
    const f = await s.putFile(A, it.itemId, 'a.txt', data('hello'), kp[A].privateKey)
    await s.addMember(A, it.itemId, B, 'edit', kp[A].privateKey)
    await s.addMember(A, it.itemId, C, 'view', kp[A].privateKey)
    assert.equal((await s.readFile(B, it.itemId, f, kp[B].privateKey)).data.toString(), 'hello')
    assert.equal((await s.readFile(C, it.itemId, f, kp[C].privateKey)).name, 'a.txt')
    await s.putFile(B, it.itemId, 'b.txt', data('from b'), kp[B].privateKey)
    await assert.rejects(s.putFile(C, it.itemId, 'c.txt', data('x'), kp[C].privateKey), denied('denied'))
    assert.deepEqual((await s.listFiles(C, it.itemId, kp[C].privateKey)).map((x) => x.name), ['a.txt', 'b.txt'])
    await assert.rejects(s.readFile(NOKEY, it.itemId, f, kp[A].privateKey), denied('not-found'))
    // wrong private key: no unwrap, no access
    await assert.rejects(s.readFile(B, it.itemId, f, kp[C].privateKey), denied('denied'))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('revoked member cannot open new files, keeps nothing new; remaining members read old and new', async () => {
  const { s, root } = await setup()
  try {
    const it = await s.publishLibrary(A, 'Clips', kp[A].privateKey)
    await s.addMember(A, it.itemId, B, 'edit', kp[A].privateKey)
    await s.addMember(A, it.itemId, C, 'view', kp[A].privateKey)
    const oldF = await s.putFile(A, it.itemId, 'old.txt', data('old'), kp[A].privateKey)
    await s.removeMember(A, it.itemId, B)
    const newF = await s.putFile(A, it.itemId, 'new.txt', data('new'), kp[A].privateKey)
    await assert.rejects(s.readFile(B, it.itemId, newF, kp[B].privateKey), denied('not-found'))
    await assert.rejects(s.readFile(B, it.itemId, oldF, kp[B].privateKey), denied('not-found'))
    await assert.rejects(s.putFile(B, it.itemId, 'z.txt', data('z'), kp[B].privateKey), denied('not-found'))
    assert.equal((await s.readFile(C, it.itemId, newF, kp[C].privateKey)).data.toString(), 'new')
    assert.equal((await s.readFile(C, it.itemId, oldF, kp[C].privateKey)).data.toString(), 'old')
    const [item] = await s.list(A)
    assert.equal(item.gen, 2)
    assert.ok(!item.wraps.some((w) => w.profileId === B))
    // even if B is added again later, B gets keys only for generations the owner wraps now
    await s.addMember(A, it.itemId, B, 'view', kp[A].privateKey)
    assert.equal((await s.readFile(B, it.itemId, newF, kp[B].privateKey)).data.toString(), 'new')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('leaving re-keys; a member without a sharing key cannot be added', async () => {
  const { s, root } = await setup()
  try {
    const it = await s.publishLibrary(A, 'Clips', kp[A].privateKey)
    await s.addMember(A, it.itemId, B, 'edit', kp[A].privateKey)
    await s.leave(B, it.itemId)
    assert.equal((await s.list(A))[0].gen, 2)
    await assert.rejects(s.addMember(A, it.itemId, NOKEY, 'view', kp[A].privateKey), denied('unsupported'))
    await assert.rejects(s.addMember(A, it.itemId, C, 'view'), denied('unsupported'))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the folder key and file contents are never written in plain', async () => {
  const { s, root } = await setup()
  try {
    const it = await s.publishLibrary(A, 'Clips', kp[A].privateKey)
    await s.addMember(A, it.itemId, B, 'edit', kp[A].privateKey)
    await s.putFile(A, it.itemId, 'secret-name.txt', data('very secret contents here'), kp[A].privateKey)
    for (const b of await allBytes(root)) {
      assert.ok(!b.includes('very secret contents here'))
      assert.ok(!b.includes('secret-name'))
      assert.ok(!b.includes(kp[A].privateKey))
      assert.ok(!b.includes(kp[B].privateKey))
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a registered key cannot be replaced; hidden profiles cannot take part', async () => {
  const { s, root } = await setup()
  try {
    await assert.rejects(s.registerKey(A, generateShareKeyPair().publicKey), denied('duplicate'))
    await s.registerKey(A, kp[A].publicKey)
    await assert.rejects(s.publishLibrary('d'.repeat(16), 'x', kp[A].privateKey), denied('denied'))
    await assert.rejects(s.publishLibrary(NOKEY, 'x', generateShareKeyPair().privateKey), denied('unsupported'))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('tampering with a shared file is detected; deleting the item removes its files', async () => {
  const { s, root } = await setup()
  try {
    const it = await s.publishLibrary(A, 'Clips', kp[A].privateKey)
    const f = await s.putFile(A, it.itemId, 'a.txt', data('hello'), kp[A].privateKey)
    const file = path.join(root, 'shared', 'library', it.itemId, `${f}.mm`)
    const raw = await readFile(file)
    raw[raw.length - 3] ^= 1
    await (await import('node:fs/promises')).writeFile(file, raw)
    await assert.rejects(s.readFile(A, it.itemId, f, kp[A].privateKey), denied('corrupt'))
    await s.deleteItem(A, it.itemId)
    await assert.rejects(readdir(path.join(root, 'shared', 'library', it.itemId)))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('export bundle moves files between folders and needs the passphrase', async () => {
  const { s, root } = await setup()
  try {
    const one = await s.publishLibrary(A, 'One', kp[A].privateKey)
    const two = await s.publishLibrary(B, 'Two', kp[B].privateKey)
    await s.putFile(A, one.itemId, 'a.txt', data('hello'), kp[A].privateKey)
    await s.putFile(A, one.itemId, 'b.txt', data('world'), kp[A].privateKey)
    const bundle = await s.exportBundle(A, one.itemId, kp[A].privateKey, 'correct horse')
    assert.ok(!bundle.includes('hello'))
    await assert.rejects(s.importBundle(B, two.itemId, bundle, 'wrong passphrase', kp[B].privateKey), denied('invalid'))
    assert.equal(await s.importBundle(B, two.itemId, bundle, 'correct horse', kp[B].privateKey), 2)
    assert.deepEqual((await s.listFiles(B, two.itemId, kp[B].privateKey)).map((x) => x.name), ['a.txt', 'b.txt'])
    assert.throws(() => makeBundle([], 'short'))
    assert.equal(openBundle(Buffer.from('nope'), 'correct horse'), null)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
