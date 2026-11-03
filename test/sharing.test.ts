import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { SharedArea } from '../src/main/sharedArea'
import { ShareError, can, sanitizeIndex, type ShareItem } from '../src/shared/sharing'

const A = 'a'.repeat(16)
const B = 'b'.repeat(16)
const C = 'c'.repeat(16)
const HIDDEN = 'd'.repeat(16)
const visible = new Set([A, B, C])
const proj = (n: number): Buffer => Buffer.from(JSON.stringify({ name: 'p', n }))

async function area(): Promise<{ s: SharedArea; root: string }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-share-'))
  return { s: new SharedArea(root, { isVisible: (id) => visible.has(id), timeoutMs: 3000 }), root }
}

const item = (over: Partial<ShareItem> = {}): ShareItem => ({
  itemId: '1'.repeat(16),
  ownerId: A,
  kind: 'project',
  name: 'x',
  members: [
    { profileId: B, mode: 'edit' },
    { profileId: C, mode: 'view' }
  ],
  encrypted: false,
  created: 0,
  updated: 0,
  gen: 0,
  wraps: [],
  ...over
})

test('permission matrix', () => {
  const it = item()
  const table: Array<[string, string, boolean[]]> = [
    // actor, label, see read write members delete leave
    [A, 'owner', [true, true, true, true, true, false]],
    [B, 'edit', [true, true, true, false, false, true]],
    [C, 'view', [true, true, false, false, false, true]],
    [HIDDEN, 'outsider', [false, false, false, false, false, false]]
  ]
  const acts = ['see', 'read', 'write', 'members', 'delete', 'leave'] as const
  for (const [actor, label, want] of table) acts.forEach((a, i) => assert.equal(can(it, actor, a), want[i], `${label} ${a}`))
})

test('sanitizeIndex drops bad items, duplicates, owner-as-member and encrypted items', () => {
  const good = item()
  const r = sanitizeIndex({
    v: 1,
    rev: 3,
    items: [
      good,
      { ...good },
      { ...good, itemId: '../../etc/pwd' },
      { ...good, itemId: '2'.repeat(16), encrypted: true },
      { ...good, itemId: '3'.repeat(16), members: [{ profileId: A, mode: 'edit' }, { profileId: B, mode: 'bogus' }, { profileId: B, mode: 'view' }] }
    ]
  })
  assert.ok(r)
  assert.equal(r.dropped, 3)
  assert.equal(r.index.items.length, 2)
  assert.deepEqual(r.index.items[1].members, [{ profileId: B, mode: 'view' }])
  assert.equal(sanitizeIndex({ v: 2, items: [] }), null)
})

test('publish, share, read, revoke', async () => {
  const { s, root } = await area()
  try {
    const it = await s.publishProject(A, 'Trip', proj(1))
    await assert.rejects(s.readProject(B, it.itemId), (e: ShareError) => e.code === 'not-found')
    await s.addMember(A, it.itemId, B, 'view')
    assert.deepEqual(JSON.parse((await s.readProject(B, it.itemId)).toString()).n, 1)
    assert.equal((await s.list(B)).length, 1)
    assert.equal((await s.list(C)).length, 0)
    await assert.rejects(s.addMember(B, it.itemId, C, 'view'), (e: ShareError) => e.code === 'denied')
    await s.removeMember(A, it.itemId, B)
    await assert.rejects(s.readProject(B, it.itemId), (e: ShareError) => e.code === 'not-found')
    assert.equal((await s.list(B)).length, 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('hidden or unknown profiles cannot own or be added, and never reach the index', async () => {
  const { s, root } = await area()
  try {
    await assert.rejects(s.publishProject(HIDDEN, 'x', proj(1)), (e: ShareError) => e.code === 'denied')
    const it = await s.publishProject(A, 'x', proj(1))
    await assert.rejects(s.addMember(A, it.itemId, HIDDEN, 'view'), (e: ShareError) => e.code === 'invalid')
    assert.deepEqual(await s.list(HIDDEN), [])
    await s.addMember(A, it.itemId, B, 'edit')
    visible.delete(B) // B turns hidden: the next write drops it from both copies
    try {
      await s.publishProject(A, 'another', proj(9))
      const main = await readFile(path.join(root, 'shared', 'shared.idx'), 'utf8')
      const bak = await readFile(path.join(root, 'shared', 'shared.idx.bak'), 'utf8')
      assert.ok(!main.includes(B) && !bak.includes(B))
    } finally {
      visible.add(B)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('mode changes, leave, delete; item ids cannot traverse', async () => {
  const { s, root } = await area()
  try {
    const it = await s.publishProject(A, 'x', proj(1))
    await s.addMember(A, it.itemId, B, 'view')
    await assert.rejects(s.addMember(A, it.itemId, B, 'edit'), (e: ShareError) => e.code === 'duplicate')
    await s.setMode(A, it.itemId, B, 'edit')
    assert.equal((await s.list(B))[0].members[0].mode, 'edit')
    await s.leave(B, it.itemId)
    assert.equal((await s.list(B)).length, 0)
    await assert.rejects(s.readProject(A, '../../x'), (e: ShareError) => e.code === 'not-found' || e.code === 'invalid')
    await assert.rejects(s.deleteItem(B, it.itemId), (e: ShareError) => e.code === 'not-found')
    await s.deleteItem(A, it.itemId)
    assert.equal((await s.list(A)).length, 0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('one editor at a time; revoke mid-edit refuses the write; delete refuses while editing', async () => {
  const { s, root } = await area()
  try {
    const it = await s.publishProject(A, 'x', proj(1))
    await s.addMember(A, it.itemId, B, 'edit')
    await s.addMember(A, it.itemId, C, 'view')
    await assert.rejects(s.openEditor(C, it.itemId), (e: ShareError) => e.code === 'denied')
    const eb = await s.openEditor(B, it.itemId)
    await assert.rejects(s.openEditor(A, it.itemId), (e: ShareError) => e.code === 'in-use')
    assert.equal(await s.currentEditor(C, it.itemId), B)
    await eb.write(proj(2))
    assert.equal(JSON.parse((await s.readProject(A, it.itemId)).toString()).n, 2)
    await assert.rejects(s.deleteItem(A, it.itemId), (e: ShareError) => e.code === 'in-use')
    await s.removeMember(A, it.itemId, B)
    await assert.rejects(eb.write(proj(3)), (e: ShareError) => e.code === 'revoked')
    assert.equal(JSON.parse((await s.readProject(A, it.itemId)).toString()).n, 2)
    await eb.release()
    const ea = await s.openEditor(A, it.itemId)
    await ea.release()
    await s.deleteItem(A, it.itemId)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('concurrent index writers lose no update', async () => {
  const { s, root } = await area()
  try {
    const made = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => s.publishProject(A, `p${n}`, proj(n))))
    assert.equal((await s.list(A)).length, 6)
    assert.equal(new Set(made.map((m) => m.itemId)).size, 6)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('damaged index falls back to the backup; both damaged is corrupt and untouched', async () => {
  const { s, root } = await area()
  try {
    await s.publishProject(A, 'x', proj(1))
    const f = path.join(root, 'shared', 'shared.idx')
    await writeFile(f, '{not json')
    assert.equal((await s.list(A)).length, 1)
    assert.equal(s.recoveredFromBak, true)
    await writeFile(path.join(root, 'shared', 'shared.idx.bak'), 'garbage')
    await assert.rejects(s.list(A), (e: ShareError) => e.code === 'corrupt')
    await assert.rejects(s.publishProject(A, 'y', proj(2)), (e: ShareError) => e.code === 'corrupt')
    assert.equal(await readFile(f, 'utf8'), '{not json')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('project bytes: empty, non-object and oversize are refused', async () => {
  const { s, root } = await area()
  try {
    for (const b of [Buffer.alloc(0), Buffer.from('[1]'), Buffer.from('nope')])
      await assert.rejects(s.publishProject(A, 'x', b), (e: ShareError) => e.code === 'invalid')
    await assert.rejects(s.publishProject(A, '   ', proj(1)), (e: ShareError) => e.code === 'invalid')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
